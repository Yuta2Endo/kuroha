import { IsIn, IsInt, IsString, Length, Max, Min } from 'class-validator';

export const ALLOWED_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMediaType = (typeof ALLOWED_MEDIA_TYPES)[number];

export class CreateMediaIntentDto {
  @IsString()
  @Length(1, 255)
  filename!: string;

  @IsIn(ALLOWED_MEDIA_TYPES)
  contentType!: AllowedMediaType;

  @IsInt()
  @Min(1)
  @Max(5 * 1024 * 1024)
  byteSize!: number;
}
