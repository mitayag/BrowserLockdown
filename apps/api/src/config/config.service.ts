import { Injectable } from '@nestjs/common';
import { AppConfig, loadConfig } from '@sep/config';

@Injectable()
export class ConfigService {
  readonly config: AppConfig;

  constructor() {
    this.config = loadConfig();
  }
}
