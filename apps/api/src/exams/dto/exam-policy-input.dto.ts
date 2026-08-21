import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PolicyFieldsDto } from '../../policies/dto/policy-fields.dto';

/**
 * Policy configuration attached to an exam. Provide a `presetId` to copy a
 * preset, and/or inline fields to override specific values.
 */
export class ExamPolicyInputDto extends PolicyFieldsDto {
  @IsOptional()
  @IsString()
  presetId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;
}
