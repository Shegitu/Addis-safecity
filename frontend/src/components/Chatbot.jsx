import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send, Trash2, Mic, MicOff, AlertTriangle, Bot } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { post, errorMessage } from '../services/api';
import { useDictation } from '../hooks/useSpeech';
import SpeakButton from './SpeakButton';

const KEY = 'sc_chat';
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } };

export default function Chatbot() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(load);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const dict = useDictation(i18n.language, (txt) => setInput((v) => `${v} ${txt}`.trim()));

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-30))); } catch { /* ignore */ } }, [messages]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy, open]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  async function send(text) {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput('');
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setBusy(true);
    try {
      const r = await post('/chat', {
        messages: next.slice(-10).map(({ role, content: c }) => ({ role, content: c })),
        language: i18n.language, sessionId,
      });
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, emergency: r.emergency ? { notice: r.emergencyNotice, contacts: r.contacts } : null }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: `${t('chat.error')} (${errorMessage(e)})`, error: true }]);
    } finally { setBusy(false); }
  }

  const suggestions = [t('chat.q1'), t('chat.q2'), t('chat.q3')];

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={t('chat.open')}
          className="btn btn-primary fixed bottom-4 end-4 z-[1100] !h-14 !w-14 !rounded-full !p-0 shadow-xl">
          <MessageCircle className="h-7 w-7" aria-hidden="true" />
        </button>
      )}
      {open && (
        <section role="dialog" aria-label={t('chat.title')} className="card fixed inset-x-2 bottom-2 z-[1100] flex h-[min(36rem,calc(100vh-1rem))] flex-col shadow-2xl sm:inset-x-auto sm:end-4 sm:bottom-4 sm:w-[24rem]">
          <header className="flex items-center gap-2 border-b border-line p-3">
            <Bot className="h-6 w-6 text-primary" aria-hidden="true" />
            <h2 className="flex-1 font-bold">{t('chat.title')}</h2>
            <button className="btn btn-ghost !min-h-0 p-2" onClick={() => { setMessages([]); sessionStorage.removeItem(KEY); }} aria-label={t('chat.clear')} title={t('chat.clear')}><Trash2 className="h-5 w-5" /></button>
            <button className="btn btn-ghost !min-h-0 p-2" onClick={() => setOpen(false)} aria-label={t('common.close')}><X className="h-5 w-5" /></button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
            <div className="rounded-lg bg-primary/10 p-3 text-sm">{t('chat.welcome')}</div>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => <button key={s} className="btn btn-secondary !min-h-0 px-3 py-1.5 text-sm" onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <span className="sr-only">{m.role === 'user' ? t('chat.you') : t('chat.assistant')}</span>
                {m.emergency && (
                  <div className="w-full rounded-lg border-2 border-emergency bg-emergency/10 p-3 text-sm" role="alert">
                    <p className="flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4" aria-hidden="true" />{t('chat.emergencyTitle')}</p>
                    <p className="mt-1">{m.emergency.notice}</p>
                    {m.emergency.contacts?.length > 0 && (
                      <ul className="mt-1">{m.emergency.contacts.map((c) => <li key={c.name}>{c.name}: <a className="link" href={`tel:${c.number.replace(/\s/g, '')}`}>{c.number}</a></li>)}</ul>
                    )}
                  </div>
                )}
                <div className={`max-w-[88%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.role === 'user' ? 'bg-primary text-onprimary' : m.error ? 'border border-emergency' : 'border border-line bg-bg'}`}>{m.content}</div>
                {m.role === 'assistant' && !m.error && <SpeakButton text={m.content} />}
              </div>
            ))}
            {busy && <p className="text-sm text-muted" role="status">{t('chat.typing')}</p>}
            <div ref={endRef} />
          </div>

          <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="chat-input">{t('chat.placeholder')}</label>
              <input id="chat-input" ref={inputRef} className="field" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} placeholder={t('chat.placeholder')} />
              {dict.supported && (
                <button type="button" className={`btn ${dict.listening ? 'btn-danger' : 'btn-secondary'} !px-3`} onClick={dict.listening ? dict.stop : dict.start} aria-pressed={dict.listening} aria-label={t('voice.dictate')}>
                  {dict.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
              )}
              <button type="submit" className="btn btn-primary !px-3" disabled={busy || !input.trim()} aria-label={t('chat.send')}><Send className="h-5 w-5" /></button>
            </div>
            {dict.error === 'language' && <p className="err">{t('voice.langUnsupported')}</p>}
            <p className="help">{t('chat.disclaimer')}</p>
          </form>
        </section>
      )}
    </>
  );
}
