import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export class AssignInstructorsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  instructorIds!: string[];
}
