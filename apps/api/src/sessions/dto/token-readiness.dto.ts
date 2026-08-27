import { IsBoolean, IsInt, IsString, Min } from 'class-validator';

/** Token-authenticated device-readiness report from the native agent. */
export class TokenReadinessDto {
  @IsString()
  token!: string;

  @IsInt()
  @Min(1)
  monitorCount!: number;

  @IsBoolean()
  removableStorageDetected!: boolean;
}
