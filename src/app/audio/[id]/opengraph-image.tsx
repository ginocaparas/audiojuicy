import { ImageResponse } from 'next/og';
import { getAudioById } from '@/app/actions';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

function formatDuration(seconds?: number) {
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

const WAVEFORM_BARS = [36, 72, 118, 86, 156, 210, 142, 240, 185, 130, 195, 95, 148, 82, 48];

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const audio = await getAudioById(id);

  const title = audio?.title || 'AudioJuicy Whisper';
  const duration = formatDuration(audio?.durationSeconds);
  const uploader = audio?.username ? `@${audio.username}` : 'Anonymous';
  const rawDescription = audio?.description || 'Listen on AudioJuicy';
  const description =
    rawDescription.length > 130 ? `${rawDescription.slice(0, 127)}...` : rawDescription;
  const tags = (audio?.tags || []).slice(0, 5);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'stretch',
          padding: '56px 64px',
          background: 'linear-gradient(135deg, #16161a 0%, #1f1b24 55%, #171717 100%)',
          color: '#fafafa',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Left column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '72%',
            paddingRight: '32px',
          }}
        >
          {/* Brand header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #6d28d9 0%, #ee2b8c 100%)',
                fontSize: '22px',
                fontWeight: 700,
                color: '#ffffff',
              }}
            >
              AJ
            </div>
            <span style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.02em' }}>
              AudioJuicy
            </span>
          </div>

          {/* Main details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '14px' }}>
              <span
                style={{
                  fontSize: '54px',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: '#ffffff',
                }}
              >
                {title}
              </span>
              {duration && (
                <span style={{ fontSize: '34px', fontWeight: 500, color: '#a1a1aa' }}>
                  ({duration})
                </span>
              )}
            </div>

            <span style={{ fontSize: '28px', fontWeight: 600, color: '#ee2b8c' }}>
              {uploader}
            </span>

            <span
              style={{
                fontSize: '26px',
                fontStyle: 'italic',
                color: '#d4d4d8',
                lineHeight: 1.35,
              }}
            >
              {description}
            </span>
          </div>

          {/* Tags */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {tags.map((tag) => (
              <div
                key={tag}
                style={{
                  display: 'flex',
                  padding: '8px 18px',
                  borderRadius: '9999px',
                  backgroundColor: '#27272a',
                  border: '1px solid #3f3f46',
                  color: '#e4e4e7',
                  fontSize: '20px',
                }}
              >
                {tag}
              </div>
            ))}
          </div>
        </div>

        {/* Right column waveform */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            width: '28%',
          }}
        >
          {WAVEFORM_BARS.map((height, idx) => (
            <div
              key={idx}
              style={{
                width: '12px',
                height: `${height}px`,
                borderRadius: '9999px',
                background:
                  idx % 2 === 0
                    ? 'linear-gradient(180deg, #6d28d9 0%, #ee2b8c 100%)'
                    : 'linear-gradient(180deg, #ee2b8c 0%, #6d28d9 100%)',
              }}
            />
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
