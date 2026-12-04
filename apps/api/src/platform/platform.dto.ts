import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';

import {
  PLATFORM_ROLES,
  SUPPORT_ACCESS_KINDS,
  SUPPORT_ACCESS_REASON_CODES,
  TENANT_LIFECYCLE_ACTIONS,
  TENANT_LIFECYCLE_REASONS,
} from '@kuroha/contracts';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const FLAG_KEY_PATTERN = /^[a-z0-9_.-]{2,64}$/;

export class CreateStaffDto {
  @IsEmail()
  @Transform(trim)
  email!: string;

  @IsIn(PLATFORM_ROLES)
  role!: (typeof PLATFORM_ROLES)[number];
}

export class UpdateStaffDto {
  @IsOptional()
  @IsIn(PLATFORM_ROLES)
  role?: (typeof PLATFORM_ROLES)[number];

  @IsOptional()
  @IsIn(['active', 'suspended', 'revoked'])
  status?: 'active' | 'suspended' | 'revoked';
}

export class TenantLifecycleDto {
  @IsIn(TENANT_LIFECYCLE_ACTIONS)
  action!: (typeof TENANT_LIFECYCLE_ACTIONS)[number];

  @IsIn(TENANT_LIFECYCLE_REASONS)
  reasonCode!: (typeof TENANT_LIFECYCLE_REASONS)[number];

  @IsString()
  @Length(10, 1000)
  @Transform(trim)
  reasonText!: string;
}

export class SupportAccessDto {
  @IsIn(SUPPORT_ACCESS_KINDS)
  kind!: (typeof SUPPORT_ACCESS_KINDS)[number];

  @IsIn(SUPPORT_ACCESS_REASON_CODES)
  reasonCode!: (typeof SUPPORT_ACCESS_REASON_CODES)[number];

  @IsString()
  @Length(10, 1000)
  @Transform(trim)
  reasonText!: string;

  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes!: number;

  @IsOptional()
  @IsUUID()
  userId?: string;
}

export class RevokeSupportDto {
  @IsOptional()
  @IsString()
  @Length(0, 1000)
  @Transform(trim)
  reasonText?: string;
}

export class RecordAccessReviewDto {
  @IsString()
  @Length(10, 2000)
  @Transform(trim)
  notes!: string;
}

export class FeatureFlagCreateDto {
  @IsString()
  @Matches(FLAG_KEY_PATTERN, {
    message: 'key must use 2–64 lowercase letters, numbers, dots, dashes, or underscores',
  })
  @Transform(trim)
  key!: string;

  @IsString()
  @Length(1, 120)
  @Transform(trim)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  @Transform(trim)
  description?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  rolloutPercentage?: number;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

export class FeatureFlagUpdateDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  @Transform(trim)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  @Transform(trim)
  description?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  rolloutPercentage?: number;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

export class FeatureFlagOverrideDto {
  @IsBoolean()
  enabled!: boolean;
}
