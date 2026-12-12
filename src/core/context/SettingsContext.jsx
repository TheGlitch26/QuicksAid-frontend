import { createContext, useCallback, useContext, useMemo } from 'react';
import { useStoredState } from '../hooks/useStoredState';
import { setLanguage, t } from '../i18n';

// Cihazda saxlanan ayarlar.
// sosCountdown: 0 → söndürülüb (çağırış yalnız "Göndər" basanda gedir); 5/10/15/30 → avtomatik göndərmə saniyəsi.
// textSize: 'normal' | 'large' (böyük şrift). alertSound: dispetçer üçün yeni çağırış səsi.
export const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [lang, setLang] = useStoredState('tty.lang', 'az');
  // theme: 'system' (default — cihazın rejimi) | 'light' | 'dark'.
  const [theme, setTheme] = useStoredState('tty.theme', 'system');
  const [sosCountdown, setSosCountdown] = useStoredState('tty.sosCountdown', 0);
  const [textSize, setTextSize] = useStoredState('tty.textSize', 'normal');
  const [alertSound, setAlertSound] = useStoredState('tty.alertSound', true);

  // Uşaqlar render olunmazdan əvvəl dil təyin olunur ki, t() cari dildə işləsin.
  setLanguage(lang);

  // shown: ekranda hazırda görünən rejim ('system' ayarında cihazın rejimi) — onun əksinə keçir.
  const toggleTheme = useCallback((shown) => setTheme(shown === 'dark' ? 'light' : 'dark'), [setTheme]);

  const value = useMemo(
    () => ({ lang, setLang, theme, setTheme, toggleTheme, t, sosCountdown, setSosCountdown, textSize, setTextSize, alertSound, setAlertSound }),
    [lang, setLang, theme, setTheme, toggleTheme, sosCountdown, setSosCountdown, textSize, setTextSize, alertSound, setAlertSound],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
