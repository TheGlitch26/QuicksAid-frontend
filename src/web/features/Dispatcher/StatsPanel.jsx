import { Stat, StatusPill } from '../../components/UI';
import { PROVIDER_LABELS, serviceOf } from '../../../core/data/reference';
import { useSos } from '../../../core/context/SosContext';
import { t } from '../../../core/i18n';

const AMBULANCE_STATE = {
  free: { label: 'Boş', tone: 'green' },
  busy: { label: 'Çağırışda', tone: 'amber' },
  service: { label: 'Texniki baxışda', tone: 'neutral' },
};

// Sadə üfüqi zolaq. Diaqram kitabxanası yoxdur — RN-də eyni məntiq View enləri ilə qurulur.
function Bar({ label, value, max, tone = 'ink' }) {
  return (
    <li className="bar-row">
      <span>{t(label)}</span>
      <span className="bar-track">
        <span className={`bar-fill fill-${tone}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
      </span>
      <strong className="num">{value}</strong>
    </li>
  );
}

export default function StatsPanel({ stats, busy }) {
  const { ambulances } = useSos();
  const maxHour = Math.max(1, ...stats.hourly.map((slot) => slot.count));
  const maxLevel = Math.max(1, ...stats.byLevel.map((item) => item.count));
  const maxProvider = Math.max(1, stats.byProvider.government, stats.byProvider.private);
  const stateOf = (item) => (item.status !== 'available' ? 'service' : busy.has(item.id) ? 'busy' : 'free');

  return (
    <div className="stats">
      <div className="stats-kpis">
        <Stat label="Son 24 saatda çağırış" value={stats.total} tone="blue" icon="pulse" />
        <Stat label="Bağlanmış çağırış" value={stats.closed} tone="green" icon="check" />
        <Stat label="Orta yol müddəti" value={t('{n} dəq', { n: stats.avgArrival })} tone="amber" icon="route" />
        <Stat label="Qırmızı çağırış (24 saat)" value={stats.byLevel[0].count} tone="red" icon="flag" />
      </div>

      <section className="card">
        <h3>{t('Saatlar üzrə çağırışlar')}</h3>
        <p className="muted small">{t('Son 12 saat. Sütunun hündürlüyü həmin saatdakı çağırış sayıdır.')}</p>
        <ol className="hour-chart" aria-label={t('Saatlar üzrə çağırış sayı')}>
          {stats.hourly.map((slot) => (
            <li key={slot.label} title={t('{time}: {n} çağırış', { time: slot.label, n: slot.count })}>
              <span className="num">{slot.count || ''}</span>
              <i style={{ height: `${(slot.count / maxHour) * 100}%` }} />
              <small>{slot.label.slice(0, 2)}</small>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h3>{t('Dərəcə üzrə')}</h3>
        <ul className="bars">
          {stats.byLevel.map((item) => (
            <Bar key={item.level} label={t(item.label)} value={item.count} max={maxLevel} tone={`level-${item.level}`} />
          ))}
        </ul>
      </section>

      <section className="card">
        <h3>{t('Briqada tipi üzrə')}</h3>
        <ul className="bars">
          <Bar label={PROVIDER_LABELS.government} value={stats.byProvider.government} max={maxProvider} tone="blue" />
          <Bar label={PROVIDER_LABELS.private} value={stats.byProvider.private} max={maxProvider} />
        </ul>
      </section>

      <section className="card fleet">
        <div className="row between wrap">
          <h3>{t('Ekipajlar')}</h3>
          <span className="muted">
            {t('Yüklənmə:')}{' '}<strong className="num">{stats.utilization.percent}%</strong> ({stats.utilization.busy}/{stats.utilization.total})
          </span>
        </div>
        <div className="bar-track tall">
          <span className="bar-fill fill-amber" style={{ width: `${stats.utilization.percent}%` }} />
        </div>
        <ul className="fleet-list">
          {ambulances.map((item) => {
            const state = AMBULANCE_STATE[stateOf(item)];
            return (
              <li key={item.id} className="card-quiet">
                <div className="row between">
                  <strong className="num">{item.id}</strong>
                  <StatusPill tone={state.tone}>{t(state.label)}</StatusPill>
                </div>
                <small className="muted">
                  {t(PROVIDER_LABELS[item.provider])}: {t(serviceOf(item).label)}
                  <br />
                  {t(item.crew)}
                </small>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
