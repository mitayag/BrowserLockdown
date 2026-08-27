import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Lti11ConfigStatus } from '@sep/types';
import { ConfigService } from '../config/config.service';
import {
  LtiService,
  type CanvasContext,
  type CanvasResourceLink,
  type CanvasUserIdentity,
} from '../lti/lti.service';
import { Lti11OauthService } from './lti11-oauth.service';

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return undefined;
}

/**
 * Canvas LTI 1.1 (legacy) launch support. Kept in its own module; it reuses
 * the LTI 1.3 provisioning/session logic in `LtiService` after verifying the
 * OAuth 1.0a signature and normalizing the launch into the shared shape.
 */
@Injectable()
export class Lti11Service {
  constructor(
    private readonly config: ConfigService,
    private readonly oauth: Lti11OauthService,
    private readonly lti: LtiService,
  ) {}

  configStatus(): Lti11ConfigStatus {
    const config = this.config.config.lti11;
    const launchUrl = new URL(
      '/api/lti11/launch',
      this.config.config.webUrl,
    ).toString();
    const missing: string[] = [];
    if (!config.consumerKey) {
      missing.push('LTI11_CONSUMER_KEY');
    }
    if (!config.sharedSecret) {
      missing.push('LTI11_SHARED_SECRET');
    }
    return {
      configured: missing.length === 0,
      consumerKey: config.consumerKey || null,
      hasSharedSecret: Boolean(config.sharedSecret),
      launchUrl,
      missing,
    };
  }

  async handleLaunch(req: Request, res: Response): Promise<void> {
    const config = this.config.config.lti11;
    if (!config.consumerKey || !config.sharedSecret) {
      throw new ServiceUnavailableException('LTI 1.1 integration is not configured');
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === 'string') {
        params[key] = value;
      }
    }

    const baseUrl = new URL(
      '/api/lti11/launch',
      this.config.config.webUrl,
    ).toString();
    this.oauth.verify(params, {
      consumerKey: config.consumerKey,
      sharedSecret: config.sharedSecret,
      baseUrl,
    });

    await this.lti.consumeNonce(params.oauth_nonce);

    const roles = (params.roles ?? '')
      .split(',')
      .map((role) => role.trim())
      .filter(Boolean);
    const role = this.lti.resolveRole(roles);

    const identity: CanvasUserIdentity = {
      sub: this.buildSubject(params),
      email: asString(params.lis_person_contact_email_primary),
      name: asString(params.lis_person_name_full),
      givenName: asString(params.lis_person_name_given),
      familyName: asString(params.lis_person_name_family),
    };
    const context: CanvasContext = {
      id: asString(params.context_id),
      label: asString(params.context_label),
      title: asString(params.context_title),
    };
    const resourceLink: CanvasResourceLink = {
      id: asString(params.resource_link_id),
      title: asString(params.resource_link_title),
    };

    const user = await this.lti.findOrCreateUser(identity, role);
    const course = await this.lti.findOrCreateCourse(context);
    const assignmentId = asString(params.ext_lti_assignment_id);
    const canvasUrl = this.lti.buildCanvasUrl(course.canvasCourseId, assignmentId);
    const exam = await this.lti.findOrCreateExam(
      course.id,
      resourceLink,
      assignmentId ? { canvas_assignment_id: assignmentId } : undefined,
      canvasUrl,
    );

    await this.lti.completeLaunch(user, course, exam, role, req, res, 'lti11.launch');
  }

  /** Stable, namespaced subject for LTI 1.1 users (kept distinct from 1.3 subs). */
  private buildSubject(params: Record<string, string>): string {
    const base =
      asString(params.user_id) ??
      asString(params.lis_person_sourcedid) ??
      asString(params.lis_person_contact_email_primary) ??
      'unknown';
    return `canvas11:${base}`;
  }
}
