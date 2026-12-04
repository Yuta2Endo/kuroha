import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

import { SLUG_PATTERN } from './wikis.service';
import { WIKI_VISIBILITIES } from './tenancy.types';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateWikiDto {
  @IsString()
  @Length(3, 63)
  @Matches(SLUG_PATTERN, {
    message: 'slug must use 3–63 lowercase letters, numbers, or hyphens',
  })
  @Transform(trim)
  slug!: string;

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
  @IsIn(WIKI_VISIBILITIES)
  visibility?: (typeof WIKI_VISIBILITIES)[number];

  @IsOptional()
  @Matches(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/)
  defaultLocale?: string;
}

export class UpdateWikiDto {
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
  @IsIn(WIKI_VISIBILITIES)
  visibility?: (typeof WIKI_VISIBILITIES)[number];

  @IsOptional()
  @Matches(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/)
  defaultLocale?: string;
}

const MEMBER_ROLES = ['admin', 'editor', 'moderator', 'member'] as const;

export class AddWikiMemberDto {
  @IsEmail()
  @Transform(trim)
  email!: string;

  @IsIn(MEMBER_ROLES)
  role!: (typeof MEMBER_ROLES)[number];
}

export class UpdateWikiMemberDto {
  @IsIn(MEMBER_ROLES)
  role!: (typeof MEMBER_ROLES)[number];
}

export class AddWikiDomainDto {
  @IsString()
  @Length(1, 253)
  @Transform(trim)
  hostname!: string;
}
