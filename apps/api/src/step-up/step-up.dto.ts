import { Transform } from 'class-transformer';
import { IsString, Length, Matches, ValidateIf } from 'class-validator';

export class StepUpDto {
  @ValidateIf((input: StepUpDto) => input.code === undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value : ''))
  @IsString()
  @Length(1, 128)
  password?: string;

  @ValidateIf((input: StepUpDto) => input.password === undefined)
  @Transform(({ value }) => {
    if (typeof value === 'number') {
      return String(value);
    }
    return typeof value === 'string' ? value.trim() : '';
  })
  @IsString()
  @Matches(/^\d{6,8}$/)
  code?: string;
}
