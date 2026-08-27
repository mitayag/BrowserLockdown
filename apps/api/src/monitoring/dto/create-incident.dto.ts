import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { IncidentSeverity } from '@prisma/client';

/** A proctor/faculty-authored incident marker attached to a session. */
export class CreateIncidentDto {
  @IsOptional()
  @IsEnum(IncidentSeverity)
  severity?: IncidentSeverity;

  @IsString()
  @MaxLength(60)
  category!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
