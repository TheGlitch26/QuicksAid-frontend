// PWA: service worker — quraşdırma (ana ekrana əlavə et), sistem bildirişləri və oflayn açılış.
// Yalnız tətbiqin faylları saxlanır (İlk yardım internetsiz açılsın); API məlumatı keşlənmir (public/sw.js).
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// "Tətbiqi quraşdır" düyməsi üçün brauzerin quraşdırma təklifi (Chrome / Edge / Android).
let deferredPrompt = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener(Boolean(deferredPrompt)));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    emit();
  });
}

export const canInstall = () => Boolean(deferredPrompt);
export const isInstalled = () => typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
export const isIos = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

export function subscribeInstall(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  emit();
  return outcome === 'accepted';
}
