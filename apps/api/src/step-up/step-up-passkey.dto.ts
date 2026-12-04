import { IsObject } from 'class-validator';

export class StepUpPasskeyDto {
  @IsObject()
  response!: Record<string, unknown>;
}
