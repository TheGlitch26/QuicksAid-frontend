import { getConfig } from '../../core/config';
import { toLatLng, toXY } from '../../core/utils/geo';
import { DemoMap, MapPin } from './DemoMap';
import LeafletMap from './LeafletMap';

// Xəritə: ekranlar yalnız bu komponenti istifadə edir. Provayder config.mapProvider ilə seçilir:
// 'leaflet' → real xəritə (OpenStreetMap, lat/lng), 'demo' → sxematik xəritə (internetsiz, x/y).
// points: [{ id, lat, lng, x, y, tone, icon, text, label, selected, ring, onClick }]
//   tone: user | government | private | call | ambulance | busy | unit;  ekipaj: color, shape, busy, dotColor (bax: DemoMap)
// route: [nöqtə, nöqtə, ...] → ekipajdan istifadəçiyə xətt (izləmə ekranı)
// onMapClick({ lat, lng, x, y }): xəritənin boş yerinə basanda (hadisə yerini dəqiqləşdirmək üçün).
// focus: { lat, lng } — real xəritə bu nöqtəyə keçir (sxematik xəritədə hər şey onsuz da görünür).
export default function GeoMap({ points, route = null, label, className = '', onMapClick, focus = null }) {
  if (getConfig().mapProvider === 'leaflet') return <LeafletMap points={points} route={route} label={label} className={className} onMapClick={onMapClick} focus={focus} />;

  const line = route?.map(toXY).filter(Boolean) ?? [];
  return (
    <DemoMap label={label} className={className} route={line} onMapClick={onMapClick ? (point) => onMapClick({ ...point, ...toLatLng(point) }) : undefined}>
      {points.map((point) => {
        const position = toXY(point);
        return position && <MapPin key={point.id} {...point} {...position} />;
      })}
    </DemoMap>
  );
}
