import { useEffect } from 'react';
import { SettingsProvider, useSettings } from '../core/context/SettingsContext';
import { ToastProvider } from '../core/context/ToastContext';
import { AuthProvider } from '../core/context/AuthContext';
import { ProfileProvider } from '../core/context/ProfileContext';
import { FamilyProvider } from '../core/context/FamilyContext';
import { MedicationProvider } from '../core/context/MedicationContext';
import { NotificationProvider } from '../core/context/NotificationContext';
import { SosProvider } from '../core/context/SosContext';
import { NavigationProvider } from '../core/navigation/NavigationContext';
import { t } from '../core/i18n';
import { applyTheme, useResolvedTheme } from './styles/applyTheme';
import ToastView from './components/ToastView';
import OfflineBanner from './components/OfflineBanner';

// Vətəndaş tətbiqi və işçi panelinin ortaq çərçivəsi: provayderlər, tema, keçid linki, oflayn zolaq, toast.
// extraProviders: tətbiqə xas əlavə provayder (məsələn, işçi panelində AdminProvider).
function Frame({ title, children }) {
  const { theme, lang, textSize } = useSettings();
  const shown = useResolvedTheme(theme);

  useEffect(() => {
    applyTheme(shown, lang, textSize);
  }, [shown, lang, textSize]);

  useEffect(() => {
    if (title) document.title = t(title);
  }, [title, lang]);

  return (
    <>
      <a className="skip-link" href="#main">
        {t('Əsas məzmuna keç')}
      </a>
      <OfflineBanner />
      {children}
      <ToastView />
    </>
  );
}

export default function AppFrame({ title, adapter, Extra = ({ children }) => children, children }) {
  return (
    <SettingsProvider>
      <ToastProvider>
        <AuthProvider>
          <ProfileProvider>
            <FamilyProvider>
              <MedicationProvider>
                <NotificationProvider>
                  <SosProvider>
                    <Extra>
                      <NavigationProvider adapter={adapter}>
                        <Frame title={title}>{children}</Frame>
                      </NavigationProvider>
                    </Extra>
                  </SosProvider>
                </NotificationProvider>
              </MedicationProvider>
            </FamilyProvider>
          </ProfileProvider>
        </AuthProvider>
      </ToastProvider>
    </SettingsProvider>
  );
}
