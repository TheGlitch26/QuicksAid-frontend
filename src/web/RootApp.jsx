import { Suspense, lazy, useEffect, useState } from 'react';
import { portalOf } from './portal';
import { Splash } from './components/UI';
import CitizenApp from './CitizenApp';

// Bir layihə, bir deploy. Ünvana görə tətbiq seçilir:
//   /            → vətəndaş tətbiqi (SOS, izləmə, profil…)
//   /dispetcer   → işçi paneli: dispetçer (Tətbiq · Zəng) və müdir
//   /ekipaj      → ekipaj (həkim) planşeti
//   /admin       → işçi paneli: admin
// İşçi paneli ayrıca yüklənir (lazy): vətəndaş saytı açanda dispetçer və admin kodu yüklənmir.
const StaffApp = lazy(() => import('./StaffApp'));

export default function RootApp() {
  const [portal, setPortal] = useState(() => portalOf());

  useEffect(() => {
    const sync = () => setPortal(portalOf());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  if (portal === 'citizen') return <CitizenApp />;
  return (
    <Suspense fallback={<Splash />}>
      <StaffApp key={portal} portal={portal} />
    </Suspense>
  );
}
