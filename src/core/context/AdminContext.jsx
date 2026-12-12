import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useApiAction } from '../hooks/useApiAction';
import { useAuth } from './AuthContext';

// Admin paneli: işçilər (dispetçer, müdir), komandalar, xəstəxanalar, ekipajlar, audit və ayarlar. Yalnız admin rolu üçün yüklənir.
export const AdminContext = createContext(null);

const replaceById = (list, item) => list.map((entry) => (entry.id === item.id ? item : entry));

export function AdminProvider({ children }) {
  const { isAdmin } = useAuth();
  const run = useApiAction();
  const [data, setData] = useState({ staff: [], hospitals: [], ambulances: [], audit: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([api.getStaff(), api.getHospitals(), api.getAmbulances(), api.getAudit()])
      .then(([staff, hospitals, ambulances, audit]) => active && setData({ staff, hospitals, ambulances, audit }))
      .catch((error) => active && setLoadError(error?.message || 'Məlumat yüklənmədi.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [isAdmin, reloadKey]);

  // Hər əməliyyatdan sonra audit jurnalı yenilənir (server oraya yeni qeyd yazır).
  const refreshAudit = useCallback(() => api.getAudit().then((audit) => setData((current) => ({ ...current, audit }))).catch(() => {}), []);

  const mutate = useCallback(
    async (action, apply, okMessage) => {
      const result = await run(action, okMessage);
      if (!result) return null;
      setData((current) => apply(current, result));
      refreshAudit();
      return result;
    },
    [run, refreshAudit],
  );

  const actions = useMemo(
    () => ({
      // Dəvət və şifrə sıfırlama { member, tempPassword } qaytarır — müvəqqəti şifrə yalnız bir dəfə göstərilir.
      inviteStaff: (form) => mutate(() => api.inviteStaff(form), (current, { member }) => ({ ...current, staff: [...current.staff, member] }), 'Dəvət yaradıldı.'),
      updateStaff: (id, patch) => mutate(() => api.updateStaff(id, patch), (current, member) => ({ ...current, staff: replaceById(current.staff, member) }), 'Məlumat yeniləndi.'),
      setStaffStatus: (id, status) =>
        mutate(() => api.setStaffStatus(id, status), (current, member) => ({ ...current, staff: replaceById(current.staff, member) }), status === 'blocked' ? 'Hesab bloklandı.' : 'Hesab aktivləşdirildi.'),
      resetStaffPassword: (id) => mutate(() => api.resetStaffPassword(id), (current, { member }) => ({ ...current, staff: replaceById(current.staff, member) }), 'Şifrə sıfırlandı.'),
      updateHospital: (id, patch) => mutate(() => api.updateHospital(id, patch), (current, hospital) => ({ ...current, hospitals: replaceById(current.hospitals, hospital) })),
      updateAmbulance: (id, patch) => mutate(() => api.updateAmbulance(id, patch), (current, unit) => ({ ...current, ambulances: replaceById(current.ambulances, unit) }), 'Ekipaj yeniləndi.'),
      addAmbulance: (form) => mutate(() => api.addAmbulance(form), (current, unit) => ({ ...current, ambulances: [...current.ambulances, unit] }), 'Ekipaj əlavə edildi.'),
    }),
    [mutate],
  );

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const value = useMemo(() => {
    // Müdirlər (komanda rəhbərləri): dispetçer hansı müdirə bağlıdırsa, o müdir onu öz panelində görür.
    const managers = data.staff.filter((item) => item.role === 'manager');
    const managerName = (id) => managers.find((item) => item.id === id)?.name ?? '';
    return { ...data, ...actions, loading, loadError, reload, managers, managerName };
  }, [data, actions, loading, loadError, reload]);

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export const useAdmin = () => useContext(AdminContext);
