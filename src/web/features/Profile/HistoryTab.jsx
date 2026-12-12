import { useState } from 'react';
import Icon from '../../components/Icon';
import { Empty } from '../../components/UI';
import { StatePill } from '../../components/CallState';
import { PROVIDER_LABELS, serviceOf } from '../../../core/data/reference';
import { useSos } from '../../../core/context/SosContext';
import { formatDate, formatTime } from '../../../core/utils/format';
import { stageMinutes } from '../../../core/utils/stats';
import { t } from '../../../core/i18n';

const minutes = (value) => (value == null ? '—' : t('{n} dəq', { n: value }));

export default function HistoryTab() {
  const { history, hospitalById } = useSos();
  const [openId, setOpenId] = useState(null);

  if (history.length === 0) {
    return (
      <div className="card">
        <Empty icon="history" title={t('Keçmiş çağırış yoxdur')} body="Bağlanmış SOS çağırışlarınız burada saxlanılacaq." />
      </div>
    );
  }

  return (
    <ul className="history-list">
      {history.map((call) => {
        const open = openId === call.id;
        return (
          <li key={call.id} className="card history-item">
            <button className="history-toggle" onClick={() => setOpenId(open ? null : call.id)} aria-expanded={open}>
              <span className="history-date num">{formatDate(call.createdAt)}</span>
              <span className="grow">
                <strong>{t(call.symptom)}</strong>
                <small className="muted">
                  {t(PROVIDER_LABELS[call.provider])}: {t(serviceOf(call).label)}
                  {hospitalById(call.hospitalId) ? `, ${hospitalById(call.hospitalId).short}` : ''}
                </small>
              </span>
              <StatePill call={call} />
              <Icon name="chevron" size={16} className={open ? 'turn' : ''} />
            </button>

            {open && (
              <div className="history-detail">
                <dl className="facts">
                  <div>
                    <dt>{t('Yola düşmə')}</dt>
                    <dd className="num">{minutes(stageMinutes(call, 'created', 'on-way'))}</dd>
                  </div>
                  <div>
                    <dt>{t('Yolda')}</dt>
                    <dd className="num">{minutes(stageMinutes(call, 'on-way', 'arrived'))}</dd>
                  </div>
                  <div>
                    <dt>{t('Ümumi')}</dt>
                    <dd className="num">{minutes(stageMinutes(call, 'created', 'closed'))}</dd>
                  </div>
                </dl>
                <ol className="event-list">
                  {call.events.map((item) => (
                    <li key={item.id}>
                      <time className="num">{formatTime(item.at)}</time>
                      <span>{t(item.text, item.params)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
