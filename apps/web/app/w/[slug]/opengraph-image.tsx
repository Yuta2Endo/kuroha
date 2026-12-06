import { ImageResponse } from 'next/og';

export const alt = 'KUROHA wiki';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = decodeURIComponent(slug).replace(/-/g, ' ');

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <div
            style={{
              display: 'flex',
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              border: '3px solid #c6283d',
              borderRightColor: 'transparent',
            }}
          />
          <div style={{ display: 'flex', fontSize: '26px', letterSpacing: '0.28em', color: '#a5a3ac' }}>
            KUROHA
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', maxWidth: '980px' }}>
          <div style={{ display: 'flex', width: '96px', height: '4px', background: '#c6283d' }} />
          <div
            style={{
              display: 'flex',
              fontSize: '82px',
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
            }}
          >
            {name}
          </div>
          <div style={{ display: 'flex', fontSize: '30px', color: '#a5a3ac' }}>
            An independent wiki on kuroha.org
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '24px',
            color: '#8a8894',
          }}
        >
          <div style={{ display: 'flex' }}>kuroha.org/w/{slug}</div>
          <div style={{ display: 'flex' }}>Knowledge without boundaries</div>
        </div>
      </div>
    ),
    size,
  );
}
