import { ImageResponse } from 'next/og';

export const alt = 'KUROHA article';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}) {
  const { slug, pageSlug } = await params;
  const wiki = decodeURIComponent(slug).replace(/-/g, ' ');
  const article = decodeURIComponent(pageSlug).replace(/-/g, ' ');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0b0b0f',
          color: '#f4f2f0',
          padding: '72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            fontSize: '26px',
            color: '#a5a3ac',
          }}
        >
          <div style={{ display: 'flex', color: '#f2a0aa', textTransform: 'uppercase', letterSpacing: '0.14em' }}>
            {wiki}
          </div>
          <div style={{ display: 'flex' }}>·</div>
          <div style={{ display: 'flex' }}>Article</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', maxWidth: '1000px' }}>
          <div
            style={{
              display: 'flex',
              fontSize: '72px',
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
            }}
          >
            {article}
          </div>
          <div style={{ display: 'flex', width: '96px', height: '4px', background: '#c6283d' }} />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '24px',
            color: '#8a8894',
          }}
        >
          <div style={{ display: 'flex' }}>KUROHA · kuroha.org</div>
          <div style={{ display: 'flex' }}>Read freely · edit openly</div>
        </div>
      </div>
    ),
    size,
  );
}
