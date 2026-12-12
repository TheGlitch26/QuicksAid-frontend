import { useSyncExternalStore } from 'react';
import { palettes } from '../../core/theme/tokens';

// palettes obyektini CSS variable-lara çevirir: mutedSoft → --muted-soft.
// Tək mənbə core/theme/tokens.js-dir; CSS-də rəng hardcode olunmur.
const toKebab = (key) => key.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);

// Tema ayarı: 'system' (default — cihazın rejimi) | 'light' | 'dark'.
const DARK_QUERY = '(prefers-color-scheme: dark)';
const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(DARK_QUERY) : null);
export const systemTheme = () => (media()?.matches ? 'dark' : 'light');
export const resolveTheme = (theme) => (theme === 'system' || !palettes[theme] ? systemTheme() : theme);

// Cihazın rejimi dəyişəndə (məs. axşam avtomatik qaranlıq) "system" ayarında ekran dərhal yenilənir.
const subscribe = (callback) => {
  const query = media();
  if (!query) return () => {};
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
};
export function useResolvedTheme(theme) {
  const system = useSyncExternalStore(subscribe, systemTheme, () => 'light');
  return theme === 'system' || !palettes[theme] ? system : theme;
}

// textSize: 'normal' | 'large' — böyük şrift rejimi (bax: base.css → [data-text='large']).
export function applyTheme(theme = 'system', lang = 'az', textSize = 'normal') {
  const mode = resolveTheme(theme);
  const root = document.documentElement;
  Object.entries(palettes[mode]).forEach(([key, value]) => {
    root.style.setProperty(`--${toKebab(key)}`, value);
  });
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  root.lang = lang;
  root.dataset.text = textSize;
}
