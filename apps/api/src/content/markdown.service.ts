import { BadRequestException, Injectable } from '@nestjs/common';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';

import type { PageHeading } from '@kuroha/contracts';

export const MAX_CONTENT_LENGTH = 200_000;
export const MAX_CONTENT_LINES = 5_000;
export const RENDERER_VERSION = 'markdown-it-15/sanitize-html-2.17';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'del',
  's',
  'blockquote',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'code',
  'pre',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'img',
];

const headingAttributes = ['id'];

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: false,
  breaks: false,
  maxNesting: 20,
});

md.renderer.rules.heading_open = (tokens, index, options, env, self) => {
  const token = tokens[index];
  const inline = tokens[index + 1];
  if (!token) {
    return self.renderToken(tokens, index, options);
  }

  const text = inline?.content?.trim() || 'section';
  const state = env as { headings?: PageHeading[]; usedHeadingIds?: Set<string> };
  const used = (state.usedHeadingIds ??= new Set<string>());
  const base =
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'section';
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  (state.headings ??= []).push({
    id,
    text,
    level: Number(token.tag.slice(1)),
  });
  token.attrSet('id', id);
  return self.renderToken(tokens, index, options);
};

@Injectable()
export class MarkdownService {
  render(source: string): { html: string; headings: PageHeading[] } {
    if (source.length > MAX_CONTENT_LENGTH) {
      throw new BadRequestException({
        code: 'CONTENT_TOO_LARGE',
        message: `Article content must be at most ${MAX_CONTENT_LENGTH.toLocaleString()} characters.`,
      });
    }
    if (source.split('\n').length > MAX_CONTENT_LINES) {
      throw new BadRequestException({
        code: 'CONTENT_TOO_MANY_LINES',
        message: `Article content must be at most ${MAX_CONTENT_LINES.toLocaleString()} lines.`,
      });
    }

    const env: { headings: PageHeading[]; usedHeadingIds: Set<string> } = {
      headings: [],
      usedHeadingIds: new Set(),
    };
    const rendered = md.render(source, env);
    const html = sanitizeHtml(rendered, {
      allowedTags: ALLOWED_TAGS,
      allowedAttributes: {
        a: ['href', 'title', 'rel'],
        img: ['src', 'alt', 'title'],
        code: ['class'],
        pre: ['class'],
        h1: headingAttributes,
        h2: headingAttributes,
        h3: headingAttributes,
        h4: headingAttributes,
        h5: headingAttributes,
        h6: headingAttributes,
      },
      allowedSchemes: ['http', 'https', 'mailto'],
      allowProtocolRelative: false,
      transformTags: {
        a: (tagName, attribs) => ({
          tagName,
          attribs: {
            ...attribs,
            rel: 'nofollow noopener noreferrer',
          },
        }),
      },
    });

    return { html, headings: env.headings };
  }
}
