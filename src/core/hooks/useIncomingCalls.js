import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notify, playAlert } from '../services/alerts';
import { t } from '../i18n';

// Tətbiq dispetçeri üçün yeni çağırış izləmə: ilk yüklənmədən sonra gələn "Gözləmədə" statuslu çağırışlar "yeni" sayılır,
// dispetçer onu açana qədər işarəli qalır. Gələndə səs (ayar açıqdırsa) və arxa plandadırsa sistem bildirişi verilir.
export function useIncomingCalls(calls, { ready, sound }) {
  const knownRef = useRef(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [unseen, setUnseen] = useState([]);

  useEffect(() => {
    if (!ready) return;
    if (!knownRef.current) {
      knownRef.current = new Set(calls.map((call) => call.id));
      return;
    }
    const fresh = calls.filter((call) => !knownRef.current.has(call.id));
    if (!fresh.length) return;
    fresh.forEach((call) => knownRef.current.add(call.id));
    const incoming = fresh.filter((call) => call.status === 'pending');
    if (!incoming.length) return;

    setUnseen((list) => [...list, ...incoming.map((call) => call.id)]);
    const top = incoming.find((call) => call.redFlag) ?? incoming[0];
    if (soundRef.current) playAlert(top.redFlag ? 'high' : 'normal');
    notify(t(top.redFlag ? 'Yeni çağırış: qırmızı' : 'Yeni çağırış'), `${t(top.symptom)} · ${top.location}`, { tag: top.id });
  }, [calls, ready]);

  const markSeen = useCallback((id) => setUnseen((list) => list.filter((item) => item !== id)), []);
  const unseenSet = useMemo(() => new Set(unseen), [unseen]);

  return { unseen: unseenSet, unseenCount: unseen.length, markSeen };
}
