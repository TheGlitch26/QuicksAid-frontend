import { useRef } from 'react';
import Icon from '../../components/Icon';
import { Avatar } from '../../components/UI';
import TopActions from '../../components/TopActions';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import { NAV_ITEMS } from '../../../core/navigation/screens';
import { useSettings } from '../../../core/context/SettingsContext';
import { useAuth } from '../../../core/context/AuthContext';
import { useProfile } from '../../../core/context/ProfileContext';
import { useSos } from '../../../core/context/SosContext';
import { t } from '../../../core/i18n';
import './AppShell.css';

function NavItem({ item, label, active, showDot, onSelect, className }) {
  return (
    <button className={`${className} ${active ? 'active' : ''}`} onClick={() => onSelect(item.screen)} aria-current={active ? 'page' : undefined}>
      <Icon name={item.icon} size={20} />
      <span>{label}</span>
      {showDot && <i className="nav-dot" aria-label={t('Aktiv çağırış')} />}
    </button>
  );
}

// Menyudakı sıra: keçid animasiyasının istiqaməti üçün (sağdakı bölməyə → sağdan, soldakına → soldan).
const VISIBLE = NAV_ITEMS.filter((item) => !item.hidden);
const orderOf = (screen) => {
  const item = NAV_ITEMS.find((entry) => entry.screen === screen);
  const index = VISIBLE.findIndex((entry) => entry.screen === (item?.parent ?? screen));
  return index + (item?.hidden ? 0.5 : 0);
};

export default function AppShell({ children }) {
  const { screen, navigate } = useNavigation();
  const { t } = useSettings();
  const { logout } = useAuth();
  const { profile } = useProfile();
  const { activeSos } = useSos();
  const current = NAV_ITEMS.find((item) => item.screen === screen) ?? NAV_ITEMS[0];

  const activeScreen = current.parent ?? current.screen;
  const previous = useRef(screen);
  const direction = useRef('none');
  if (previous.current !== screen) {
    direction.current = orderOf(screen) >= orderOf(previous.current) ? 'forward' : 'back';
    previous.current = screen;
  }
  const renderNav = (className) =>
    NAV_ITEMS.filter((item) => !item.hidden).map((item) => (
      <NavItem
        key={item.screen}
        item={item}
        label={t(item.label)}
        active={activeScreen === item.screen}
        showDot={item.screen === 'home' && !!activeSos}
        onSelect={navigate}
        className={className}
      />
    ));

  return (
    <div className="app-shell">
      <aside className="side-rail">
        <button className="brand" onClick={() => navigate('home')} aria-label={t('Ana səhifə')}>
          <span className="brand-mark">+</span>
          <strong>{t('RTTTYM')}</strong>
        </button>
        <nav className="side-nav" aria-label={t('Əsas naviqasiya')}>
          {renderNav('side-nav-item')}
        </nav>
        <div className="rail-bottom">
          <div className="rail-call">
            <span className="small muted">{t('Birbaşa zəng')}</span>
            <div className="row">
              <a className="tel-chip" href="tel:103">103</a>
              <a className="tel-chip" href="tel:113">113</a>
            </div>
          </div>
          <button className="rail-logout" onClick={logout}>
            <Icon name="logout" size={16} /> {t('Çıxış')}
          </button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="top-bar">
          <button className="mobile-brand" onClick={() => navigate('home')} aria-label={t('Ana səhifə')}>
            <span className="brand-mark">+</span>
            <strong>{t('RTTTYM')}</strong>
          </button>
          <span className="top-title">{t(current.label)}</span>
          <div className="row">
            <TopActions />
            <button className="user-chip" onClick={() => navigate('profile')} aria-label={t('Profil')}>
              <Avatar name={profile.name} size="sm" src={profile.photo || profile.idPhoto} />
              <span>{profile.name.split(' ')[0]}</span>
            </button>
          </div>
        </header>

        <main className={`content ${current.fill ? 'content-fill' : ''}`} id="main">
          {/* key dəyişəndə ekran yenidən qurulur və giriş animasiyası oynayır */}
          <div key={screen} className={`screen screen-${direction.current}`}>
            {children}
          </div>
        </main>

        <nav className="bottom-nav" aria-label={t('Mobil naviqasiya')}>
          {renderNav('bottom-nav-item')}
        </nav>
      </div>
    </div>
  );
}
