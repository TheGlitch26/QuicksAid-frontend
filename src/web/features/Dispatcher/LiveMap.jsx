import { useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Empty, StatusPill, Toggle } from '../../components/UI';
import GeoMap from '../../components/GeoMap';
import { t } from '../../../core/i18n';
import { SERVICES, serviceOf, vehicleColor } from '../../../core/data/reference';
import { useSos } from '../../../core/context/SosContext';
import { distanceKm, etaMinutes } from '../../../core/utils/geo';
import { rankAmbulances, unitPin } from './shared';
import UnitCard from './UnitCard';
import { LevelBadge, StatePill } from '../../components/CallState';

// Nəqliyyat növləri (filtr çipləri). Eyni id həm dövlət, həm özəl ola bilər (ambulans).
const UNIT_TYPES = SERVICES.filter((item, index, list) => list.findIndex((other) => other.id === item.id) === index);
// Ekipaj statusu filtrləri: hər düymə öz rəngində (xəritədəki küncdəki nöqtə ilə eyni).
const STATUS_FILTERS = [
  { key: 'free', label: 'Boş', color: 'var(--st-green)' },
  { key: 'busy', label: 'Çağırışda (dolu)', color: 'var(--st-orange)' },
];

// Bütün aktiv çağırışlar və ekipajlar bir xəritədə.
// Rəng = nəqliyyat növü, forma = dövlət (dördbucaq) / özəl (dairə). Boş ekipaj parlaq, dolu ekipaj solğun.
// Nəqliyyata basanda ekipaj kartı açılır.
export default function LiveMap({ calls, busy, selectedId, onSelect, onOpen }) {
  const { ambulances, hospitals, hospitalById, updateCall } = useSos();
  const [showHospitals, setShowHospitals] = useState(false);
  const [types, setTypes] = useState(() => new Set(UNIT_TYPES.map((item) => item.id)));
  const [statuses, setStatuses] = useState(() => new Set(['free', 'busy']));
  const [unitId, setUnitId] = useState(null);

  const toggle = (setter) => (key) =>
    setter((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleType = toggle(setTypes);
  const toggleStatus = toggle(setStatuses);

  const open = calls.filter((call) => call.status !== 'closed');
  const selected = open.find((call) => call.id === selectedId) ?? null;
  // Xəstəxanada duran ekipaj xəritədə gizlədilir: xəstəxanalar artıq görünür.
  const atHospital = (item) => hospitals.some((hospital) => {
    const km = distanceKm(hospital, item);
    return km != null && km < 0.2;
  });
  const nearest = selected ? rankAmbulances(ambulances, selected, busy).find((item) => !item.isBusy) : null;

  return (
    <div className="live-map">
      <GeoMap
        label="Çağırışlar və ekipajlar xəritəsi"
        points={[
          ...(showHospitals ? hospitals.map((item) => ({ ...item, tone: item.type, icon: 'cross', label: item.name })) : []),
          ...ambulances
            .filter((item) => item.status === 'available' && !atHospital(item))
            .filter((item) => types.has(item.service) && statuses.has(busy.has(item.id) ? 'busy' : 'free'))
            .map((item) => unitPin(item, { selected: unitId ? unitId === item.id : nearest?.id === item.id, onClick: () => setUnitId(item.id) })),
          ...open.map((call) => ({
            id: call.id,
            lat: call.lat,
            lng: call.lng,
            x: call.x,
            y: call.y,
            tone: 'call',
            text: call.redFlag ? '!' : '',
            label: `${call.name}: ${t(call.symptom)}`,
            selected: call.id === selectedId,
            onClick: () => onSelect(call.id),
          })),
        ]}
      />

      <aside className="stack">
        <div className="card stack-sm">
          <div className="map-filters">
            <span className="label">{t('Nəqliyyat')}</span>
            <div className="chip-set">
              {UNIT_TYPES.map((item) => (
                <button key={item.id} type="button" className="chip color-chip" style={{ '--c': vehicleColor(item.id) }} aria-pressed={types.has(item.id)} onClick={() => toggleType(item.id)}>
                  <Icon name={item.icon} size={15} /> {t(item.label)}
                </button>
              ))}
            </div>
            <span className="label">{t('Ekipaj statusu')}</span>
            <div className="chip-set">
              {STATUS_FILTERS.map((item) => (
                <button key={item.key} type="button" className="chip color-chip ring-chip" style={{ '--c': item.color }} aria-pressed={statuses.has(item.key)} onClick={() => toggleStatus(item.key)}>
                  <span className="status-dot" /> {t(item.label)} <strong className="num">{ambulances.filter((unit) => unit.status === 'available' && (item.key === 'busy') === busy.has(unit.id)).length}</strong>
                </button>
              ))}
            </div>
          </div>
          <ul className="map-legend">
            <li>
              <i className="dot call" /> {t('Çağırış («!» — qırmızı)')}
            </li>
            <li>
              <i className="dot shape-government" /> {t('Dördbucaq: dövlət ekipajı')}
            </li>
            <li>
              <i className="dot shape-private" /> {t('Dairə: özəl ekipaj')}
            </li>
            <li>
              <i className="dot legend-unit" /> {t('Parlaq, yaşıl nöqtə: boş')}
            </li>
            <li>
              <i className="dot legend-unit busy" /> {t('Solğun, rəngli nöqtə: çağırışda (statusun rəngi)')}
            </li>
          </ul>
          <label className="row between">
            <span>{t('Xəstəxanaları göstər')}</span>
            <Toggle on={showHospitals} onChange={setShowHospitals} label="Xəstəxanaları göstər" />
          </label>
        </div>

        {unitId && (
          <div className="unit-card-wrap">
            <button className="icon-btn unit-card-close" onClick={() => setUnitId(null)} aria-label={t('Bağla')}>
              <Icon name="x" size={15} />
            </button>
            <UnitCard unit={ambulances.find((item) => item.id === unitId)} incident={selected} onOpenCall={onOpen} />
          </div>
        )}

        <div className="card stack-sm">
          {selected ? (
            <>
              <div className="row between wrap">
                <h3>{t(selected.symptom)}</h3>
                <StatePill call={selected} />
              </div>
              <p className="muted">
                {selected.name}, {selected.age} {' '}{t('yaş.')}{' '}{selected.location}
              </p>
              <p>
                {t('Xidmət:')}{' '}<strong>{t(serviceOf(selected).label)}</strong>
                <br />
                {hospitalById(selected.hospitalId) && (
                  <>
                    {t('Xəstəxana:')}{' '}<strong>{hospitalById(selected.hospitalId)?.short}</strong>
                    <br />
                  </>
                )}
                {t('Ekipaj:')}{' '}<strong>{selected.ambulanceId ?? t('təyin olunmayıb')}</strong>
              </p>
              {nearest && (
                <div className="card-quiet stack-sm">
                  <p>
                    {t('Ən yaxın boş ekipaj:')} <strong>{nearest.id}</strong>
                    {nearest.km != null && `, ${t('{km} km, təxminən {n} dəq', { km: nearest.km, n: etaMinutes(nearest.km) })}`}
                  </p>
                  {selected.ambulanceId !== nearest.id && selected.status === 'accepted' && (
                    <Button size="sm" variant="accent" icon="target" onClick={() => updateCall(selected.id, { ambulanceId: nearest.id }, t('Ekipaj təyin edildi: {unit}', { unit: nearest.id }))}>
                      {t('Ən yaxın boşu təyin et')}
                    </Button>
                  )}
                </div>
              )}
              <Button variant="accent" block onClick={() => onOpen(selected.id)}>
                {t('Hadisəni aç')}</Button>
            </>
          ) : open.length === 0 ? (
            <Empty icon="shield" title={t('Aktiv çağırış yoxdur')} />
          ) : (
            <>
              <h3>{t('Aktiv çağırışlar')}</h3>
              <ul>
                {open.map((call) => (
                  <li key={call.id} className="list-row">
                    <LevelBadge call={call} />
                    <button className="record-link grow" onClick={() => onSelect(call.id)}>
                      <strong>{call.name}</strong>
                      <small>{t(call.symptom)}</small>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted small">{t('Detal üçün xəritədə və ya siyahıda çağırışı seçin.')}</p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
