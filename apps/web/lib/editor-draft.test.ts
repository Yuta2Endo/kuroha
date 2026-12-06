import { describe, expect, it } from 'vitest';

import { draftMatchesPage, editorDraftKey, type StoredDraft } from './editor-draft';

const draft: StoredDraft = {
  title: 'Anime',
  pageSlug: 'anime',
  summary: 'An anime wiki',
  content: '# Anime',
  editSummary: '',
  categoryText: '',
  tagText: '',
  savedAt: 1,
};

const page = {
  title: 'Anime',
  slug: 'anime',
  summary: 'An anime wiki',
  contentSource: '# Anime',
};

describe('editorDraftKey', () => {
  it('separates new pages from existing ones', () => {
    expect(editorDraftKey('anime')).toBe('kuroha-editor-draft:anime:new');
    expect(editorDraftKey('anime', 'page-1')).toBe('kuroha-editor-draft:anime:page-1');
  });
});

describe('draftMatchesPage', () => {
  it('matches when every compared field equals the saved page', () => {
    expect(draftMatchesPage(draft, page)).toBe(true);
  });

  it('differs when the content was edited', () => {
    expect(draftMatchesPage({ ...draft, content: '# Changed' }, page)).toBe(false);
  });

  it('differs when the title was edited', () => {
    expect(draftMatchesPage({ ...draft, title: 'Other' }, page)).toBe(false);
  });

  it('treats an empty draft for a new page as unchanged', () => {
    const empty = { ...draft, title: '', pageSlug: '', summary: '', content: '' };
    expect(draftMatchesPage(empty, null)).toBe(true);
  });

  it('treats a non-empty draft for a new page as worth restoring', () => {
    expect(draftMatchesPage(draft, null)).toBe(false);
  });
});
