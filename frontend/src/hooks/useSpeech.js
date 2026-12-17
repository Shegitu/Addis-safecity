import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '../i18n';

const speechTags = (lang) => LANGUAGES.find((l) => l.code === lang)?.speech || ['en-US'];

/* ------------------------- Text-to-speech ------------------------- */
function loadVoices() {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve([]);
    const v = speechSynthesis.getVoices();
    if (v.length) return resolve(v);
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1200);
  });
}

/** Finds an installed voice for the language. Never falls back to a different language (it would mispronounce). */
export async function findVoice(lang) {
  const voices = await loadVoices();
  const tags = speechTags(lang).map((t) => t.toLowerCase());
  return voices.find((v) => tags.includes(v.lang.toLowerCase().replace('_', '-')))
    || voices.find((v) => tags.some((t) => v.lang.toLowerCase().startsWith(t.slice(0, 2) + '-') || v.lang.toLowerCase() === t.slice(0, 2)))
    || null;
}

export function useTTS() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const stop = useCallback(() => { if (supported) speechSynthesis.cancel(); setSpeaking(false); }, [supported]);
  useEffect(() => stop, [stop]);

  const speak = useCallback(async (text, lang) => {
    if (!supported || !text) { setUnavailable(true); return false; }
    speechSynthesis.cancel();
    const voice = await findVoice(lang);
    if (!voice) { setUnavailable(true); return false; }
    setUnavailable(false);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    speechSynthesis.speak(u);
    return true;
  }, [supported]);

  return { supported, speaking, unavailable, speak, stop };
}

/* ------------------------- Speech-to-text ------------------------- */
const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;

/**
 * Browser speech recognition. Support for Amharic / Afaan Oromo / Tigrinya is limited and varies by
 * browser, so errors are surfaced ('unsupported' | 'language' | 'denied' | 'nospeech') and the UI offers
 * typing or a recorded voice note as the fallback.
 */
export function useDictation(lang, onText) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const rec = useRef(null);
  const cb = useRef(onText);
  cb.current = onText;

  const supported = Boolean(Recognition);

  const stop = useCallback(() => { rec.current?.stop(); }, []);

  const start = useCallback(() => {
    if (!Recognition) { setError('unsupported'); return; }
    setError(null);
    const r = new Recognition();
    r.lang = speechTags(lang)[0];
    r.interimResults = false;
    r.continuous = true;
    let heard = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) { heard = true; cb.current(e.results[i][0].transcript.trim()); }
      }
    };
    r.onerror = (e) => {
      if (e.error === 'language-not-supported') setError('language');
      else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError('denied');
      else if (e.error === 'no-speech') setError('nospeech');
      else if (e.error !== 'aborted') setError('unsupported');
    };
    r.onend = () => { setListening(false); if (!heard) setError((x) => x || 'nospeech'); };
    try { r.start(); rec.current = r; setListening(true); } catch { setError('unsupported'); }
  }, [lang]);

  useEffect(() => () => rec.current?.abort(), []);
  return { supported, listening, error, start, stop };
}
