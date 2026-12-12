import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../core/context/AuthContext';
import { useSettings } from '../core/context/SettingsContext';
import { useProfile } from '../core/context/ProfileContext';
import { useSos } from '../core/context/SosContext';
import { useNavigation } from '../core/navigation/NavigationContext';
import { LoadError, Splash } from './components/UI';
import AppFrame from './AppFrame';
import { goPortal, portalForRole } from './portal';
import Auth from './features/Auth/Auth';
import ChangePassword from './features/Auth/ChangePassword';
import Onboarding from './features/Onboarding/Onboarding';
import AppShell from './features/AppShell/AppShell';
import Home from './features/Home/Home';
import FirstAid from './features/FirstAid/FirstAid';
import MapView from './features/MapView/MapView';
import Medications from './features/Medications/Medications';
import Profile from './features/Profile/Profile';
import SosModal from './features/SosModal/SosModal';
import Track from './features/Track/Track';

// VƏTƏNDAŞ TƏTBİQİ (ünvan: /). Mobil versiyaya (React Native) yalnız bu hissə keçəcək.

// Ekran adı ↔ URL. Yalnız web qatında var; React Native-də bunu React Navigation edəcək.
const PATH_BY_SCREEN = { home: '/', firstaid: '/ilk-yardim', map: '/map', medications: '/medications', profile: '/profile', track: '/track' };
const SCREEN_BY_PATH = Object.fromEntries(Object.entries(PATH_BY_SCREEN).map(([screen, path]) => [path, screen]));

const urlAdapter = {
  read: () => SCREEN_BY_PATH[window.location.pathname.replace(/\/$/, '') || '/'] || 'home',
  write: (screen) => {
    window.history.pushState({}, '', PATH_BY_SCREEN[screen] || '/');
    window.scrollTo({ top: 0 });
  },
  subscribe: (callback) => {
    window.addEventListener('popstate', callback);
    return () => window.removeEventListener('popstate', callback);
  },
};

const VIEWS = { home: Home, firstaid: FirstAid, map: MapView, medications: Medications, profile: Profile, track: Track };

function PatientApp() {
  const { screen, navigate } = useNavigation();
  const { draft, activeSos, loading } = useSos();
  const View = VIEWS[screen] || Home;
  const knownCall = useRef(undefined);

  // SOS göndərilən kimi izləmə xəritəsi açılır. Səhifə açılanda artıq olan aktiv çağırış üçün keçid edilmir.
  useEffect(() => {
    if (loading) return;
    const id = activeSos?.id ?? null;
    if (knownCall.current !== undefined && id && id !== knownCall.current) navigate('track');
    knownCall.current = id;
  }, [activeSos, loading, navigate]);

  return (
    <>
      <AppShell>
        <View />
      </AppShell>
      {draft && <SosModal />}
    </>
  );
}

// Giriş qapısı: sessiya yoxdursa heç bir daxili ekran render olunmur.
function Gate() {
  // Dil dəyişəndə bütün ekran dərhal yenidən çəkilsin: mətnlər t() ilə götürülür, ona görə Gate dil ayarına "qulaq asır".
  // (Bu olmasa, AppFrame-ə ötürülən ekranlar yenilənmir və tərcümə yalnız başqa bölməyə keçəndə görünür.)
  useSettings();
  const { status, user, mustChangePassword, needsOnboarding } = useAuth();
  const { profile, loadError, reload } = useProfile();
  // Girişsiz «İlk yardım»: təcili vəziyyətdə telefonu götürən hər kəs hesab olmadan baxa bilsin.
  const [guestAid, setGuestAid] = useState(false);
  // İşçi sessiyası ilə ana səhifə açılıbsa, öz panelinə (/dispetcer və ya /admin) keçir.
  const staffPortal = status === 'authed' && user && user.role !== 'user' ? portalForRole(user.role) : null;
  useEffect(() => {
    if (staffPortal) goPortal(staffPortal, { replace: true });
  }, [staffPortal]);

  if (status === 'loading') return <Splash />;
  if (status === 'guest')
    return guestAid ? (
      <div className="guest-first-aid">
        <FirstAid guest onExit={() => setGuestAid(false)} />
      </div>
    ) : (
      <Auth audience="citizen" onFirstAid={() => setGuestAid(true)} onPortal={goPortal} />
    );
  if (staffPortal || user?.role !== 'user') return <Splash />;
  if (mustChangePassword) return <ChangePassword />;
  if (!profile) return loadError ? <LoadError message={loadError} onRetry={reload} /> : <Splash label="Profil yüklənir…" />;
  if (needsOnboarding) return <Onboarding />;
  return <PatientApp />;
}

export default function CitizenApp() {
  return (
    <AppFrame title="RTTTYM — Təcili Tibbi Yardım" adapter={urlAdapter}>
      <Gate />
    </AppFrame>
  );
}
