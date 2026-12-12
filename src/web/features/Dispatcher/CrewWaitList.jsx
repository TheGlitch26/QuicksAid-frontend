import { useEffect, useMemo, useRef } from 'react';
import Icon from '../../components/Icon';
import { LevelBadge, StateDot } from '../../components/CallState';
import { useToast } from '../../../core/context/ToastContext';
import { notify, playAlert } from '../../../core/services/alerts';
import { minutesSince } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import { freeUnitFor } from './shared';

// "Ekipaj gözləyir": uyğun boş ekipaj olmayanda dispetçerin "Boşalanda göndər" ilə ayırdığı çağırışlar.
// Ekipaj boşalanda səs siqnalı, bildiriş və çağırış yaşıl görünür. Göndərmə qərarı dispetçerdədir (avtomatik deyil).
// Ekipaj yola salınanda və ya çağırış bağlananda server onu siyahıdan özü çıxarır.
export function useCrewWait(calls, ambulances, busy, sound = true) {
  const { showToast } = useToast();
  const waiting = useMemo(
    () =>
      calls
        .filter((call) => call.waitingCrew && call.status !== 'closed')
        .sort((a, b) => Number(b.redFlag) - Number(a.redFlag) || new Date(a.waitingCrew.at) - new Date(b.waitingCrew.at))
        .map((call) => ({ call, unit: freeUnitFor(call, ambulances, busy) })),
    [calls, ambulances, busy],
  );
  const readyRef = useRef(null);
  const readyKey = waiting.filter((item) => item.unit).map((item) => item.call.id).join(',');

  useEffect(() => {
    const ready = new Set(readyKey ? readyKey.split(',') : []);
    // İlk yüklənmədə siqnal verilmir, yalnız sonradan boşalan ekipajlar üçün.
    if (readyRef.current) {
      const fresh = waiting.filter((item) => item.unit && !readyRef.current.has(item.call.id));
      if (fresh.length) {
        const [first] = fresh;
        const text = t('Ekipaj boşaldı: {unit} → protokol {protocol}', { unit: first.unit.id, protocol: first.call.protocol });
        if (sound) playAlert('high');
        notify(t('Ekipaj gözləyir'), text, { tag: `wait-${first.call.id}` });
        // Ekipajı boşaldan əməliyyatın öz bildirişi ("Çağırış bağlandı") bunu örtməsin deyə bir az sonra göstərilir.
        setTimeout(() => showToast(text), 900);
      }
    }
    readyRef.current = ready;
  }, [readyKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return waiting;
}

export default function CrewWaitList({ waiting, selectedId, onOpen, now = Date.now() }) {
  if (!waiting.length) return null;
  return (
    <section className="wait-list" aria-label={t('Ekipaj gözləyir')}>
      <h3>
        <Icon name="pin" size={15} /> {t('Ekipaj gözləyir')} <span className="count num">{waiting.length}</span>
      </h3>
      <ul>
        {waiting.map(({ call, unit }) => (
          <li key={call.id}>
            <button type="button" className={`wait-row ${unit ? 'is-ready' : ''} ${selectedId === call.id ? 'selected' : ''}`} onClick={() => onOpen(call.id)}>
              <StateDot call={call} desk />
              <span className="grow">
                <strong>
                  {call.name} <LevelBadge call={call} size="xs" />
                </strong>
                <small>
                  <span className="num">{call.protocol}</span> · {t('{n} dəq gözləyir', { n: minutesSince(call.waitingCrew.at, now) })}
                </small>
              </span>
              {unit ? (
                <span className="wait-ready">
                  <Icon name="check" size={13} /> {t('Boş: {unit}', { unit: unit.id })}
                  {unit.km != null && <small className="num">{t('{km} km', { km: unit.km })}</small>}
                </span>
              ) : (
                <small className="muted">{t('Boş ekipaj yoxdur')}</small>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
