import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { rulesFromReasons } from '../data/triage';

// Çağırış növləri kataloqu. Müdir dəyişəndə "reasons" kanalı ilə ekranlar dərhal yenilənir.
// reasons — serverin qaytardığı siyahı, rules — bu siyahıdan qurulan triaj qaydaları.
//   müdir (includeInactive) — hamısı, deaktivlər də;
//   dispetçer — yalnız aktivlər (zəng vərəqəsi);
//   vətəndaş (citizenOnly) — aktiv və "Vətəndaş tətbiqində" işarəli növlər (SOS kartları).
// Növ şərtə uyğun olmayanda (deaktiv edildi, vətəndaş tətbiqindən çıxarıldı) siyahıdan dərhal çıxır.
export function useReasons({ includeInactive = false, citizenOnly = false } = {}) {
  const [reasons, setReasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getReasons()
      .then((list) => {
        setReasons(list);
        setError(null);
      })
      .catch((failure) => setError(failure.message))
      .finally(() => setLoading(false));
  }, []);

  const upsert = useCallback(
    (reason) =>
      setReasons((list) => {
        const visible = (includeInactive || reason.active !== false) && (!citizenOnly || reason.citizen);
        if (!visible) return list.filter((item) => item.id !== reason.id);
        if (list.some((item) => item.id === reason.id)) return list.map((item) => (item.id === reason.id ? reason : item));
        // Yeni növ "Digər"dən əvvələ düşür (server də belə sıralayır).
        const other = list.findIndex((item) => item.id === 'other');
        return other < 0 ? [...list, reason] : [...list.slice(0, other), reason, ...list.slice(other)];
      }),
    [includeInactive, citizenOnly],
  );

  useEffect(() => {
    load();
    return api.subscribe('reasons', ({ reason }) => reason && upsert(reason));
  }, [load, upsert]);

  const rules = useMemo(() => rulesFromReasons(reasons), [reasons]);

  return { reasons, rules, loading, error, reload: load, upsert };
}
