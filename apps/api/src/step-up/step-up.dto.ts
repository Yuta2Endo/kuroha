import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class StepUpDto {
  @Transform(({ value }) => (typeof value === 'string' ? value : ''))
  @IsString()
  @Length(1, 128)
  password!: string;
}
