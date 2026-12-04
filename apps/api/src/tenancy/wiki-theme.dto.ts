import { IsIn, IsOptional } from 'class-validator';

import {
  WIKI_THEME_ACCENT_KEYS,
  type WikiThemeAccent,
  type WikiThemeUpdate,
} from '@kuroha/contracts';

export class UpdateWikiThemeDto implements WikiThemeUpdate {
  @IsOptional()
  @IsIn(WIKI_THEME_ACCENT_KEYS)
  accent?: WikiThemeAccent;

  @IsOptional()
  @IsIn(['dark', 'light', 'system'])
  colorMode?: 'dark' | 'light' | 'system';

  @IsOptional()
  @IsIn(['editorial', 'compact'])
  typography?: 'editorial' | 'compact';

  @IsOptional()
  @IsIn(['standard', 'wide'])
  layout?: 'standard' | 'wide';
}
