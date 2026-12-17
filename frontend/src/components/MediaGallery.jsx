import { useTranslation } from 'react-i18next';
import { mediaUrl } from '../services/api';

// Media is served by an authenticated endpoint; the httpOnly cookie is sent automatically.
export default function MediaGallery({ media = [] }) {
  const { t } = useTranslation();
  if (!media.length) return <p className="text-muted">{t('incident.noMedia')}</p>;
  const images = media.filter((m) => m.kind === 'IMAGE');
  const videos = media.filter((m) => m.kind === 'VIDEO');
  const audio = media.filter((m) => m.kind === 'AUDIO');
  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((m) => (
            <li key={m.id}>
              <a href={mediaUrl(m.id)} target="_blank" rel="noreferrer">
                <img src={mediaUrl(m.id)} alt={t('report.images')} loading="lazy" className="aspect-video w-full rounded-md border border-line object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {videos.map((m) => <video key={m.id} src={mediaUrl(m.id)} controls preload="metadata" className="w-full max-w-xl rounded-md border border-line" aria-label={t('report.videos')} />)}
      {audio.map((m) => <audio key={m.id} src={mediaUrl(m.id)} controls preload="metadata" className="w-full max-w-xl" aria-label={t('report.voiceNote')} />)}
    </div>
  );
}
