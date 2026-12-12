// Səs siqnalı və sistem bildirişi. Web-də Web Audio + Notification API;
// React Native-də expo-av və expo-notifications ilə əvəz olunacaq (eyni funksiyalar).
let audioContext = null;

// level: 'high' (kritik çağırış — üç qısa siqnal) | 'normal' (bir siqnal)
export function playAlert(level = 'normal') {
  try {
    const Context = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Context) return;
    audioContext = audioContext ?? new Context();
    const beeps = level === 'high' ? 3 : 1;
    for (let index = 0; index < beeps; index += 1) {
      const start = audioContext.currentTime + index * 0.28;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.frequency.value = level === 'high' ? 960 : 740;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    }
  } catch {
    // Brauzer səsi blokladısa (istifadəçi hələ səhifəyə toxunmayıb), səssiz keçirik.
  }
}

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported');

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

// Yalnız tətbiq arxa planda olanda göstərilir (açıq ekranda toast və siyahı kifayətdir).
export async function notify(title, body, { tag } = {}) {
  if (notificationPermission() !== 'granted' || typeof document === 'undefined' || !document.hidden) return;
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.();
    if (registration) registration.showNotification(title, { body, tag, icon: '/tty-logo.svg' });
    else new Notification(title, { body, tag, icon: '/tty-logo.svg' });
  } catch {
    // Bildiriş göstərilə bilmədisə, səssiz keçirik.
  }
}
