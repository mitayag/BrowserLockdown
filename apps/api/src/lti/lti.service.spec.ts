import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { SessionService } from '../auth/session.service';
import { CsrfService } from '../auth/csrf.service';
import { ConfigService } from '../config/config.service';
import { CourseAccessService } from '../courses/course-access.service';
import { EnrollmentService } from '../courses/enrollment.service';
import { PrismaService } from '../prisma/prisma.service';
import { LtiJwtService } from './lti-jwt.service';
import { LtiService } from './lti.service';
import type { LtiClaims } from './lti-jwt.service';

const DEPLOYMENT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/deployment_id';

function configuredLti() {
  return {
    issuer: 'https://canvas.instructure.com',
    clientId: 'client-123',
    deploymentId: 'deployment-1',
    authLoginUrl: 'https://canvas.instructure.com/api/lti/authorize_redirect',
    authTokenUrl: 'https://canvas.instructure.com/login/oauth2/token',
    jwksUrl: 'https://canvas.instructure.com/api/lti/security/jwks',
    privateKey: '',
    publicKey: '',
  };
}

function makeClaims(overrides: Partial<LtiClaims> = {}): LtiClaims {
  return {
    iss: 'https://canvas.instructure.com',
    aud: 'client-123',
    sub: 'user-sub-1',
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    nonce: 'nonce-1',
    deploymentId: 'deployment-1',
    email: 'faculty@hau.edu',
    name: 'Faculty One',
    roles: ['http://purl.imsglobal.org/vocab/lis/v2/membership#Instructor'],
    context: { id: 'course-9', label: 'CS101', title: 'Intro to CS' },
    resourceLink: { id: 'resource-link-1', title: 'Midterm' },
    ...overrides,
  };
}

