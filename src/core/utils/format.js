import { t } from '../i18n';

// Ümumi köməkçilər. Hamısı təmiz funksiyadır, React Native-də olduğu kimi işləyir.
export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

// Format əl ilə qurulur ki, nəticə brauzerin dil paketindən asılı olmasın.
const pad = (value) => String(value).padStart(2, '0');

// "14:05"
export function formatTime(iso) {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// "13.11.2026"
export function formatDate(iso) {
  const date = new Date(iso);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function minutesSince(iso, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function timeAgo(iso, now = Date.now()) {
  const minutes = minutesSince(iso, now);
  if (minutes < 1) return t('indi');
  if (minutes < 60) return t('{n} dəq əvvəl', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('{n} saat əvvəl', { n: hours });
  return t('{n} gün əvvəl', { n: Math.floor(hours / 24) });
}

// 68 → "1:08" (səs qeydinin müddəti)
export function formatDuration(seconds = 0) {
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}

// Söhbət siyahısı üçün: bu gün → saat, başqa gün → tarix.
export function chatTime(iso) {
  return dateKey(new Date(iso)) === dateKey() ? formatTime(iso) : formatDate(iso).slice(0, 5);
}

// ETA (dəqiqə, rəqəm) → "7 dəq". Yoxdursa "—".
export function formatEta(minutes) {
  return minutes ? t('{n} dəq', { n: minutes }) : '—';
}

// Məsafə (km, rəqəm) → "2.1 km".
export function formatKm(km) {
  return km == null ? '—' : `${Number(km).toFixed(1)} km`;
}

// Doğum tarixi: reyestr və backend "dd.MM.yyyy" formatında saxlayır, <input type="date"> isə "yyyy-mm-dd" işlədir.
export function birthDateToIso(value) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value ?? '');
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}
export function isoToBirthDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}
// "dd.MM.yyyy" → tam yaş (rəqəm) və ya null.
export function ageFromBirthDate(value) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value ?? '');
  if (!match) return null;
  const [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const today = new Date();
  const age = today.getFullYear() - y - (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d) ? 1 : 0);
  return age >= 0 && age <= 130 ? age : null;
}
