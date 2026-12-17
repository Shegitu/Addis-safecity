import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../i18n';
import { usePrefs } from '../context/PrefsContext';

export default function LanguageSelector({ enabled }) {
  const { t } = useTranslation();
  const { language, setLanguage } = usePrefs();
  const list = enabled?.length ? LANGUAGES.filter((l) => enabled.includes(l.code)) : LANGUAGES;
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('common.language')}</span>
      <Languages className="pointer-events-none absolute start-3 h-5 w-5" aria-hidden="true" />
      <select className="field !w-auto cursor-pointer ps-10 pe-3 font-bold" value={language} onChange={(e) => setLanguage(e.target.value)}>
        {list.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.native}</option>)}
      </select>
    </label>
  );
}
