import { useEffect } from 'react';
import { useAuth } from '../core/context/AuthContext';
import { useSettings } from '../core/context/SettingsContext';
import { t } from '../core/i18n';
import { AdminProvider } from '../core/context/AdminContext';
import { Splash } from './components/UI';
import AppFrame from './AppFrame';
import { goPortal, portalForRole } from './portal';
import Auth from './features/Auth/Auth';
import ChangePassword from './features/Auth/ChangePassword';
import Dispatcher from './features/Dispatcher/Dispatcher';
import Admin from './features/Admin/Admin';
import Manager from './features/Manager/Manager';
import Crew from './features/Crew/Crew';

// İŞÇİ PANELİ. portal: 'dispatcher' (/dispetcer — Tətbiq · Zəng · Müdir) | 'crew' (/ekipaj — həkim planşeti) | 'admin' (/admin).
// Yalnız kompüterdə (veb) işləyir, mobil tətbiqə keçmir. Dispetçer başlığı Dispatcher ekranı özü idarə edir (yeni çağırış sayı ilə).
function Gate({ portal }) {
  const { status, user, isDispatcher, isManager, isAdmin, mustChangePassword } = useAuth();
  // Dil dəyişəndə bütün panel dərhal yenidən çəkilsin (bax: CitizenApp Gate).
  const { lang } = useSettings();
  // Sessiya başqa girişə aiddirsə (məs. admin /dispetcer-i açıb, vətəndaş /admin-i), öz ünvanına keçir.
  const home = status === 'authed' && user ? portalForRole(user.role) : null;
  const elsewhere = home && home !== portal;

  useEffect(() => {
    if (elsewhere) goPortal(home, { replace: true });
  }, [elsewhere, home]);

  useEffect(() => {
    if ((isDispatcher || isManager) && !mustChangePassword) return;
    document.title = t(portal === 'admin' ? 'RTTTYM — Admin paneli' : portal === 'crew' ? 'RTTTYM — Ekipaj' : 'RTTTYM — Dispetçer paneli');
  }, [isDispatcher, isManager, portal, mustChangePassword, lang]);

  if (status === 'loading' || elsewhere) return <Splash />;
  if (status === 'guest') return <Auth audience={portal} onPortal={goPortal} />;
  if (mustChangePassword) return <ChangePassword />;
  if (isAdmin) return <Admin />;
  if (user?.role === 'crew') return <Crew />;
  if (isManager) return <Manager />;
  return <Dispatcher />;
}

export default function StaffApp({ portal = 'dispatcher' }) {
  return (
    <AppFrame Extra={AdminProvider}>
      <Gate portal={portal} />
    </AppFrame>
  );
}