describe('LtiService', () => {
  let prisma: {
    ltiLoginState: { create: jest.Mock; findUnique: jest.Mock; delete: jest.Mock };
    ltiNonce: { create: jest.Mock };
    user: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    course: { findUnique: jest.Mock; create: jest.Mock };
    exam: { findUnique: jest.Mock; create: jest.Mock };
    courseInstructor: { upsert: jest.Mock };
  };
  let jwt: {
    fetchJwks: jest.Mock;
    verifyIdToken: jest.Mock;
    exportPublicJwk: jest.Mock;
  };
  let audit: { record: jest.Mock };
  let password: { hash: jest.Mock };
  let sessions: { issue: jest.Mock };
  let csrf: { generate: jest.Mock; setCookie: jest.Mock };
  let config: { config: { webUrl: string; cookieSecure: boolean; lti: ReturnType<typeof configuredLti> } };
  let access: { assertCanManage: jest.Mock };
  let enrollments: { upsert: jest.Mock; enrolledCourseIds: jest.Mock };
  let service: LtiService;

  beforeEach(() => {
    prisma = {
      ltiLoginState: {
        create: jest.fn().mockResolvedValue(undefined),
        findUnique: jest.fn(),
        delete: jest.fn().mockResolvedValue(undefined),
      },
      ltiNonce: { create: jest.fn() },
      user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      course: { findUnique: jest.fn(), create: jest.fn() },
      exam: { findUnique: jest.fn(), create: jest.fn() },
      courseInstructor: { upsert: jest.fn() },
    };
    jwt = {
      fetchJwks: jest.fn().mockResolvedValue({ keys: [] }),
      verifyIdToken: jest.fn(),
      exportPublicJwk: jest.fn().mockReturnValue(null),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    password = { hash: jest.fn().mockResolvedValue('hashed') };
    sessions = { issue: jest.fn().mockResolvedValue({ token: 'tok', expiresAt: new Date() }) };
    csrf = { generate: jest.fn().mockReturnValue('csrf'), setCookie: jest.fn() };
    config = {
      config: { webUrl: 'http://localhost:3002', cookieSecure: false, lti: configuredLti() },
    };
    access = { assertCanManage: jest.fn().mockResolvedValue(undefined) };
    enrollments = { upsert: jest.fn().mockResolvedValue(undefined), enrolledCourseIds: jest.fn() };
    service = new LtiService(
      prisma as unknown as PrismaService,
      jwt as unknown as LtiJwtService,
      audit as unknown as AuditService,
      password as unknown as PasswordService,
      sessions as unknown as SessionService,
      csrf as unknown as CsrfService,
      config as unknown as ConfigService,
      access as unknown as CourseAccessService,
      enrollments as unknown as EnrollmentService,
    );
  });

  it('reports Canvas integration as unconfigured when env vars are missing', () => {
    config.config.lti = {
      ...configuredLti(),
      issuer: '',
      clientId: '',
    };
    const status = service.configStatus();
    expect(status.configured).toBe(false);
    expect(status.missing).toContain('LTI_ISSUER');
    expect(status.missing).toContain('LTI_CLIENT_ID');
    expect(status.toolPublicJwk).toBeNull();
  });

  it('throws ServiceUnavailable when launching without configuration', async () => {
    config.config.lti = { ...configuredLti(), issuer: '', clientId: '' };
    const req = { body: {}, ip: "127.0.0.1", headers: {} } as unknown as Request;
    const res = { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response;

    await expect(service.handleLaunch(req, res)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('provisions records, establishes a session, and redirects an instructor', async () => {
    prisma.ltiLoginState.findUnique.mockResolvedValue({
      state: 'state-1',
      nonce: 'nonce-1',
      targetLinkUri: 'http://localhost:3002/api/lti/launch',
      expiresAt: new Date(Date.now() + 60_000),
    });
    jwt.verifyIdToken.mockReturnValue(makeClaims());
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'u1',
      email: 'faculty@hau.edu',
      fullName: 'Faculty One',
      role: 'FACULTY',
      ltiSubject: 'user-sub-1',
    });
    prisma.course.findUnique.mockResolvedValue(null);
    prisma.course.create.mockResolvedValue({
      id: 'c1',
      code: 'CS101',
      title: 'Intro to CS',
      canvasCourseId: 'course-9',
    });
    prisma.exam.findUnique.mockResolvedValue(null);
    prisma.exam.create.mockResolvedValue({
      id: 'e1',
      courseId: 'c1',
      title: 'Midterm',
      ltiResourceLinkId: 'resource-link-1',
    });

    const req = {
      body: { id_token: 'jwt', state: 'state-1' },
      ip: '127.0.0.1',
      headers: { 'user-agent': 'jest' },
    } as unknown as Request;
    const res = { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response;

    await service.handleLaunch(req, res);

    expect(prisma.courseInstructor.upsert).toHaveBeenCalled();
    expect(enrollments.upsert).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'INTEGRATION',
        action: 'lti.launch',
      }),
    );
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'http://localhost:3002/canvas?exam=e1',
    );
  });

  it('rejects a replayed nonce', async () => {
    prisma.ltiLoginState.findUnique.mockResolvedValue({
      state: 'state-1',
      nonce: 'nonce-1',
      targetLinkUri: 'http://localhost:3002/api/lti/launch',
      expiresAt: new Date(Date.now() + 60_000),
    });
    jwt.verifyIdToken.mockReturnValue(makeClaims());
    prisma.ltiNonce.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: '6.0.0',
      }),
    );

    const req = {
      body: { id_token: 'jwt', state: 'state-1' },
      ip: '127.0.0.1',
      headers: {},
    } as unknown as Request;
    const res = { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response;

    await expect(service.handleLaunch(req, res)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('maps a Canvas course id to a unique local course code', async () => {
    prisma.course.findUnique
      .mockResolvedValueOnce(null) // canvasCourseId lookup
      .mockResolvedValueOnce({ id: 'existing' }); // first code collision
    prisma.course.create.mockResolvedValue({
      id: 'c1',
      code: 'CS101-1',
      title: 'Intro',
      canvasCourseId: 'course-9',
    });

    const course = await service.findOrCreateCourse({
      id: 'course-9',
      label: 'CS101',
      title: 'Intro',
    });

    expect(course.code).toBe('CS101-1');
    expect(prisma.course.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ code: 'CS101-1', canvasCourseId: 'course-9' }),
    });
  });

  it('scopes the exam context to a student enrolled course', async () => {
    prisma.exam.findUnique.mockResolvedValue({
      id: 'e1',
      courseId: 'c1',
      title: 'Midterm',
      status: 'DRAFT',
      canvasAssignmentId: null,
      ltiResourceLinkId: 'resource-link-1',
      course: { code: 'CS101', title: 'Intro', canvasCourseId: 'course-9' },
    });
    enrollments.enrolledCourseIds.mockResolvedValue(['c1']);

    const context = await service.getExamContext(
      { id: 'u1', email: 's@hau.edu', fullName: 'S', role: 'STUDENT', isActive: true, createdAt: '', updatedAt: '' },
      'e1',
    );

    expect(context.courseCode).toBe('CS101');
    expect(context.canvasCourseId).toBe('course-9');
  });
});
