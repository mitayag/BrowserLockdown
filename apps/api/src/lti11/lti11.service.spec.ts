import { ServiceUnavailableException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '../config/config.service';
import { LtiService } from '../lti/lti.service';
import { Lti11OauthService } from './lti11-oauth.service';
import { Lti11Service } from './lti11.service';

function configured() {
  return {
    config: {
      webUrl: 'http://localhost:3002',
      lti11: { consumerKey: 'tool-key', sharedSecret: 'tool-secret' },
    },
  };
}

describe('Lti11Service', () => {
  let config: { config: { webUrl: string; lti11: { consumerKey: string; sharedSecret: string } } };
  let oauth: { verify: jest.Mock };
  let lti: {
    consumeNonce: jest.Mock;
    resolveRole: jest.Mock;
    findOrCreateUser: jest.Mock;
    findOrCreateCourse: jest.Mock;
    findOrCreateExam: jest.Mock;
    buildCanvasUrl: jest.Mock;
    completeLaunch: jest.Mock;
  };
  let service: Lti11Service;

  beforeEach(() => {
    config = configured();
    oauth = { verify: jest.fn() };
    lti = {
      consumeNonce: jest.fn().mockResolvedValue(undefined),
      resolveRole: jest.fn().mockReturnValue('STUDENT'),
      findOrCreateUser: jest.fn().mockResolvedValue({ id: 'u1', email: 's@hau.edu', role: 'STUDENT' }),
      findOrCreateCourse: jest.fn().mockResolvedValue({ id: 'c1', code: 'CS101' }),
      findOrCreateExam: jest.fn().mockResolvedValue({ id: 'e1', title: 'Midterm' }),
      buildCanvasUrl: jest.fn().mockReturnValue(undefined),
      completeLaunch: jest.fn().mockResolvedValue(undefined),
    };
    service = new Lti11Service(
      config as unknown as ConfigService,
      oauth as unknown as Lti11OauthService,
      lti as unknown as LtiService,
    );
  });

  it('reports LTI 1.1 as unconfigured when env vars are missing', () => {
    config.config.lti11 = { consumerKey: '', sharedSecret: '' };
    const status = service.configStatus();
    expect(status.configured).toBe(false);
    expect(status.missing).toContain('LTI11_CONSUMER_KEY');
    expect(status.missing).toContain('LTI11_SHARED_SECRET');
  });

  it('throws ServiceUnavailable when launching without configuration', async () => {
    config.config.lti11 = { consumerKey: '', sharedSecret: '' };
    const req = { body: {}, ip: '127.0.0.1', headers: {} } as unknown as Request;
    const res = { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response;

    await expect(service.handleLaunch(req, res)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('verifies the signature, provisions records, and completes the launch', async () => {
    const req = {
      body: {
        oauth_consumer_key: 'tool-key',
        oauth_nonce: 'nonce-1',
        user_id: '1234',
        roles: 'Learner',
        lis_person_contact_email_primary: 'student@hau.edu',
        context_id: 'course-9',
        context_title: 'Intro to CS',
        resource_link_id: 'rl-1',
        resource_link_title: 'Midterm',
      },
      ip: '127.0.0.1',
      headers: { 'user-agent': 'jest' },
    } as unknown as Request;
    const res = { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response;

    await service.handleLaunch(req, res);

    expect(oauth.verify).toHaveBeenCalledWith(
      expect.objectContaining({ oauth_nonce: 'nonce-1' }),
      expect.objectContaining({
        consumerKey: 'tool-key',
        sharedSecret: 'tool-secret',
        baseUrl: 'http://localhost:3002/api/lti11/launch',
      }),
    );
    expect(lti.consumeNonce).toHaveBeenCalledWith('nonce-1');
    expect(lti.findOrCreateUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'student@hau.edu', sub: 'canvas11:1234' }),
      'STUDENT',
    );
    expect(lti.findOrCreateCourse).toHaveBeenCalledWith({
      id: 'course-9',
      title: 'Intro to CS',
      label: undefined,
    });
    expect(lti.findOrCreateExam).toHaveBeenCalledWith(
      'c1',
      { id: 'rl-1', title: 'Midterm' },
      undefined,
      undefined,
    );
    expect(lti.completeLaunch).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'u1' }),
      expect.objectContaining({ id: 'c1' }),
      expect.objectContaining({ id: 'e1' }),
      'STUDENT',
      req,
      res,
      'lti11.launch',
    );
  });
});
