import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// adapter: { read(): screen, write(screen), subscribe(cb): unsubscribe }
// Web-də adapter URL ilə işləyir; React Native-də adapter yoxdur, sadəcə state kifayətdir.
export const NavigationContext = createContext(null);

export function NavigationProvider({ adapter, children }) {
  const [screen, setScreen] = useState(() => (adapter ? adapter.read() : 'home'));

  useEffect(() => {
    if (!adapter?.subscribe) return undefined;
    return adapter.subscribe(() => setScreen(adapter.read()));
  }, [adapter]);

  // params: ekrana əlavə məlumat (məs. { tab: 'family' } — Profil həmin bölmə ilə açılır). URL-ə yazılmır.
  const [params, setParams] = useState(null);
  const navigate = useCallback(
    (next, nextParams = null) => {
      adapter?.write?.(next);
      setParams(nextParams);
      setScreen(next);
    },
    [adapter],
  );

  const value = useMemo(() => ({ screen, params, navigate }), [screen, params, navigate]);
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export const useNavigation = () => useContext(NavigationContext);
