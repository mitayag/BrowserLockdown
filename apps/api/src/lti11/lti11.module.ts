import { Module } from '@nestjs/common';
import { LtiModule } from '../lti/lti.module';
import { Lti11Controller } from './lti11.controller';
import { Lti11OauthService } from './lti11-oauth.service';
import { Lti11Service } from './lti11.service';

@Module({
  imports: [LtiModule],
  controllers: [Lti11Controller],
  providers: [Lti11Service, Lti11OauthService],
  exports: [Lti11Service],
})
export class Lti11Module {}
