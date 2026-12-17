import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ADDIS_CENTER } from '../constants/colors';

const pin = L.divIcon({
  className: 'sc-pin', iconSize: [30, 30], iconAnchor: [15, 30],
  html: '<div style="width:30px;height:30px;background:#DC2626;border:4px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 5px rgba(0,0,0,.6)"></div>',
});

function ClickCatcher({ onPick }) {
  useMapEvents({ click: (e) => onPick({ latitude: e.latlng.lat, longitude: e.latlng.lng }) });
  return null;
}
function Recenter({ value }) {
  const map = useMap();
  const first = useRef(true);
  useEffect(() => {
    if (!value) return;
    map.setView([value.latitude, value.longitude], first.current ? 16 : Math.max(map.getZoom(), 16));
    first.current = false;
  }, [value?.latitude, value?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Click the map or drag the pin to set the exact position. value: {latitude, longitude} | null */
export default function LocationPicker({ value, onChange, height = '20rem', label }) {
  const handlers = useMemo(() => ({
    dragend(e) { const { lat, lng } = e.target.getLatLng(); onChange({ latitude: lat, longitude: lng }); },
  }), [onChange]);
  return (
    <MapContainer center={ADDIS_CENTER} zoom={12} style={{ height }} className="w-full border border-line" aria-label={label}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      <ClickCatcher onPick={onChange} />
      <Recenter value={value} />
      {value && <Marker position={[value.latitude, value.longitude]} icon={pin} draggable eventHandlers={handlers} />}
    </MapContainer>
  );
}
