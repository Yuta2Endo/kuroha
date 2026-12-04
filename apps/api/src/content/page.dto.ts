import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, Length, Matches } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimArray = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim())
    : value;

export const PAGE_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
export const TAXONOMY_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export class CreatePageDto {
  @IsString()
  @Length(1, 200)
  @Transform(trim)
  title!: string;

  @IsString()
  @Length(1, 80)
  @Matches(PAGE_SLUG_PATTERN, {
    message: 'slug must use 1–80 lowercase letters, numbers, or hyphens',
  })
  @Transform(trim)
  slug!: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  @Transform(trim)
  summary?: string;

  @IsOptional()
  @Matches(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/)
  language?: string;

  @IsString()
  @Length(0, 200000)
  content!: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  @Transform(trim)
  editSummary?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(TAXONOMY_SLUG_PATTERN, {
    each: true,
    message: 'category slugs must use lowercase letters, numbers, or hyphens',
  })
  @Transform(trimArray)
  categorySlugs?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 40, { each: true })
  @Transform(trimArray)
  tags?: string[];
}

export class UpdatePageDto {
  @IsOptional()
  @IsString()
  @Length(1, 200)
  @Transform(trim)
  title?: string;

  @IsOptional()
  @IsString()
  @Length(1, 80)
  @Matches(PAGE_SLUG_PATTERN, {
    message: 'slug must use 1–80 lowercase letters, numbers, or hyphens',
  })
  @Transform(trim)
  slug?: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  @Transform(trim)
  summary?: string;

  @IsOptional()
  @Matches(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/)
  language?: string;

  @IsString()
  @Length(0, 200000)
  content!: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  @Transform(trim)
  editSummary?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(TAXONOMY_SLUG_PATTERN, { each: true })
  @Transform(trimArray)
  categorySlugs?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 40, { each: true })
  @Transform(trimArray)
  tags?: string[];
}

export class RequestChangesDto {
  @IsString()
  @Length(1, 500)
  @Transform(trim)
  reason!: string;
}

export class ArchivePageDto {
  @IsOptional()
  @IsString()
  @Length(0, 500)
  @Transform(trim)
  reason?: string;
}

export class CreateCategoryDto {
  @IsString()
  @Length(1, 40)
  @Matches(TAXONOMY_SLUG_PATTERN, {
    message: 'slug must use lowercase letters, numbers, or hyphens',
  })
  @Transform(trim)
  slug!: string;

  @IsString()
  @Length(1, 80)
  @Transform(trim)
  name!: string;
}

export class CreateTagDto {
  @IsString()
  @Length(1, 40)
  @Matches(TAXONOMY_SLUG_PATTERN, {
    message: 'slug must use lowercase letters, numbers, or hyphens',
  })
  @Transform(trim)
  slug!: string;

  @IsString()
  @Length(1, 60)
  @Transform(trim)
  name!: string;
}

export class PreviewPageDto {
  @IsString()
  @Length(0, 200000)
  content!: string;
}
