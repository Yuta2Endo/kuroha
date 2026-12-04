import { API_BASE_URL } from '@/lib/wiki-api';

type MediaRouteProps = {
  params: Promise<{ wikiSlug: string; assetId: string }>;
};

export async function GET(request: Request, { params }: MediaRouteProps) {
  const { wikiSlug, assetId } = await params;
  const size = new URL(request.url).searchParams.get('size');
  const suffix = size === 'thumb' ? '?size=thumb' : '';
  const response = await fetch(
    `${API_BASE_URL}/public/wikis/${encodeURIComponent(wikiSlug)}/media/${encodeURIComponent(assetId)}${suffix}`,
    { cache: 'no-store' },
  );

  if (!response.ok || !response.body) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(response.body, {
    status: 200,
    headers: {
      'Content-Type': response.headers.get('content-type') ?? 'image/webp',
      'Cache-Control':
        response.headers.get('cache-control') ?? 'private, no-store, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  });
}
