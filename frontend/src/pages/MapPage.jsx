import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { get } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { categoryName } from '../i18n';
import { STATUSES } from '../constants/colors';
import { PageHeader, Spinner, ErrorState } from '../components/ui';
import IncidentMap, { MapLegend } from '../components/IncidentMap';
import { useIncidentEvents } from '../context/NotificationContext';

export default function MapPage() {
  const { t, i18n } = useTranslation();
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [place, setPlace] = useState('');
  const [focus, setFocus] = useState(null);
  const [placeMsg, setPlaceMsg] = useState('');
  const cats = useFetch(() => get('/public/categories'), []);
  const { data, loading, error, reload } = useFetch(() => get('/incidents/map', { categoryId: categoryId || undefined, status: status || undefined }), [categoryId, status]);
  useIncidentEvents(() => reload({ silent: true }));

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((i) => !s || `${i.title} ${i.neighborhood || ''} ${i.referenceCode}`.toLowerCase().includes(s));
  }, [data, q]);

  // Place search uses OpenStreetMap Nominatim (public service; keep usage light, see README)
  async function findPlace(e) {
    e.preventDefault();
    if (!place.trim()) return;
    setPlaceMsg('');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=et&viewbox=38.55,9.15,38.95,8.78&q=${encodeURIComponent(`${place}, Addis Ababa`)}&accept-language=${i18n.language === 'om' ? 'en' : i18n.language}`;
      const r = await (await fetch(url)).json();
      if (r[0]) setFocus({ center: [parseFloat(r[0].lat), parseFloat(r[0].lon)], zoom: 16, k: Date.now() }); else setPlaceMsg(t('map.noPlace'));
    } catch { setPlaceMsg(t('errors.network')); }
  }

  return (
    <div>
      <PageHeader title={t('map.title')} />
      <div className="card mb-4 grid gap-3 p-4 md:grid-cols-4">
        <form onSubmit={findPlace} className="md:col-span-2">
          <label className="label" htmlFor="pl">{t('map.searchPlace')}</label>
          <div className="flex gap-2"><input id="pl" className="field" value={place} onChange={(e) => setPlace(e.target.value)} /><button className="btn btn-primary" aria-label={t('common.search')}><Search className="h-5 w-5" /></button></div>
          {placeMsg && <p className="err" role="alert">{placeMsg}</p>}
        </form>
        <div><label className="label" htmlFor="mc">{t('common.category')}</label>
          <select id="mc" className="field" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">{t('common.all')}</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{categoryName(c, i18n.language)}</option>)}</select></div>
        <div><label className="label" htmlFor="ms">{t('common.status')}</label>
          <select id="ms" className="field" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</select></div>
        <div className="md:col-span-4"><label className="label" htmlFor="mq">{t('common.search')}</label><input id="mq" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchPlaceholder')} /></div>
      </div>
      {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <>
          <p className="mb-2 text-sm text-muted" role="status">{t('map.count', { count: shown.length })}{shown.some((i) => i.isDemo) && ` · ${t('map.hasSample')}`}</p>
          <IncidentMap incidents={shown} height="32rem" focus={focus} fit={!focus} />
          {cats.data && <MapLegend categories={cats.data} />}
        </>
      )}
    </div>
  );
}
