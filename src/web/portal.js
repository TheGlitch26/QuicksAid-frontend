// Bir sayt, dörd giriş: vətəndaş (/), dispetçer (/dispetcer — Tətbiq · Zəng · Müdir), ekipaj planşeti (/ekipaj) və admin (/admin).
// Hər giriş öz ünvanındadır ki, dispetçer kompüterlərində /dispetcer birbaşa açılsın. Admin ana səhifədə görünmür.
// Rolları backend yoxlayır: başqa ünvana keçmək icazə vermir, yalnız uyğun giriş formasını açır.
export const PORTAL_PATHS = { citizen: '/', dispatcher: '/dispetcer', crew: '/ekipaj', admin: '/admin' };

export function portalOf(pathname = window.location.pathname) {
  const path = pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  if (path === '/dispetcer' || path.startsWith('/dispetcer/')) return 'dispatcher';
  if (path === '/ekipaj' || path.startsWith('/ekipaj/')) return 'crew';
  return 'citizen';
}

// Hesabın rolu → onun ünvanı (müdir də dispetçer girişindən daxil olur).
export const portalForRole = (role) => (role === 'admin' ? 'admin' : role === 'crew' ? 'crew' : role === 'dispatcher' || role === 'manager' ? 'dispatcher' : 'citizen');

// Səhifəni yeniləmədən başqa girişə keçid. RootApp "popstate"-ə qulaq asır.
export function goPortal(portal, { replace = false } = {}) {
  const path = PORTAL_PATHS[portal] ?? '/';
  if (portalOf() === portal && window.location.pathname === path) return;
  window.history[replace ? 'replaceState' : 'pushState']({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
