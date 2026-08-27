import { IsBoolean, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { ExitBehavior } from '@prisma/client';

/** Lockdown/monitoring fields shared by policy presets and exam policies. */
export class PolicyFieldsDto {
  @IsOptional()
  @IsBoolean()
  restrictCopyPaste?: boolean;

  @IsOptional()
  @IsBoolean()
  restrictPrinting?: boolean;

  @IsOptional()
  @IsBoolean()
  restrictExternalNavigation?: boolean;

  @IsOptional()
  @IsBoolean()
  restrictApplicationSwitching?: boolean;

  @IsOptional()
  @IsBoolean()
  restrictScreenCapture?: boolean;

  @IsOptional()
  @IsBoolean()
  webcamRequired?: boolean;

  @IsOptional()
  @IsBoolean()
  monitoringEnabled?: boolean;

  @IsOptional()
  @IsEnum(ExitBehavior)
  authorizedExitBehavior?: ExitBehavior;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxMonitors?: number;

  @IsOptional()
  @IsBoolean()
  blockExternalStorage?: boolean;

  @IsOptional()
  @IsBoolean()
  deviceCheckRequired?: boolean;
}
