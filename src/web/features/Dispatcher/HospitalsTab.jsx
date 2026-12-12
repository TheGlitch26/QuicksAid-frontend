import { useState } from 'react';
import Icon from '../../components/Icon';
import { Empty, StatusPill, Tabs } from '../../components/UI';
import { useSos } from '../../../core/context/SosContext';
import { EMERGENCY_STATUS, PROVIDER_LABELS, emergencyOf } from '../../../core/data/reference';
import { formatKm } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

const FILTERS = [
  { key: 'all', label: 'Hamısı' },
  { key: 'government', label: 'Dövlət' },
  { key: 'private', label: 'Özəl' },
];
const ORDER = Object.keys(EMERGENCY_STATUS); // open → limited → closed
export const bedTone = (beds) => (beds == null ? '' : beds === 0 ? 'is-none' : beds < 5 ? 'is-low' : 'is-ok');

// Hansı xəstəxana təcili xəstə qəbul edir və təcili şöbədə neçə boş yer var (xəstəxana / admin yeniləyir).
export default function HospitalsTab() {
  const { hospitals } = useSos();
  const [filter, setFilter] = useState('all');
  const list = hospitals
    .filter((item) => item.active !== false && (filter === 'all' || item.type === filter))
    .sort((a, b) => ORDER.indexOf(a.emergency ?? 'open') - ORDER.indexOf(b.emergency ?? 'open') || a.distance - b.distance);

  return (
    <div className="page-stack">
      <section className="card stack-sm">
        <div className="section-heading">
          <div>
            <h2>{t('Xəstəxanalar')}</h2>
            <p>{t('Təcili qəbul imkanları. Əvvəl qəbul edənlər, sonra məsafəyə görə.')}</p>
          </div>
        </div>
        <Tabs items={FILTERS} value={filter} onChange={setFilter} label="Xəstəxana növü" />
      </section>

      {list.length === 0 ? (
        <Empty icon="cross" title={t('Xəstəxana tapılmadı.')} />
      ) : (
        <div className="hospital-grid">
          {list.map((item) => {
            const state = emergencyOf(item);
            return (
              <article key={item.id} className={`card hospital-card emergency-${item.emergency ?? 'open'}`}>
                <div className="row between wrap">
                  <strong>{item.short}</strong>
                  <StatusPill tone={state.tone}>{t('Təcili qəbul: {status}', { status: t(state.label) })}</StatusPill>
                </div>
                <small className="muted">
                  {t(PROVIDER_LABELS[item.type])} · {item.address}
                </small>
                <div className="row between">
                  <small className="hospital-distance">
                    <Icon name="route" size={14} /> {formatKm(item.distance)}
                  </small>
                  <span className={`beds ${bedTone(item.freeBeds)}`}>
                    <strong className="num">{item.freeBeds ?? '—'}</strong> {t('boş yer')}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
