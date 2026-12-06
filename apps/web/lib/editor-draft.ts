export type StoredDraft = {
  title: string;
  pageSlug: string;
  summary: string;
  content: string;
  editSummary: string;
  categoryText: string;
  tagText: string;
  savedAt: number;
};

export type DraftComparable = {
  title: string;
  slug: string;
  summary: string;
  contentSource: string;
};

export function editorDraftKey(slug: string, pageId?: string): string {
  return `kuroha-editor-draft:${slug}:${pageId ?? 'new'}`;
}

/**
 * A stored draft is only worth restoring when it differs from what the page
 * already contains; otherwise it is just stale copy of the saved revision.
 */
export function draftMatchesPage(draft: StoredDraft, page: DraftComparable | null): boolean {
  if (!page) {
    return !draft.title && !draft.pageSlug && !draft.summary && !draft.content;
  }
  return (
    draft.title === page.title &&
    draft.pageSlug === page.slug &&
    draft.summary === page.summary &&
    draft.content === page.contentSource
  );
}
