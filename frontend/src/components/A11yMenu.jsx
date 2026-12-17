import { Accessibility, Moon, Sun, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePrefs } from '../context/PrefsContext';

export function ThemeToggle() {
  const { t } = useTranslation();
  const { dark, setTheme } = usePrefs();
  return (
    <button type="button" className="btn btn-secondary !px-3" onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={`${t('common.theme')}: ${dark ? t('common.light') : t('common.dark')}`} aria-pressed={dark}>
      {dark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}

export function A11yMenu() {
  const { t } = useTranslation();
  const p = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'mousedown' && !ref.current?.contains(e.target))) setOpen(false); };
    document.addEventListener('keydown', close); document.addEventListener('mousedown', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('mousedown', close); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn btn-secondary !px-3" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label={t('common.accessibility')}>
        <Accessibility className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <div role="dialog" aria-label={t('common.accessibility')} className="card absolute end-0 top-full z-[1200] mt-2 w-72 space-y-4 p-4 shadow-xl">
          <fieldset>
            <legend className="label">{t('common.theme')}</legend>
            <div className="grid grid-cols-3 gap-1">
              {['light', 'dark', 'system'].map((v) => (
                <button key={v} type="button" onClick={() => p.setTheme(v)} aria-pressed={p.theme === v}
                  className={`btn !px-2 text-sm ${p.theme === v ? 'btn-primary' : 'btn-secondary'}`}>{t(`common.${v}`)}</button>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 font-bold">
            {t('common.highContrast')}
            <input type="checkbox" className="h-6 w-6 accent-[rgb(var(--primary))]" checked={p.highContrast} onChange={(e) => p.setHighContrast(e.target.checked)} />
          </label>
          <div>
            <p className="label">{t('common.textSize')}: {p.fontScale}%</p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary flex-1" onClick={() => p.setFontScale(p.fontScale - 10)} aria-label={`${t('common.textSize')} −`}><Minus className="h-5 w-5" /></button>
              <button type="button" className="btn btn-secondary flex-1" onClick={() => p.setFontScale(100)} aria-label={t('common.reset')}><RotateCcw className="h-5 w-5" /></button>
              <button type="button" className="btn btn-secondary flex-1" onClick={() => p.setFontScale(p.fontScale + 10)} aria-label={`${t('common.textSize')} +`}><Plus className="h-5 w-5" /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
