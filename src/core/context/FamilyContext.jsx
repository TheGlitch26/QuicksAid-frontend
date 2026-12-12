import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useApiAction } from '../hooks/useApiAction';
import { useAuth } from './AuthContext';

// Ailə üzvləri və təcili əlaqələr. status: 'pending' (dəvət göndərilib) | 'accepted'
// links: başqasının kodu ilə göndərdiyim müraciətlər — status: 'requested' | 'accepted' (mən onun təcili əlaqəsiyəm)
export const FamilyContext = createContext(null);

export function FamilyProvider({ children }) {
  const { user } = useAuth();
  const run = useApiAction();
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [members, setMembers] = useState([]);
  const [links, setLinks] = useState([]);

  useEffect(() => {
    if (user?.role !== 'user') {
      setMembers([]);
      setLinks([]);
      return undefined;
    }
    let active = true;
    setLoadError(null);
    Promise.all([api.getFamily(), api.getFamilyLinks()])
      .then(([list, linkList]) => {
        if (!active) return;
        setMembers(list);
        setLinks(linkList);
      })
      .catch((error) => active && setLoadError(error?.message || 'Məlumat yüklənmədi.'));
    // Qarşı tərəf müraciəti təsdiqləyəndə (real vaxtda) siyahı yenilənir.
    const unsubscribe = api.subscribe('family', ({ link }) => {
      if (active && link) setLinks((list) => list.map((item) => (item.id === link.id ? link : item)));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, reloadKey]);

  const replaceMember = (member) => setMembers((list) => list.map((item) => (item.id === member.id ? member : item)));

  const invite = useCallback(
    (data) =>
      run(async () => {
        const member = await api.inviteFamily(data);
        setMembers((list) => [...list, member]);
        return member;
      }, 'Dəvət göndərildi.'),
    [run],
  );

  // Demo: real sistemdə dəvəti ailə üzvü öz cihazında kodla qəbul edir.
  const acceptInvite = useCallback((id) => run(async () => replaceMember(await api.acceptFamilyInvite(id)), 'Dəvət qəbul edildi (demo).'), [run]);
  const updateMember = useCallback((id, patch) => run(async () => replaceMember(await api.updateFamilyMember(id, patch))), [run]);
  const removeMember = useCallback(
    (id) =>
      run(async () => {
        await api.removeFamilyMember(id);
        setMembers((list) => list.filter((item) => item.id !== id));
      }, 'Ailə üzvü silindi.'),
    [run],
  );

  // Başqasının dəvət kodu ilə müraciət göndərmək.
  const joinFamily = useCallback(
    (code) =>
      run(async () => {
        const link = await api.joinFamily({ code });
        setLinks((list) => [...list, link]);
        return link;
      }, 'Müraciət göndərildi. Təsdiqləndikdən sonra Sizə bildiriş gələcək.'),
    [run],
  );
  const leaveFamily = useCallback(
    (id) =>
      run(async () => {
        await api.leaveFamily(id);
        setLinks((list) => list.filter((item) => item.id !== id));
      }, 'Əlaqə silindi.'),
    [run],
  );

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const base = useMemo(
    () => ({ members, accepted: members.filter((item) => item.status === 'accepted'), links, invite, acceptInvite, updateMember, removeMember, joinFamily, leaveFamily }),
    [members, links, invite, acceptInvite, updateMember, removeMember, joinFamily, leaveFamily],
  );
  const value = useMemo(() => ({ ...base, loadError, reload }), [base, loadError, reload]);
  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

export const useFamily = () => useContext(FamilyContext);
