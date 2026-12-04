import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import {
  WIKI_THEME_ACCENTS,
  WIKI_THEME_DEFAULTS,
  wikiThemeSchema,
  type PublicWiki,
  type WikiTheme,
  type WikiThemeUpdate,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit.service';
import { WikisService } from './wikis.service';

type ThemeRow = {
  wiki_id: string;
  theme_config: unknown;
  updated_at: Date;
};

function parseTheme(value: unknown): WikiTheme {
  const parsed = wikiThemeSchema.safeParse(value);
  return parsed.success ? parsed.data : { ...WIKI_THEME_DEFAULTS };
}

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

function contrast(first: string, second: string): number {
  const one = luminance(first);
  const two = luminance(second);
  const lighter = Math.max(one, two);
  const darker = Math.min(one, two);
  return (lighter + 0.05) / (darker + 0.05);
}

function assertAccessibleTheme(theme: WikiTheme): void {
  const accent = WIKI_THEME_ACCENTS[theme.accent];
  const lightOk = contrast(accent.light, '#ffffff') >= 4.5;
  const darkOk = contrast(accent.dark, '#0B0B0F') >= 4.5;

  if (!lightOk || !darkOk) {
    throw new BadRequestException({
      code: 'THEME_CONTRAST_INVALID',
      message: 'That accent does not meet the accessible contrast requirement.',
    });
  }
}

@Injectable()
export class WikiThemesService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WikisService) private readonly wikis: WikisService,
  ) {}

  async get(
    wikiId: string,
  ): Promise<{ wikiId: string; theme: WikiTheme; updatedAt: string | null }> {
    const result = await this.database.query<ThemeRow>(
      `select wiki_id, theme_config, updated_at from wiki_themes where wiki_id = $1`,
      [wikiId],
    );
    const row = result.rows[0];

    if (!row) {
      return { wikiId, theme: { ...WIKI_THEME_DEFAULTS }, updatedAt: null };
    }

    return {
      wikiId: row.wiki_id,
      theme: parseTheme(row.theme_config),
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async update(
    wikiId: string,
    userId: string,
    input: WikiThemeUpdate,
  ): Promise<{ wikiId: string; theme: WikiTheme; updatedAt: string }> {
    const current = await this.get(wikiId);
    const parsed = wikiThemeSchema.safeParse({ ...current.theme, ...input });

    if (!parsed.success) {
      throw new BadRequestException({
        code: 'THEME_INVALID',
        message: 'The theme settings are invalid.',
      });
    }

    assertAccessibleTheme(parsed.data);

    const updatedAt = await this.database.withTransaction(async (client) => {
      const result = await client.query<ThemeRow>(
        `insert into wiki_themes (wiki_id, theme_config, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (wiki_id) do update
           set theme_config = excluded.theme_config,
               updated_at = now()
         returning wiki_id, theme_config, updated_at`,
        [wikiId, JSON.stringify(parsed.data)],
      );
      const row = result.rows[0];
      if (!row) {
        throw new Error('Theme upsert returned no row.');
      }

      await this.audit.record(
        {
          actorUserId: userId,
          wikiId,
          action: 'wiki.theme_updated',
          targetType: 'wiki',
          targetId: wikiId,
          metadataRedacted: {
            accent: parsed.data.accent,
            colorMode: parsed.data.colorMode,
            typography: parsed.data.typography,
            layout: parsed.data.layout,
          },
        },
        client,
      );

      return row.updated_at.toISOString();
    });

    return { wikiId, theme: parsed.data, updatedAt };
  }

  async publicBySlug(slug: string): Promise<PublicWiki> {
    const wiki = await this.wikis.findActiveBySlug(slug);

    if (!wiki || wiki.visibility === 'private') {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }

    const theme = await this.get(wiki.id);

    return {
      id: wiki.id,
      slug: wiki.slug,
      name: wiki.name,
      description: wiki.description,
      visibility: wiki.visibility,
      status: wiki.status,
      defaultLocale: wiki.defaultLocale,
      theme: theme.theme,
    };
  }
}
