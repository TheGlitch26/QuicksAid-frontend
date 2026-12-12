import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useApiAction } from '../hooks/useApiAction';
import { useAuth } from './AuthContext';

// Tibbi profil. profile === null → hələ yüklənir (və ya istifadəçi dispetçerdir).
export const ProfileContext = createContext(null);

export function ProfileProvider({ children }) {
  const { user } = useAuth();
  const run = useApiAction();
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    if (user?.role !== 'user') {
      setProfile(null);
      return undefined;
    }
    let active = true;
    setLoadError(null);
    api
      .getProfile()
      .then((data) => active && setProfile(data))
      .catch((error) => active && setLoadError(error?.message || 'Məlumat yüklənmədi.'));
    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  const updateProfile = useCallback(
    (patch, okMessage) =>
      run(async () => {
        const next = await api.updateProfile(patch);
        setProfile(next);
        return next;
      }, okMessage),
    [run],
  );

  const addRecord = useCallback(
    (record) =>
      run(async () => {
        const next = await api.addRecord(record);
        setProfile(next);
        return next;
      }, 'Qeyd əlavə edildi.'),
    [run],
  );

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const base = useMemo(() => ({ profile, updateProfile, addRecord }), [profile, updateProfile, addRecord]);
  const value = useMemo(() => ({ ...base, loadError, reload }), [base, loadError, reload]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
