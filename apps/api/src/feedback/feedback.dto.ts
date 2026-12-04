import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, type FeedbackCategory } from '@kuroha/contracts';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateFeedbackDto {
  @IsIn(FEEDBACK_CATEGORIES)
  category!: FeedbackCategory;

  @IsString()
  @Length(10, 4000)
  @Transform(trim)
  message!: string;

  @IsOptional()
  @IsString()
  @Length(1, 500)
  @Matches(/^\//, { message: 'pagePath must be a portal path starting with /.' })
  @Transform(trim)
  pagePath?: string;
}

export class TriageFeedbackDto {
  @IsIn(FEEDBACK_STATUSES)
  status!: (typeof FEEDBACK_STATUSES)[number];

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  @Transform(trim)
  triageNotes?: string;
}
