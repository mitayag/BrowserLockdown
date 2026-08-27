import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import type { Course, Exam, User } from '@prisma/client';
import { AUTH_COOKIE_NAME } from '@sep/shared';
import type { CanvasExamContext, CurrentUser, LtiConfigStatus, UserRole } from '@sep/types';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { SessionService } from '../auth/session.service';
import { CsrfService } from '../auth/csrf.service';
import { ConfigService } from '../config/config.service';
import { CourseAccessService } from '../courses/course-access.service';
import { EnrollmentService } from '../courses/enrollment.service';
import { PrismaService } from '../prisma/prisma.service';
import { LtiJwtService, type LtiClaims } from './lti-jwt.service';

const LOGIN_STATE_TTL_MS = 10 * 60 * 1000;

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 0) {
    return value[0];
  }
  return undefined;
}

function placeholderEmail(sub: string): string {
  const safe = sub.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120) || 'user';
  return `canvas-${safe}@canvas.local`;
}

/** Normalized Canvas user identity shared by the LTI 1.3 and 1.1 flows. */
export interface CanvasUserIdentity {
  sub: string;
  email?: string;
  name?: string;
  givenName?: string;
  familyName?: string;
}

export interface CanvasContext {
  id?: string;
  label?: string;
  title?: string;
}

export interface CanvasResourceLink {
  id?: string;
  title?: string;
}

function displayName(identity: CanvasUserIdentity, email: string | undefined): string {
  const name = identity.name?.trim();
  if (name) {
    return name;
  }
  const given = identity.givenName?.trim();
  const family = identity.familyName?.trim();
  if (given || family) {
    return [given, family].filter(Boolean).join(' ');
  }
  const local = email?.split('@')[0]?.trim();
  return local || 'Canvas User';
}

/**
 * Canvas LTI 1.3 integration (Phase 4). Kept in a dedicated module so
 * Canvas-specific logic stays isolated from the core lockdown client and the
 * rest of the platform. Canvas is the academic source of truth: launches map
 * Canvas course/assessment/user identifiers onto local records and establish a
 * local session.
 */
