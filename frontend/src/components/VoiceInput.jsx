import { Mic, MicOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDictation } from '../hooks/useSpeech';

/** Dictation button: appends recognised speech to a text value. The user can edit it afterwards. */
export default function DictateButton({ onText }) {
  const { t, i18n } = useTranslation();
  const { supported, listening, error, start, stop } = useDictation(i18n.language, onText);
  const msg = !supported || error === 'unsupported' ? t('voice.unsupported')
    : error === 'language' ? t('voice.langUnsupported')
    : error === 'denied' ? t('report.micDenied')
    : error === 'nospeech' ? t('voice.noSpeech') : null;

  return (
    <div>
      <button type="button" className={`btn ${listening ? 'btn-danger' : 'btn-secondary'}`} onClick={listening ? stop : start} aria-pressed={listening}>
        {listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
        {listening ? t('voice.stop') : t('voice.dictate')}
      </button>
      <p className="help" role="status" aria-live="polite">{listening ? t('voice.listening') : msg || t('voice.reviewHint')}</p>
    </div>
  );
}
