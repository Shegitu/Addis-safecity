import { Volume2, Square, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTTS } from '../hooks/useSpeech';

/** Reads text aloud in the given language. If the device has no voice for it, says so instead of using a wrong voice. */
export default function SpeakButton({ text, lang, className = '' }) {
  const { t, i18n } = useTranslation();
  const { supported, speaking, unavailable, speak, stop } = useTTS();
  const l = lang || i18n.language;
  if (!supported) return null;
  const Icon = unavailable ? VolumeX : speaking ? Square : Volume2;
  return (
    <span className={`inline-flex flex-col items-start ${className}`}>
      <button type="button" className="btn btn-secondary !min-h-0 gap-1.5 px-3 py-1.5 text-sm"
        onClick={() => (speaking ? stop() : speak(text, l))} aria-pressed={speaking}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {speaking ? t('common.stopListening') : t('common.listen')}
      </button>
      {unavailable && <span className="err !font-normal" role="status">{t('common.noVoice')}</span>}
    </span>
  );
}