@Injectable()
export class LtiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: LtiJwtService,
    private readonly audit: AuditService,
    private readonly password: PasswordService,
    private readonly sessions: SessionService,
    private readonly csrf: CsrfService,
    private readonly config: ConfigService,
    private readonly access: CourseAccessService,
    private readonly enrollments: EnrollmentService,
  ) {}

  /** Non-secret Canvas integration status for the admin page. */
  configStatus(): LtiConfigStatus {
    const lti = this.config.config.lti;
    const loginUrl = new URL('/api/lti/login', this.config.config.webUrl).toString();
    const launchUrl = new URL('/api/lti/launch', this.config.config.webUrl).toString();

    const required: Array<{ key: string; present: boolean }> = [
      { key: 'LTI_ISSUER', present: Boolean(lti.issuer) },
      { key: 'LTI_CLIENT_ID', present: Boolean(lti.clientId) },
      { key: 'LTI_DEPLOYMENT_ID', present: Boolean(lti.deploymentId) },
      { key: 'LTI_AUTH_LOGIN_URL', present: Boolean(lti.authLoginUrl) },
      { key: 'LTI_JWKS_URL', present: Boolean(lti.jwksUrl) },
    ];
    const missing = required.filter((item) => !item.present).map((item) => item.key);

    return {
      configured: missing.length === 0,
      issuer: lti.issuer || null,
      clientIdPresent: Boolean(lti.clientId),
      deploymentId: lti.deploymentId || null,
      authLoginUrl: lti.authLoginUrl || null,
      authTokenUrl: lti.authTokenUrl || null,
      jwksUrl: lti.jwksUrl || null,
      hasPrivateKey: Boolean(lti.privateKey),
      hasPublicKey: Boolean(lti.publicKey),
      missing,
      loginUrl,
      launchUrl,
      toolPublicJwk: this.jwt.exportPublicJwk(lti.publicKey),
    };
  }

  /** Build the Canvas OIDC login redirect URL and persist the login state. */
  async buildLoginUrl(query: Record<string, unknown>): Promise<string> {
    this.assertConfigured();
    const lti = this.config.config.lti;

    const iss = asString(query.iss);
    const loginHint = asString(query.login_hint);
    const targetLinkUri = asString(query.target_link_uri);
    const clientId = asString(query.client_id);
    const deploymentId = asString(query.lti_deployment_id);
    const messageHint = asString(query.lti_message_hint);

    if (!iss || !loginHint || !targetLinkUri) {
      throw new BadRequestException('Missing required OIDC login parameters');
    }
    if (iss !== lti.issuer) {
      throw new UnauthorizedException('LTI issuer is invalid');
    }
    if (clientId && clientId !== lti.clientId) {
      throw new UnauthorizedException('LTI client id is invalid');
    }
    if (deploymentId && deploymentId !== lti.deploymentId) {
      throw new UnauthorizedException('LTI deployment id is invalid');
    }
    if (!this.isAllowedLaunchTarget(targetLinkUri)) {
      throw new BadRequestException('Invalid launch target');
    }

    const nonce = randomBytes(32).toString('base64url');
    const state = randomBytes(32).toString('base64url');
    await this.prisma.ltiLoginState.create({
      data: {
        state,
        nonce,
        targetLinkUri,
        expiresAt: new Date(Date.now() + LOGIN_STATE_TTL_MS),
      },
    });

    const url = new URL(lti.authLoginUrl);
    url.searchParams.set('client_id', lti.clientId);
    url.searchParams.set('login_hint', loginHint);
    if (messageHint) {
      url.searchParams.set('lti_message_hint', messageHint);
    }
    url.searchParams.set('nonce', nonce);
    url.searchParams.set('redirect_uri', targetLinkUri);
    url.searchParams.set('response_type', 'id_token');
    url.searchParams.set('response_mode', 'form_post');
    url.searchParams.set('scope', 'openid');
    url.searchParams.set('prompt', 'none');
    url.searchParams.set('state', state);
    return url.toString();
  }

  /**
   * Validate a Canvas launch (id_token + state), map identifiers to local
   * records, establish a session, and redirect to the web app.
   */
  async handleLaunch(req: Request, res: Response): Promise<void> {
    this.assertConfigured();
    const lti = this.config.config.lti;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const idToken = asString(body.id_token);
    const state = asString(body.state);
    if (!idToken || !state) {
      throw new BadRequestException('Missing id_token or state');
    }

    const loginState = await this.prisma.ltiLoginState.findUnique({
      where: { state },
    });
    if (!loginState || loginState.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('LTI login state is invalid or expired');
    }
    // Single-use: consume the state before any further validation.
    await this.prisma.ltiLoginState
      .delete({ where: { state } })
      .catch(() => undefined);

    const jwks = await this.jwt.fetchJwks(lti.jwksUrl);
    const claims = this.jwt.verifyIdToken(idToken, {
      issuer: lti.issuer,
      clientId: lti.clientId,
      deploymentId: lti.deploymentId,
      nonce: loginState.nonce,
      jwks,
    });
    await this.consumeNonce(claims.nonce);

    const ltiRole = this.resolveRole(claims.roles);
    const user = await this.findOrCreateUser(claims, ltiRole);
    const course = await this.findOrCreateCourse(claims.context);
    const assignmentId =
      claims.custom?.canvas_assignment_id ?? claims.custom?.assignment_id;
    const canvasUrl = this.buildCanvasUrl(course.canvasCourseId, assignmentId);
    const exam = await this.findOrCreateExam(
      course.id,
      claims.resourceLink,
      claims.custom,
      canvasUrl,
    );

    await this.completeLaunch(user, course, exam, ltiRole, req, res, 'lti.launch');
  }

  /**
   * Shared launch tail used by LTI 1.3 and LTI 1.1: assigns the user to the
   * course (instructor) or records enrollment (student), audits the launch,
   * establishes a session, and redirects to the web app.
   */
  async completeLaunch(
    user: User,
    course: Course,
    exam: Exam,
    role: UserRole,
    req: Request,
    res: Response,
    action: string,
  ): Promise<void> {
    if (role === 'FACULTY' && user.role === 'FACULTY') {
      await this.prisma.courseInstructor.upsert({
        where: { courseId_userId: { courseId: course.id, userId: user.id } },
        create: { courseId: course.id, userId: user.id },
        update: {},
      });
    }
    if (role === 'STUDENT') {
      await this.enrollments.upsert(user.id, course.id);
    }

    await this.audit.record({
      actorId: user.id,
      category: 'INTEGRATION',
      action,
      targetType: 'exam',
      targetId: exam.id,
      metadata: {
        summary: `Canvas LTI launch: ${user.email} (${role}) → ${exam.title}`,
      },
      ipAddress: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });

    const issued = await this.sessions.issue(user.id);
    res.cookie(AUTH_COOKIE_NAME, issued.token, {
      httpOnly: true,
      secure: this.config.config.cookieSecure,
      sameSite: 'lax',
      path: '/',
      expires: issued.expiresAt,
    });
    this.csrf.setCookie(res, this.csrf.generate());

    const target = new URL('/canvas', this.config.config.webUrl);
    target.searchParams.set('exam', exam.id);
    res.redirect(302, target.toString());
  }

  /** Canvas-linked exam context for the LTI redirect landing page. */
  async getExamContext(user: CurrentUser, id: string): Promise<CanvasExamContext> {
    const exam = await this.prisma.exam.findUnique({
      where: { id },
      include: {
        course: { select: { code: true, title: true, canvasCourseId: true } },
      },
    });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }

    if (user.role === 'ADMIN') {
      // full access
    } else if (user.role === 'FACULTY') {
      await this.access.assertCanManage(user, exam.courseId);
    } else if (user.role === 'STUDENT') {
      const enrolled = await this.enrollments.enrolledCourseIds(user.id);
      if (enrolled !== undefined && !enrolled.includes(exam.courseId)) {
        throw new ForbiddenException('You are not enrolled in this course');
      }
    } else {
      throw new ForbiddenException('Insufficient permissions');
    }

    return {
      id: exam.id,
      title: exam.title,
      courseCode: exam.course.code,
      courseTitle: exam.course.title,
      status: exam.status,
      canvasCourseId: exam.course.canvasCourseId,
      canvasAssignmentId: exam.canvasAssignmentId,
      ltiResourceLinkId: exam.ltiResourceLinkId,
      canvasUrl: exam.canvasUrl,
    };
  }

  // -------------------------------------------------------------------------

  private isLaunchConfigured(): boolean {
    const lti = this.config.config.lti;
    return Boolean(
      lti.issuer && lti.clientId && lti.deploymentId && lti.authLoginUrl && lti.jwksUrl,
    );
  }

  private assertConfigured(): void {
    if (!this.isLaunchConfigured()) {
      throw new ServiceUnavailableException('Canvas integration is not configured');
    }
  }

  private isAllowedLaunchTarget(target: string): boolean {
    const launchUrl = new URL(
      '/api/lti/launch',
      this.config.config.webUrl,
    ).toString();
    return target.replace(/\/+$/, '') === launchUrl.replace(/\/+$/, '');
  }

  async consumeNonce(nonce: string): Promise<void> {
    try {
      await this.prisma.ltiNonce.create({
        data: { nonce, expiresAt: new Date(Date.now() + LOGIN_STATE_TTL_MS) },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new UnauthorizedException('LTI nonce has already been used');
      }
      throw error;
    }
  }

  resolveRole(roles: string[] | undefined): UserRole {
    const items = (roles ?? []).map((role) => role.toLowerCase());
    const instructor = items.some((role) =>
      /(instructor|teachingassistant|administrator|admin|contentdeveloper|mentor|staff)/.test(
        role,
      ),
    );
    if (instructor) {
      return 'FACULTY';
    }
    return 'STUDENT';
  }

  async findOrCreateUser(
    identity: CanvasUserIdentity,
    role: UserRole,
  ): Promise<User> {
    const sub = identity.sub;
    const email = identity.email?.trim().toLowerCase() || undefined;

    let user = await this.prisma.user.findUnique({ where: { ltiSubject: sub } });
    if (user) {
      return user;
    }

    if (email) {
      user = await this.prisma.user.findUnique({ where: { email } });
      if (user) {
        if (!user.ltiSubject) {
          user = await this.prisma.user.update({
            where: { id: user.id },
            data: { ltiSubject: sub },
          });
        }
        return user;
      }
    }

    const resolvedEmail = email ?? placeholderEmail(sub);
    user = await this.prisma.user.create({
      data: {
        email: resolvedEmail,
        fullName: displayName(identity, resolvedEmail),
        passwordHash: await this.password.hash(
          randomBytes(32).toString('base64url'),
        ),
        role,
        ltiSubject: sub,
        isActive: true,
      },
    });
    await this.audit.record({
      actorId: user.id,
      category: 'INTEGRATION',
      action: 'lti.provision.user',
      targetType: 'user',
      targetId: user.id,
      metadata: { summary: `Provisioned ${resolvedEmail} (${role}) from Canvas` },
    });
    return user;
  }

  async findOrCreateCourse(context: CanvasContext | undefined): Promise<Course> {
    const canvasCourseId = context?.id;
    if (!canvasCourseId) {
      throw new BadRequestException('LTI launch is missing a course context');
    }

    const existing = await this.prisma.course.findUnique({
      where: { canvasCourseId },
    });
    if (existing) {
      return existing;
    }

    const label = context.label?.trim() || `CANVAS-${canvasCourseId}`;
    const title = context.title?.trim() || label;
    let code = label;
    let suffix = 1;
    while (await this.prisma.course.findUnique({ where: { code } })) {
      code = `${label}-${suffix}`;
      suffix += 1;
    }

    const course = await this.prisma.course.create({
      data: { code, title, canvasCourseId, isActive: true },
    });
    await this.audit.record({
      category: 'INTEGRATION',
      action: 'lti.provision.course',
      targetType: 'course',
      targetId: course.id,
      metadata: { summary: `Provisioned course ${course.code} from Canvas` },
    });
    return course;
  }

  async findOrCreateExam(
    courseId: string,
    resourceLink: CanvasResourceLink | undefined,
    custom: Record<string, string> | undefined,
    canvasUrl?: string,
  ): Promise<Exam> {
    const ltiResourceLinkId = resourceLink?.id;
    if (!ltiResourceLinkId) {
      throw new BadRequestException('LTI launch is missing a resource link');
    }

    const existing = await this.prisma.exam.findUnique({
      where: { ltiResourceLinkId },
    });
    if (existing) {
      if (!existing.canvasUrl && canvasUrl) {
        await this.prisma.exam.update({
          where: { id: existing.id },
          data: { canvasUrl },
        });
        existing.canvasUrl = canvasUrl;
      }
      return existing;
    }

    const assignmentId = custom?.canvas_assignment_id ?? custom?.assignment_id;
    const exam = await this.prisma.exam.create({
      data: {
        courseId,
        title: resourceLink.title?.trim() || 'Canvas assessment',
        ltiResourceLinkId,
        canvasAssignmentId: assignmentId?.trim() || null,
        canvasUrl: canvasUrl ?? null,
        status: 'DRAFT',
      },
    });
    await this.audit.record({
      category: 'INTEGRATION',
      action: 'lti.provision.exam',
      targetType: 'exam',
      targetId: exam.id,
      metadata: { summary: `Provisioned exam "${exam.title}" from Canvas` },
    });
    return exam;
  }

  /**
   * Build the Canvas assignment/quiz URL Safe Exam Browser should open, from
   * the configured Canvas domain plus the course and assignment identifiers.
   * Returns undefined when the domain or identifiers are unavailable.
   */
  buildCanvasUrl(
    canvasCourseId: string | null | undefined,
    assignmentId: string | null | undefined,
  ): string | undefined {
    const domain = this.config.config.canvasDomain;
    if (!domain || !canvasCourseId || !assignmentId) {
      return undefined;
    }
    return `${domain}/courses/${canvasCourseId}/assignments/${assignmentId}`;
  }
}
