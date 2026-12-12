import Icon from './Icon';
import { t } from '../../core/i18n';
import './DemoMap.css';

// Demo xəritə səthi. Real xəritə (Google Maps / Mapbox, RN-də react-native-maps) qoşulanda yalnız bu fayl dəyişəcək:
// MapPin-in x/y faizləri lat/lng ilə əvəz olunacaq, istifadə edən ekranlar eyni qalacaq.
// onMapClick({ x, y }): boş yerə basanda (məs. hadisə yerini dəqiqləşdirmək üçün). Nişana basmaq bunu çağırmır.
export function DemoMap({ children, className = '', label = 'Demo xəritə', route = [], onMapClick }) {
  const click = (event) => {
    if (!onMapClick || event.target.closest('.map-pin')) return;
    const box = event.currentTarget.getBoundingClientRect();
    onMapClick({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  };
  return (
    <div className={`demo-map ${className} ${onMapClick ? 'is-pickable' : ''}`} role="group" aria-label={label} onClick={onMapClick ? click : undefined}>
      <div className="map-road road-a" />
      <div className="map-road road-b" />
      <div className="map-road road-c" />
      <div className="map-water" />
      {route.length > 1 && (
        <svg className="map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={route.map((point) => `${point.x},${point.y}`).join(' ')} />
        </svg>
      )}
      <span className="map-label" style={{ left: '6%', top: '7%' }}>{t('Nəsimi')}</span>
      <span className="map-label" style={{ left: '62%', top: '10%' }}>{t('Nərimanov')}</span>
      <span className="map-label" style={{ left: '8%', top: '90%' }}>{t('Yasamal')}</span>
      <span className="map-label" style={{ left: '66%', top: '92%' }}>{t('Xətai')}</span>
      {children}
      <span className="map-badge">{t('Demo xəritə')}</span>
    </div>
  );
}

// tone: user | government | private | call | ambulance | busy | unit
// Ekipaj (tone: 'unit'): color — nəqliyyat növünün rəngi, shape — government (dördbucaq) | private (dairə),
// busy — çağırışdadır (nişan solğun görünür), dotColor — küncdəki nöqtə (yaşıl: boş, statusun rəngi: çağırışda).
export const pinStyle = ({ color, dotColor }) => ({ ...(color ? { '--pin': color } : {}), ...(dotColor ? { '--dot': dotColor } : {}) });
export const pinClass = ({ tone, selected, ring, shape, busy, dotColor }) =>
  ['map-pin', `pin-${tone}`, selected && 'selected', ring && `ring-${ring}`, shape && `shape-${shape}`, busy && 'is-busy', dotColor && 'has-dot'].filter(Boolean).join(' ');

export function MapPin({ x, y, tone = 'government', icon, text, label, selected = false, ring = null, onClick, color, dotColor, busy = false, shape }) {
  if (x == null || y == null) return null;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={pinClass({ tone, selected, ring, shape, busy, dotColor })}
      style={{ left: `${x}%`, top: `${y}%`, ...pinStyle({ color, dotColor }) }}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {icon ? <Icon name={icon} size={15} /> : text}
      {dotColor && <i className="pin-dot" aria-hidden="true" />}
    </Tag>
  );
}
