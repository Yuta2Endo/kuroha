import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

const REPORT_REASONS = [
  'spam',
  'abuse',
  'harassment',
  'misinformation',
  'off_topic',
  'other',
] as const;

const MODERATION_REASONS = [...REPORT_REASONS, 'policy'] as const;

const MODERATION_ACTIONS = [
  'hide_thread',
  'restore_thread',
  'lock_thread',
  'unlock_thread',
  'hide_post',
  'restore_post',
  'resolve_report',
  'dismiss_report',
  'escalate_report',
] as const;

export class CreateThreadDto {
  @IsOptional()
  @IsUUID()
  pageId?: string;

  @IsString()
  @Length(1, 200)
  title!: string;

  @IsString()
  @Length(1, 20000)
  body!: string;
}

export class CreatePostDto {
  @IsString()
  @Length(1, 20000)
  body!: string;
}

export class CreateReportDto {
  @IsUUID()
  wikiId!: string;

  @IsIn(['thread', 'post', 'page'])
  targetType!: 'thread' | 'post' | 'page';

  @IsUUID()
  targetId!: string;

  @IsIn(REPORT_REASONS)
  reasonCode!: (typeof REPORT_REASONS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reasonText?: string;
}

export class ModerationActionDto {
  @IsIn(MODERATION_ACTIONS)
  action!: (typeof MODERATION_ACTIONS)[number];

  @IsIn(MODERATION_REASONS)
  reasonCode!: (typeof MODERATION_REASONS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reasonText?: string;
}

export class UpdateCommunitySettingsDto {
  @IsOptional()
  @IsBoolean()
  discussionsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  reportsEnabled?: boolean;
}

export class UpdateNotificationPreferencesDto {
  @IsBoolean()
  inAppEnabled!: boolean;
}
