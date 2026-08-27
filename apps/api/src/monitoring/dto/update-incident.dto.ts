import { IsEnum } from 'class-validator';
import { IncidentStatus } from '@prisma/client';

/** Move an incident through the review workflow. */
export class UpdateIncidentDto {
  @IsEnum(IncidentStatus)
  status!: IncidentStatus;
}
