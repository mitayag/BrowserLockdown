import { IsBoolean, IsInt, Min } from 'class-validator';

/** Device-readiness report submitted before launch by the native agent. */
export class RecordReadinessDto {
  @IsInt()
  @Min(1)
  monitorCount!: number;

  @IsBoolean()
  removableStorageDetected!: boolean;
}
