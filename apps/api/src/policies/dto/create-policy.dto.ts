import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PolicyFieldsDto } from './policy-fields.dto';

export class CreatePolicyDto extends PolicyFieldsDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
