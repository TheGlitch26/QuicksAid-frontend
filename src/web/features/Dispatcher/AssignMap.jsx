import { useState } from 'react';
import Icon from '../../components/Icon';
import GeoMap from '../../components/GeoMap';
import AddressSearch from '../../components/AddressSearch';
import { Button } from '../../components/UI';
import { useSos } from '../../../core/context/SosContext';
import { serviceOf, vehicleColor } from '../../../core/data/reference';
import { etaMinutes } from '../../../core/utils/geo';
import { t } from '../../../core/i18n';
import UnitCard from './UnitCard';
import { placeToLocation, rankAmbulances, unitPin } from './shared';

// "Xəritədə seç": orta sahədə açılır (sol paneldəki zənglər və çağırışlar görünməyə davam edir).
// Hadisə yeri ünvan axtarışı ilə (küçə, ev, metro, rayon) və ya xəritəyə basaraq dəyişir; ekipaj xəritədən və ya siyahıdan seçilir.
// Ekipaj seçilib "Davam et" basılanda hadisə səhifəsinə qayıdılır, dispetçer orada "Təsdiqlə və göndər" ilə təsdiqləyir.
// Uyğun boş ekipaj yoxdursa, çağırış "Ekipaj gözləyir" siyahısına atılır.
export default function AssignMap({ call, busy, initialUnit = null, onClose, onContinue }) {
  const { ambulances, updateCall } = useSos();
  const service = serviceOf(call);
  const ranked = rankAmbulances(ambulances, call, busy);
  const free = ranked.filter((item) => !item.isBusy);
  const taken = ranked.filter((item) => item.isBusy);
  // Filtr: hamısı (default) · yalnız boş · yalnız dolu. Dolu ekipajlar da görünür ki, dispetçer kimin harada olduğunu bilsin.
  const [unitFilter, setUnitFilter] = useState('all');
  const [focusId, setFocusId] = useState(initialUnit ?? call.ambulanceId ?? free[0]?.id ?? null);
  const [picking, setPicking] = useState(false);
  const shownUnits = unitFilter === 'all' ? ranked : ranked.filter((item) => (unitFilter === 'free' ? !item.isBusy : item.isBusy) || item.id === call.ambulanceId || item.id === focusId);
  const UNIT_FILTERS = [
    { key: 'all', label: 'Hamısı', count: ranked.length },
    { key: 'free', label: 'Boş', count: free.length },
    { key: 'busy', label: 'Dolu', count: taken.length },
  ];
  const focus = ranked.find((item) => item.id === focusId) ?? null;
  const canAssign = ['pending', 'accepted', 'on-way'].includes(call.status);

  const moveIncident = async (point) => {
    const saved = await updateCall(call.id, { location: { lat: point.lat, lng: point.lng } }, t('Hadisə yeri dəqiqləşdirildi.'));
    if (saved) setPicking(false);
  };
  const pickPlace = (place) => updateCall(call.id, { location: placeToLocation(place) }, t('Ünvan dəyişdirildi.'));
  const toggleWait = () => updateCall(call.id, { waitCrew: !call.waitingCrew }, t(call.waitingCrew ? 'Gözləmə siyahısından çıxarıldı.' : 'Çağırış «Ekipaj gözləyir» siyahısına əlavə edildi.'));

  return (
    <article className="card assign-panel" aria-label={t('Ekipajı xəritədə seçin')}>
      <header className="assign-panel-head">
        <button type="button" className="btn-link" onClick={onClose}>
          <Icon name="back" size={15} /> {t('Hadisəyə qayıt')}
        </button>
        <h2 className="grow">{t('Ekipajı xəritədə seçin')}</h2>
        <span className="pill">
          {t('Protokol')} <strong className="num">{call.protocol ?? call.id}</strong>
        </span>
      </header>

      <div className="assign-modal">
        <div className={`assign-modal-map ${picking ? 'is-picking' : ''}`}>
          <GeoMap
            label="Hadisə və ekipajlar"
            points={[
              { id: 'incident', lat: call.lat, lng: call.lng, x: call.x, y: call.y, tone: 'call', icon: 'location', label: t('Hadisə yeri') },
              ...shownUnits.map((unit) => unitPin(unit, { selected: unit.id === focusId, onClick: () => setFocusId(unit.id) })),
            ]}
            route={focus ? [focus, call] : null}
            onMapClick={picking ? moveIncident : undefined}
            focus={call.lat != null ? { lat: call.lat, lng: call.lng } : null}
            className={picking ? 'is-pickable' : ''}
          />
          {picking && (
            <div className="pick-hint" role="status">
              <Icon name="target" size={16} /> {t('Hadisə yerini göstərmək üçün xəritəyə basın')}
            </div>
          )}
        </div>

        <aside className="assign-side">
          <section className="card incident-box">
            <strong>
              <Icon name="location" size={15} /> {t('Hadisə yeri')}
            </strong>
            <AddressSearch value={call.location} onPick={pickPlace} label="Hadisə ünvanını axtar" />
            {call.address?.landmark && (
              <small className="muted">
                {t('Oriyentir')}: {call.address.landmark}
              </small>
            )}
            <Button size="sm" variant={picking ? 'accent' : 'secondary'} icon="target" onClick={() => setPicking(!picking)} aria-pressed={picking}>
              {t(picking ? 'Ləğv et' : 'Yeri xəritədə dəyiş')}
            </Button>
          </section>

          {canAssign && free.length === 0 && (
            <section className={`card wait-box ${call.waitingCrew ? 'is-waiting' : ''}`} role="status">
              <strong>
                <Icon name="clock" size={15} /> {t('Uyğun boş ekipaj yoxdur')}
              </strong>
              <small className="muted">
                {t(call.waitingCrew ? 'Çağırış gözləmə siyahısındadır. Ekipaj boşalanda səs siqnalı olacaq.' : 'Çağırışı «Ekipaj gözləyir» siyahısına atın: ekipaj boşalanda xəbər veriləcək.')}
              </small>
              <Button size="sm" variant={call.waitingCrew ? 'ghost' : 'accent'} icon={call.waitingCrew ? 'x' : 'clock'} onClick={toggleWait}>
                {t(call.waitingCrew ? 'Siyahıdan çıxar' : 'Boşalanda göndər')}
              </Button>
            </section>
          )}

          <UnitCard unit={focus} incident={call} onContinue={canAssign ? onContinue : undefined} assigned={focus?.id === call.ambulanceId} desk />

          <section className="card">
            <div className="row between wrap">
              <h4>{t('Yaxınlığa görə: {service}', { service: t(service.label) })}</h4>
              <div className="unit-filter" role="radiogroup" aria-label={t('Ekipaj filtri')}>
                {UNIT_FILTERS.map((item) => (
                  <button key={item.key} type="button" role="radio" aria-checked={unitFilter === item.key} className={`chip unit-filter-${item.key}`} aria-pressed={unitFilter === item.key} onClick={() => setUnitFilter(item.key)}>
                    {item.key !== 'all' && <span className="status-dot" />} {t(item.label)} <strong className="num">{item.count}</strong>
                  </button>
                ))}
              </div>
            </div>
            {shownUnits.length === 0 ? (
              <p className="muted small">{t(!ranked.length ? 'Bu xidmət növü üçün işlək ekipaj yoxdur.' : unitFilter === 'free' ? 'Boş ekipaj yoxdur. Doluları görmək üçün «Dolu» və ya «Hamısı» seçin.' : 'Dolu ekipaj yoxdur.')}</p>
            ) : (
              <ul className="rank-list">
                {shownUnits.map((unit) => (
                  <li key={unit.id}>
                    <button className={`rank-row ${unit.id === focusId ? 'is-on' : ''} ${unit.isBusy ? 'is-busy' : ''}`} onClick={() => setFocusId(unit.id)} aria-pressed={unit.id === focusId}>
                      <span className="rank-no num">{ranked.indexOf(unit) + 1}</span>
                      <span className={`unit-dot shape-${unit.provider} ${unit.isBusy ? 'is-busy' : ''}`} style={{ '--pin': vehicleColor(unit.service) }} />
                      {/* Ad və (doludursa) məşğul olduğu çağırış alt-alta; məsafə və vaxt ayrıca sütunda — uzun ad km-lə toqquşmur. */}
                      <span className="rank-name">
                        <strong className="num">{unit.id}</strong>
                        {unit.isBusy && unit.activeCall?.protocol && <small className="num muted rank-call">{unit.activeCall.protocol}</small>}
                      </span>
                      <span className="rank-dist num">
                        <span>{unit.km != null ? `${unit.km} km` : '—'}</span>
                        {unit.km != null && <small className="muted">{t('{n} dəq', { n: etaMinutes(unit.km) })}</small>}
                      </span>
                      <small className={`rank-state ${unit.isBusy ? 'tone-busy' : 'tone-free'}`}>
                        {unit.id === call.ambulanceId && <Icon name="check" size={13} />}
                        {t(unit.isBusy ? 'Dolu' : 'Boş')}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </article>
  );
}
