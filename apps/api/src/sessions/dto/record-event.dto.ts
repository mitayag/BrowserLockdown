import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { SessionEventType } from '@prisma/client';
import { SessionTokenDto } from './session-token.dto';

export class RecordEventDto extends SessionTokenDto {
  @IsEnum(SessionEventType)
  type!: SessionEventType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
