import { IsString, MaxLength } from 'class-validator';

export class SessionTokenDto {
  @IsString()
  @MaxLength(512)
  token!: string;
}
