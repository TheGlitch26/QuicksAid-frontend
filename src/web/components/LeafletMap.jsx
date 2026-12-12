import { useEffect, useRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Icon from './Icon';
import { pinClass, pinStyle } from './DemoMap';
import { MAP_CENTER, hasCoords } from '../../core/utils/geo';
import { t } from '../../core/i18n';
import './LeafletMap.css';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

// Nişanlar demo xəritədəki kimi görünsün deyə eyni CSS sinifləri ilə HTML marker kimi çəkilir.
function markerHtml(point) {
  const inner = point.icon ? renderToStaticMarkup(<Icon name={point.icon} size={15} />) : String(point.text ?? '');
  const style = Object.entries(pinStyle(point)).map(([key, value]) => `${key}:${value}`).join(';');
  const dot = point.dotColor ? '<i class="pin-dot" aria-hidden="true"></i>' : '';
  return `<span class="${pinClass(point)}" style="${style}">${inner}${dot}</span>`;
}

const pinSize = (tone) => (tone === 'user' ? 18 : 34);

// Real xəritə (Leaflet + OpenStreetMap). Açar lazım deyil.
// Qeyd: OpenStreetMap-in pulsuz tile serveri yüksək trafik üçün nəzərdə tutulmayıb — production-da tile provayderi seçilməlidir.
// focus: { lat, lng } — dəyişəndə xəritə ora keçir (məs. dispetçer ünvan axtarışından yeni yer seçəndə).
export default function LeafletMap({ points, route = null, label, className = '', onMapClick, focus = null }) {
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const fittedRef = useRef(false);

  useEffect(() => {
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView([MAP_CENTER.lat, MAP_CENTER.lng], 13);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    map.on('click', (event) => clickRef.current?.({ lat: Number(event.latlng.lat.toFixed(5)), lng: Number(event.latlng.lng.toFixed(5)) }));
    // Konteynerin ölçüsü CSS ilə sonradan dəyişə bilər (mobil, tab dəyişmə).
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const located = points.filter(hasCoords);
    located.forEach((point) => {
      const size = pinSize(point.tone);
      const marker = L.marker([point.lat, point.lng], {
        icon: L.divIcon({ html: markerHtml(point), className: 'leaflet-pin', iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        title: point.label ? t(point.label) : '',
        keyboard: Boolean(point.onClick),
        zIndexOffset: point.selected ? 1000 : point.tone === 'call' ? 500 : 0,
      });
      if (point.onClick) marker.on('click', point.onClick);
      marker.addTo(layer);
    });
    const line = (route ?? []).filter(hasCoords).map((point) => [point.lat, point.lng]);
    if (line.length > 1) L.polyline(line, { className: 'map-route-line', weight: 4 }).addTo(layer);
    // İlk dəfə bütün nöqtələr görünsün deyə xəritə onlara uyğunlaşır.
    if (!fittedRef.current && located.length > 1) {
      mapRef.current.fitBounds(L.latLngBounds(located.map((point) => [point.lat, point.lng])), { padding: [40, 40], maxZoom: 15 });
      fittedRef.current = true;
    }
  }, [points, route]);

  const focusKey = focus && hasCoords(focus) ? `${focus.lat},${focus.lng}` : null;
  const lastFocus = useRef(focusKey);
  useEffect(() => {
    if (!focusKey || focusKey === lastFocus.current || !mapRef.current) return;
    lastFocus.current = focusKey;
    mapRef.current.setView([focus.lat, focus.lng], Math.max(mapRef.current.getZoom(), 15));
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={containerRef} className={`leaflet-map ${className}`} role="region" aria-label={t(label)} />;
}
