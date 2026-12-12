import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Button, LoadError, StatusPill, Tabs } from '../../components/UI';
import GeoMap from '../../components/GeoMap';
import { t } from '../../../core/i18n';
import { formatEta, formatKm } from '../../../core/utils/format';
import { PROVIDER_LABELS, USER_POSITION, emergencyOf, serviceOf } from '../../../core/data/reference';
import { callStatusLabel } from '../../../core/data/callStatus';
import { useSos } from '../../../core/context/SosContext';
import { useToast } from '../../../core/context/ToastContext';
import { api } from '../../../core/services/api';
import './MapView.css';

// Aptek indi açıqdırmı: hours = null → 24 saat; gecəyə keçən saatlar da nəzərə alınır (məs. 10:00–02:00).
function pharmacyOpen(pharmacy, now = new Date()) {
  if (!pharmacy.hours) return true;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const toMin = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const open = toMin(pharmacy.hours.open);
  const close = toMin(pharmacy.hours.close);
  return open <= close ? minutes >= open && minutes < close : minutes >= open || minutes < close;
}

export default function MapView() {
  const { activeSos, hospitals, hospitalById, ambulanceById, loadError, reload } = useSos();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(activeSos?.hospitalId ?? null);
  const [pharmacies, setPharmacies] = useState([]);

  // Apteklər yalnız bu ekranda lazımdır, ona görə burada yüklənir (SOS kontekstinə qatılmır).
  useEffect(() => {
    let active = true;
    api.getPharmacies().then((list) => active && setPharmacies(list)).catch(() => active && setPharmacies([]));
    return () => {
      active = false;
    };
  }, []);

  const tabs = useMemo(
    () => [
      { key: 'all', label: 'Hamısı', count: hospitals.length + pharmacies.length },
      { key: 'government', label: PROVIDER_LABELS.government, count: hospitals.filter((item) => item.type === 'government').length },
      { key: 'private', label: PROVIDER_LABELS.private, count: hospitals.filter((item) => item.type === 'private').length },
      { key: 'pharmacy', label: 'Apteklər', count: pharmacies.length },
    ],
    [hospitals, pharmacies],
  );

  // Hamısı: xəstəxanalar + apteklər; "Apteklər": yalnız apteklər.
  const hospitalList = filter === 'pharmacy' ? [] : filter === 'all' ? hospitals : hospitals.filter((item) => item.type === filter);
  const pharmacyList = filter === 'all' || filter === 'pharmacy' ? pharmacies : [];
  const list = [...hospitalList.map((item) => ({ ...item, kind: 'hospital' })), ...pharmacyList.map((item) => ({ ...item, kind: 'pharmacy', type: 'pharmacy', short: item.name }))].sort(
    (a, b) => a.distance - b.distance,
  );
  const selected = list.find((item) => item.id === selectedId) ?? (hospitalById(selectedId) ? { ...hospitalById(selectedId), kind: 'hospital' } : null) ?? list[0] ?? null;
  const ambulance = activeSos ? ambulanceById(activeSos.ambulanceId) : null;

  if (loadError) return <LoadError inline message={loadError} onRetry={reload} />;

  return (
    <div className="page-stack map-page">
      <header className="page-head">
        <div>
          <h1>{t('Yaxınlıqdakı xəstəxana və apteklər')}</h1>
          <p>{t('Xəstəxanaların təcili qəbul imkanını, aptekların iş saatını və məsafəni görün. Aktiv çağırışınız varsa, ekipaj da xəritədə görünür.')}</p>
        </div>
        <Tabs items={tabs} value={filter} onChange={setFilter} label="Nə göstərilsin" />
      </header>

      {activeSos && (
        <div className="live-banner">
          <Icon name={serviceOf(activeSos).icon} size={20} />
          <div className="grow">
            <strong>
              {t(serviceOf(activeSos).label)} {activeSos.ambulanceId}: {callStatusLabel(activeSos)}
            </strong>
            {hospitalById(activeSos.hospitalId) && <small>{t('Təyinat:')}{' '}{hospitalById(activeSos.hospitalId).short}</small>}
          </div>
          {['pending', 'accepted', 'on-way'].includes(activeSos.status) && <span className="num eta">{formatEta(activeSos.eta)}</span>}
        </div>
      )}

      <section className="map-layout">
        <GeoMap
          label="Xəstəxana və apteklər xəritəsi"
          points={[
            { id: 'me', ...USER_POSITION, tone: 'user', label: t('Siz buradasınız') },
            ...list.map((place) => ({
              id: place.id,
              lat: place.lat,
              lng: place.lng,
              x: place.x,
              y: place.y,
              tone: place.type,
              icon: place.kind === 'pharmacy' ? 'pills' : 'cross',
              label: place.kind === 'pharmacy' ? `${t('Aptek')}: ${place.name}` : place.name,
              selected: place.id === selected?.id,
              onClick: () => setSelectedId(place.id),
            })),
            ...(ambulance ? [{ ...ambulance, tone: 'ambulance', icon: serviceOf(ambulance).icon, label: `${t(serviceOf(ambulance).label)} ${ambulance.id}` }] : []),
          ]}
        />

        <aside className="facility-panel">
          {selected?.kind === 'pharmacy' && (
            <div className="card facility-detail">
              <StatusPill tone={pharmacyOpen(selected) ? 'green' : 'red'}>{t(pharmacyOpen(selected) ? 'İndi açıqdır' : 'İndi bağlıdır')}</StatusPill>
              <h3>{selected.name}</h3>
              <p className="muted">{selected.address}</p>
              <dl className="facts">
                <div>
                  <dt>{t('Məsafə')}</dt>
                  <dd className="num">{formatKm(selected.distance)}</dd>
                </div>
                <div>
                  <dt>{t('Yol')}</dt>
                  <dd className="num">{formatEta(selected.eta)}</dd>
                </div>
                <div>
                  <dt>{t('İş saatı')}</dt>
                  <dd className="num">{selected.hours ? `${selected.hours.open}–${selected.hours.close}` : t('24 saat')}</dd>
                </div>
              </dl>
              <Button variant="accent" icon="route" block onClick={() => showToast(t('{name} üçün marşrut naviqasiya tətbiqində açılacaq (backend mərhələsi).', { name: selected.name }))}>
                {t('Marşrutu göstər')}
              </Button>
            </div>
          )}
          {selected?.kind === 'hospital' && (
            <div className="card facility-detail">
              <StatusPill tone={selected.type === 'government' ? 'blue' : 'neutral'}>{t(PROVIDER_LABELS[selected.type])}</StatusPill>
              <h3>{selected.name}</h3>
              <p className="muted">{selected.address}</p>
              <dl className="facts">
                <div>
                  <dt>{t('Məsafə')}</dt>
                  <dd className="num">{formatKm(selected.distance)}</dd>
                </div>
                <div>
                  <dt>{t('Yol')}</dt>
                  <dd className="num">{formatEta(selected.eta)}</dd>
                </div>
                <div>
                  <dt>{t('Təcili qəbul')}</dt>
                  <dd>{t(emergencyOf(selected).label)}</dd>
                </div>
              </dl>
              <Button variant="accent" icon="route" block onClick={() => showToast(t('{name} üçün marşrut naviqasiya tətbiqində açılacaq (backend mərhələsi).', { name: selected.short }))}>
                {t('Marşrutu göstər')}</Button>
            </div>
          )}
          <ul className="facility-list">
            {list.map((place) => (
              <li key={place.id}>
                <button className={`facility-row ${place.id === selected?.id ? 'selected' : ''}`} onClick={() => setSelectedId(place.id)}>
                  <span className={`facility-dot ${place.type}`} />
                  <span className="grow">
                    <strong>{place.short}</strong>
                    <small>
                      {place.kind === 'pharmacy' ? `${t('Aptek')} · ${place.hours ? `${place.hours.open}–${place.hours.close}` : t('24 saat')}` : place.address}
                    </small>
                  </span>
                  <span className="num">{formatKm(place.distance)}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </div>
  );
}
