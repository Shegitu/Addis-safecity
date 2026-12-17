import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Inbox, Hourglass, CheckCheck, Timer, Users, Siren, Sparkles } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Cell } from 'recharts';
import { api, get, errorMessage, formatDate } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { useIncidentEvents } from '../../context/NotificationContext';
import { categoryName } from '../../i18n';
import { STATUSES, SUBCITIES } from '../../constants/colors';
import { Spinner, ErrorState, StatCard, Field } from '../../components/ui';
import IncidentMap, { MapLegend } from '../../components/IncidentMap';

export const fmtMinutes = (t, m) => {
  if (m == null) return '–';
  return m < 90 ? t('dash.minutes', { n: Math.round(m) }) : t('dash.hours', { n: (m / 60).toFixed(1) });
};

const axis = { stroke: 'rgb(var(--muted))', tick: { fill: 'rgb(var(--muted))', fontSize: 12 } };
const tip = { contentStyle: { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--border))', color: 'rgb(var(--text))' } };

export default function Analytics({ showMap = false, compact = false }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState({ from: '', to: '', categoryId: '', status: '', neighborhood: '', interval: 'day' });
  const params = useMemo(() => Object.fromEntries(Object.entries(f).filter(([, v]) => v)), [f]);
  const cats = useFetch(() => get('/public/categories'), []);
  const sum = useFetch(() => get('/analytics/summary', params), [params]);
  const br = useFetch(() => get('/analytics/breakdown', params), [params]);
  const map = useFetch(() => (showMap ? get('/incidents/map', { categoryId: params.categoryId, status: params.status }) : Promise.resolve([])), [params.categoryId, params.status, showMap]);
  useIncidentEvents(() => { sum.reload({ silent: true }); br.reload({ silent: true }); });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function exportCsv() {
    try {
      const r = await api.get('/analytics/export', { params, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a'); a.href = url; a.download = 'safecity-incidents.csv'; a.click(); URL.revokeObjectURL(url);
      toast.success(t('admin.exportOk'));
    } catch (e) { toast.error(errorMessage(e)); }
  }

  const s = sum.data;
  const catData = (br.data?.byCategory || []).filter((c) => c.count > 0).map((c) => ({ ...c, name: categoryName(c, i18n.language) }));
  const trend = (br.data?.trend || []).map((x) => ({ date: formatDate(x.bucket, i18n.language, { dateStyle: 'medium' }), count: x.count }));

  return (
    <div className="space-y-6">
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" onSubmit={(e) => e.preventDefault()} aria-label={t('analytics.filters')}>
        <Field label={t('common.from')}>{(a) => <input className="field" type="date" value={f.from} onChange={set('from')} {...a} />}</Field>
        <Field label={t('common.to')}>{(a) => <input className="field" type="date" value={f.to} onChange={set('to')} {...a} />}</Field>
        <Field label={t('common.category')}>{(a) => <select className="field" value={f.categoryId} onChange={set('categoryId')} {...a}><option value="">{t('common.all')}</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{categoryName(c, i18n.language)}</option>)}</select>}</Field>
        <Field label={t('common.status')}>{(a) => <select className="field" value={f.status} onChange={set('status')} {...a}><option value="">{t('common.all')}</option>{STATUSES.map((x) => <option key={x} value={x}>{t(`status.${x}`)}</option>)}</select>}</Field>
        <Field label={t('common.neighborhood')}>{(a) => <select className="field" value={f.neighborhood} onChange={set('neighborhood')} {...a}><option value="">{t('common.all')}</option>{SUBCITIES.map((x) => <option key={x}>{x}</option>)}</select>}</Field>
        <div className="flex items-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setF({ from: '', to: '', categoryId: '', status: '', neighborhood: '', interval: 'day' })}>{t('common.reset')}</button>
          <button type="button" className="btn btn-primary" onClick={exportCsv}><Download className="h-5 w-5" aria-hidden="true" />{t('common.export')}</button>
        </div>
      </form>

      {sum.loading && !s ? <Spinner /> : sum.error ? <ErrorState message={sum.error} onRetry={sum.reload} /> : s && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={Inbox} label={t('dash.total')} value={s.total} />
          <StatCard icon={Sparkles} label={t('dash.new')} value={s.newToday} tone="secondary" />
          <StatCard icon={Hourglass} label={t('dash.awaiting')} value={s.awaitingVerification} tone="warning" />
          <StatCard icon={Users} label={t('dash.activeAssignments')} value={s.activeAssignments} />
          <StatCard icon={Siren} label={t('dash.respondingTeams')} value={s.respondingTeams} tone="emergency" />
          <StatCard icon={CheckCheck} label={t('authority.resolvedPct')} value={s.resolvedPct == null ? '–' : `${s.resolvedPct}%`} tone="success" hint={`${s.resolved} ${t('dash.resolved')}`} />
          <StatCard icon={Timer} label={t('dash.avgVerify')} value={fmtMinutes(t, s.avgVerifyMin)} />
          <StatCard icon={Timer} label={t('dash.avgResponse')} value={fmtMinutes(t, s.avgResponseMin)} hint={`${t('authority.avgResolution')}: ${fmtMinutes(t, s.avgResolutionMin)}`} />
        </div>
      )}

      {br.error ? <ErrorState message={br.error} onRetry={br.reload} /> : br.data && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-4" aria-labelledby="c1">
              <h2 id="c1" className="mb-3 text-lg font-bold">{t('dash.byCategory')}</h2>
              {catData.length === 0 ? <p className="text-muted">{t('dash.noData')}</p> : (
                <>
                  <div style={{ height: Math.max(220, catData.length * 34) }} aria-hidden="true">
                    <ResponsiveContainer><BarChart data={catData} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
                      <XAxis type="number" allowDecimals={false} {...axis} /><YAxis type="category" dataKey="name" width={150} {...axis} />
                      <Tooltip {...tip} /><Bar dataKey="count">{catData.map((c) => <Cell key={c.id} fill={c.color} />)}</Bar>
                    </BarChart></ResponsiveContainer>
                  </div>
                  <table className="sr-only"><caption>{t('dash.byCategory')}</caption><tbody>{catData.map((c) => <tr key={c.id}><th scope="row">{c.name}</th><td>{c.count}</td></tr>)}</tbody></table>
                </>
              )}
            </section>
            <section className="card p-4" aria-labelledby="c2">
              <h2 id="c2" className="mb-3 text-lg font-bold">{t('dash.byNeighborhood')}</h2>
              {br.data.byNeighborhood.length === 0 ? <p className="text-muted">{t('dash.noData')}</p> : (
                <>
                  <div style={{ height: Math.max(220, br.data.byNeighborhood.length * 34) }} aria-hidden="true">
                    <ResponsiveContainer><BarChart data={br.data.byNeighborhood} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
                      <XAxis type="number" allowDecimals={false} {...axis} /><YAxis type="category" dataKey="name" width={120} {...axis} />
                      <Tooltip {...tip} /><Bar dataKey="count" fill="rgb(var(--primary))" />
                    </BarChart></ResponsiveContainer>
                  </div>
                  <table className="sr-only"><caption>{t('dash.byNeighborhood')}</caption><tbody>{br.data.byNeighborhood.map((c) => <tr key={c.name}><th scope="row">{c.name}</th><td>{c.count}</td></tr>)}</tbody></table>
                </>
              )}
            </section>
          </div>

          <section className="card p-4" aria-labelledby="c3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="c3" className="text-lg font-bold">{t('authority.trend')}</h2>
              <label className="flex items-center gap-2"><span className="text-sm font-bold">{t('authority.interval')}</span>
                <select className="field !w-auto" value={f.interval} onChange={set('interval')}>{['day', 'week', 'month'].map((x) => <option key={x} value={x}>{t(`authority.${x}`)}</option>)}</select></label>
            </div>
            {trend.length === 0 ? <p className="text-muted">{t('dash.noData')}</p> : (
              <div style={{ height: 260 }} aria-hidden="true"><ResponsiveContainer><LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" /><XAxis dataKey="date" {...axis} /><YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tip} /><Line type="monotone" dataKey="count" stroke="rgb(var(--primary))" strokeWidth={3} dot />
              </LineChart></ResponsiveContainer></div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-4" aria-labelledby="h1">
              <h2 id="h1" className="mb-3 text-lg font-bold">{t('authority.hotspots')}</h2>
              {br.data.hotspots.length === 0 ? <p className="text-muted">{t('authority.noHotspots')}</p> : (
                <ol className="space-y-2">{br.data.hotspots.map((h, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded border border-line p-2"><span>{t('authority.hotspotItem', { n: h.count, place: h.neighborhood || `${h.lat}, ${h.lng}` })}</span><a className="link text-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${h.lat}&mlon=${h.lng}#map=16/${h.lat}/${h.lng}`}>{t('common.viewOnMap')}</a></li>
                ))}</ol>
              )}
            </section>
            <section className="card overflow-x-auto p-4" aria-labelledby="tp">
              <h2 id="tp" className="mb-3 text-lg font-bold">{t('authority.performance')}</h2>
              <table className="w-full text-start text-sm">
                <thead><tr className="border-b border-line text-start"><th className="p-2 text-start">{t('nav.teams')}</th><th className="p-2 text-start">{t('authority.assigned')}</th><th className="p-2 text-start">{t('dash.resolved')}</th><th className="p-2 text-start">{t('authority.declined')}</th><th className="p-2 text-start">{t('authority.avgAccept')}</th><th className="p-2 text-start">{t('authority.avgResolve')}</th></tr></thead>
                <tbody>{br.data.teamPerformance.map((x) => (
                  <tr key={x.id} className="border-b border-line last:border-0"><th scope="row" className="p-2 text-start font-bold">{x.name}</th><td className="p-2">{x.assigned}</td><td className="p-2">{x.resolved}</td><td className="p-2">{x.declined}</td><td className="p-2">{fmtMinutes(t, x.avgAcceptMin)}</td><td className="p-2">{fmtMinutes(t, x.avgResolveMin)}</td></tr>
                ))}</tbody>
              </table>
            </section>
          </div>
        </>
      )}

      {showMap && (
        <section aria-labelledby="mp"><h2 id="mp" className="mb-3 text-lg font-bold">{t('map.title')}</h2>
          {map.loading ? <Spinner /> : map.error ? <ErrorState message={map.error} onRetry={map.reload} /> : <><IncidentMap incidents={map.data} height={compact ? '22rem' : '30rem'} />{cats.data && <MapLegend categories={cats.data} />}</>}
        </section>
      )}
    </div>
  );
}
