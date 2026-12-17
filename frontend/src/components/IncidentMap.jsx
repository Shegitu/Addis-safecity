import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ADDIS_CENTER, STATUS_COLORS, PRIORITY_COLORS } from '../constants/colors';
import { categoryName } from '../i18n';
import { StatusBadge, PriorityBadge, SampleTag } from './Badges';

// Marker fill = category colour; ring = status colour; bigger/pulsing outline for critical priority.
function pinIcon(inc) {
  const fill = inc.category?.color || '#64748B';
  const ring = STATUS_COLORS[inc.status] || '#64748B';
  const big = inc.priority === 'CRITICAL' ? 34 : 28;
  const shape = inc.status === 'RESOLVED' ? '50%' : inc.status === 'REJECTED' || inc.status === 'CANCELLED' ? '4px' : '50% 50% 50% 0';
  const rot = shape === '50% 50% 50% 0' ? 'rotate(-45deg)' : 'none';
  return L.divIcon({
    className: 'sc-pin',
    iconSize: [big, big],
    iconAnchor: [big / 2, big],
    popupAnchor: [0, -big],
    html: `<div style="width:${big}px;height:${big}px;background:${fill};border:4px solid ${ring};border-radius:${shape};transform:${rot};box-shadow:0 1px 4px rgba(0,0,0,.5);${inc.priority === 'CRITICAL' ? `outline:3px solid ${PRIORITY_COLORS.CRITICAL};outline-offset:1px;` : ''}opacity:${['RESOLVED', 'CANCELLED', 'REJECTED'].includes(inc.status) ? 0.7 : 1}"></div>`,
  });
}

function FitBounds({ points, focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) { map.setView(focus.center, focus.zoom || 16); return; }
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16 });
    else if (points.length === 1) map.setView(points[0], 16);
  }, [points, focus, map]);
  return null;
}

export default function IncidentMap({ incidents = [], height = '28rem', focus, linkBase = '/incidents', fit = true, className = '' }) {
  const { t, i18n } = useTranslation();
  const points = useMemo(() => incidents.map((i) => [i.latitude, i.longitude]), [incidents]);
  const icons = useMemo(() => new Map(incidents.map((i) => [i.id, pinIcon(i)])), [incidents]);

  return (
    <div className={className}>
      <MapContainer center={ADDIS_CENTER} zoom={12} style={{ height }} scrollWheelZoom className="w-full border border-line" aria-label={t('map.title')}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
        {fit && <FitBounds points={points} focus={focus} />}
        {incidents.map((i) => (
          <Marker key={i.id} position={[i.latitude, i.longitude]} icon={icons.get(i.id)} keyboard>
            <Popup>
              <div className="min-w-[12rem] space-y-2 text-sm">
                <p className="font-bold">{i.title}</p>
                <p>{categoryName(i.category, i18n.language)}</p>
                <div className="flex flex-wrap gap-1"><StatusBadge status={i.status} /><PriorityBadge priority={i.priority} /></div>
                {i.neighborhood && <p className="text-muted">{i.neighborhood}</p>}
                {i.approximate && <p className="text-muted">{t('incident.approx')}</p>}
                {i.isDemo && <SampleTag />}
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link className="link" to={`${linkBase}/${i.id}`}>{t('map.openReport')}</Link>
                  <a className="link" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${i.latitude}%2C${i.longitude}`}>{t('common.directions')}</a>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

// Colour + shape key shown under maps
export function MapLegend({ categories = [] }) {
  const { t, i18n } = useTranslation();
  return (
    <details className="card mt-3 p-3 text-sm">
      <summary className="cursor-pointer font-bold">{t('map.legend')}</summary>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-2"><span className="h-4 w-4 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden="true" />{categoryName(c, i18n.language)}</li>
          ))}
        </ul>
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {Object.entries(STATUS_COLORS).map(([s, color]) => (
            <li key={s} className="flex items-center gap-2"><span className="h-4 w-4 shrink-0 rounded-full border-4" style={{ borderColor: color }} aria-hidden="true" />{t(`status.${s}`)}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}
