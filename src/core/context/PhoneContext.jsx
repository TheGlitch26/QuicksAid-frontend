import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useApiAction } from '../hooks/useApiAction';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { t } from '../i18n';

// Zəng paneli (103 telefoniyası). Zəng dispetçeri gələn zəngləri qəbul edir; tətbiq dispetçeri SOS göndərənə geri zəng edir;
// müdir zəng yazılarına baxır. Zəng vəziyyəti: ringing → active ⇄ held → ended (cavabsız: missed). Geri zəng: dialing → active.
export const PhoneContext = createContext(null);
const DAY_MS = 24 * 60 * 60 * 1000;

export function PhoneProvider({ children }) {
  const { user } = useAuth();
  const run = useApiAction();
  const { showToast } = useToast();
  const [calls, setCalls] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const merge = useCallback((item) => {
    setCalls((list) => (list.some((entry) => entry.id === item.id) ? list.map((entry) => (entry.id === item.id ? item : entry)) : [item, ...list]));
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    api
      .getPhoneCalls()
      .then((list) => active && setCalls(list))
      .catch(() => {})
      .finally(() => active && setLoaded(true));
    const unsubscribe = api.subscribe('phone', ({ phoneCall }) => {
      if (!phoneCall) return;
      // Dispetçer başqasının zəngini görmür (çalan zənglər hamıya görünür, cavab verən götürür).
      if (user.role === 'dispatcher' && phoneCall.dispatcherId && phoneCall.dispatcherId !== user.id) {
        setCalls((list) => list.filter((entry) => entry.id !== phoneCall.id));
        return;
      }
      merge(phoneCall);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, merge]);

  const act = useCallback(
    async (fn, message) => {
      const item = await run(fn, message);
      if (item) merge(item);
      return item;
    },
    [run, merge],
  );

  const answer = useCallback((id) => act(() => api.answerPhone(id)), [act]);
  const hold = useCallback((id, held) => act(() => api.holdPhone(id, held)), [act]);
  const end = useCallback((id) => act(() => api.endPhone(id)), [act]);
  const dial = useCallback((number, callId = null) => act(() => api.dialPhone({ number, callId })), [act]);
  // Rədd et → zəng başqa hazır dispetçerə keçir.
  const reject = useCallback(
    async (id) => {
      const result = await run(() => api.rejectPhone(id));
      if (result) {
        setCalls((list) => list.filter((entry) => entry.id !== id));
        showToast(t('Zəng {name} adlı dispetçerə ötürüldü.', { name: result.forwardedTo }));
      }
      return result;
    },
    [run, showToast],
  );
  const setOutcome = useCallback((id, outcome, callId = null) => act(() => api.setPhoneOutcome(id, { outcome, callId }), t('Zəngin nəticəsi qeyd edildi.')), [act]);

  const value = useMemo(() => {
    const mine = calls.filter((item) => item.dispatcherId === user?.id);
    const recent = calls.filter((item) => Date.now() - new Date(item.at).getTime() < DAY_MS);
    const own = user?.role === 'dispatcher' ? recent.filter((item) => item.dispatcherId === user.id || item.state === 'missed') : recent;
    const answered = own.filter((item) => item.state === 'ended');
    return {
      loaded,
      calls,
      ringing: calls.filter((item) => item.state === 'ringing').sort((a, b) => new Date(a.at) - new Date(b.at)),
      current: mine.find((item) => ['active', 'dialing'].includes(item.state)) ?? null,
      held: mine.filter((item) => item.state === 'held'),
      history: own.filter((item) => ['ended', 'missed'].includes(item.state)).sort((a, b) => new Date(b.at) - new Date(a.at)),
      // Cavab verilib, amma nə çağırış yaranıb, nə də nəticə seçilib — dispetçer nəticəni qeyd etməlidir.
      unresolved: mine.filter((item) => item.state === 'ended' && item.direction === 'in' && !item.callId && !item.outcome),
      stats: {
        total: own.filter((item) => item.state !== 'ringing').length,
        answered: answered.length,
        missed: own.filter((item) => item.state === 'missed').length,
        talkSeconds: answered.reduce((sum, item) => sum + (item.seconds ?? 0), 0),
      },
      answer,
      hold,
      end,
      dial,
      reject,
      setOutcome,
    };
  }, [calls, loaded, user, answer, hold, end, dial, reject, setOutcome]);

  return <PhoneContext.Provider value={value}>{children}</PhoneContext.Provider>;
}

export const usePhone = () => useContext(PhoneContext);
