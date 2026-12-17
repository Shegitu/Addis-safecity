import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import am from './locales/am.json';
import om from './locales/om.json';
import ti from './locales/ti.json';

// speech: BCP-47 tags tried for speech recognition / synthesis. Support varies by browser and OS.
export const LANGUAGES = [
  { code: 'en', native: 'English', speech: ['en-US', 'en-GB'] },
  { code: 'am', native: 'አማርኛ', speech: ['am-ET', 'am'] },
  { code: 'om', native: 'Afaan Oromoo', speech: ['om-ET', 'om'] },
  { code: 'ti', native: 'ትግርኛ', speech: ['ti-ET', 'ti'] },
];
const RTL = ['ar', 'he', 'fa', 'ur']; // ready for future right-to-left languages

export const dirOf = (code) => (RTL.includes(code) ? 'rtl' : 'ltr');

function initialLanguage() {
  try {
    const saved = localStorage.getItem('sc_lang');
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
    const nav = (navigator.language || 'en').slice(0, 2);
    if (LANGUAGES.some((l) => l.code === nav)) return nav;
  } catch { /* storage unavailable */ }
  return 'en';
}

const lng = initialLanguage();
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, am: { translation: am }, om: { translation: om }, ti: { translation: ti } },
  lng,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React escapes
});

export function applyLanguage(code) {
  document.documentElement.lang = code;
  document.documentElement.dir = dirOf(code);
}
applyLanguage(lng);

export function setLanguage(code) {
  i18n.changeLanguage(code);
  applyLanguage(code);
  try { localStorage.setItem('sc_lang', code); } catch { /* ignore */ }
}

// Localised name of a DB category
export const categoryName = (c, lang) => {
  if (!c) return '';
  const k = { en: 'nameEn', am: 'nameAm', om: 'nameOm', ti: 'nameTi' }[lang];
  return c[k] || c.nameEn;
};
// FAQ field helper: faqText(f, 'question', 'am')
export const faqText = (f, kind, lang) => f[`${kind}${{ en: 'En', am: 'Am', om: 'Om', ti: 'Ti' }[lang] || 'En'}`] || f[`${kind}En`];

export default i18n;
