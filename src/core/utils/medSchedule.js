// Dərman qrafikinin hesablamaları (platformadan asılı deyil: web və React Native eyni funksiyaları işlədir).
// Tarixlər "YYYY-MM-DD" (dateKey) formatındadır, saatlar "HH:MM".

// Gündə neçə dəfə seçiləndə təklif olunan başlanğıc saatlar. İstifadəçi hər birini öz qaydasına görə dəyişir.
export const DEFAULT_TIMES = {
  1: ['09:00'],
  2: ['09:00', '21:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['08:00', '12:00', '16:00', '20:00'],
  5: ['07:00', '10:00', '13:00', '16:00', '19:00'],
  6: ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'],
};
export const MAX_TIMES = 6;

// Yeməklə əlaqə — yalnız qeyddir; saatı həmişə istifadəçi özü qoyur.
export const MEAL_OPTIONS = [
  { value: 'before', label: 'Yeməkdən əvvəl' },
  { value: 'after', label: 'Yeməkdən sonra' },
  { value: 'any', label: 'Fərqi yoxdur' },
];
export const mealLabel = (meal) => MEAL_OPTIONS.find((item) => item.value === meal && meal !== 'any')?.label ?? null;

// Müalicə müddəti: null — davamlı (bitmə tarixi yoxdur).
export const DURATION_OPTIONS = [
  { value: null, label: 'Davamlı' },
  { value: 7, label: '7 gün' },
  { value: 14, label: '14 gün' },
  { value: 30, label: '1 ay' },
  { value: 90, label: '3 ay' },
  { value: 'custom', label: 'Tarix seçim' },
];

const toDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const addDays = (key, n) => {
  const date = toDate(key);
  date.setDate(date.getDate() + n);
  return toKey(date);
};
export const daysBetween = (fromKey, toKeyValue) => Math.round((toDate(toKeyValue) - toDate(fromKey)) / 86400000);

// Köhnə formatla da işləyir: { time: '09:00' } → ['09:00'].
export const timesOf = (med) => [...(med.times ?? (med.time ? [med.time] : []))].sort();

// Həmin gün qəbul nəzərdə tutulubmu: həftənin günü + müalicə aralığı.
export function isScheduledOn(med, key) {
  if (med.start && key < med.start) return false;
  if (med.end && key > med.end) return false;
  return med.days.includes(toDate(key).getDay());
}

export const isFinished = (med, todayKey) => Boolean(med.end) && todayKey > med.end;
export const endsTomorrow = (med, todayKey) => Boolean(med.end) && med.end === addDays(todayKey, 1);

// "12-ci gün, 30 gündən" üçün: müalicənin neçənci günüdür.
export function courseProgress(med, todayKey) {
  if (!med.start || !med.end) return null;
  const total = daysBetween(med.start, med.end) + 1;
  const day = Math.min(total, Math.max(1, daysBetween(med.start, todayKey) + 1));
  return { day, total };
}

// Bir günün bütün dozalarının ümumi vəziyyəti (həftəlik cədvəldəki xana üçün).
// statuses: hər doza üçün 'taken' | 'skipped' | null (qeyd olunmayıb)
export function dayCell(statuses, isToday) {
  if (statuses.length === 0) return 'off';
  const taken = statuses.filter((status) => status === 'taken').length;
  if (taken === statuses.length) return 'taken';
  if (isToday && statuses.some((status) => status == null)) return taken > 0 ? 'partial' : 'pending';
  if (taken > 0) return 'partial';
  return statuses.some((status) => status === 'skipped') ? 'skipped' : 'missed';
}

// Bir qəbulda neçə ədəd (tablet, kapsul, damcı...). amounts: { "08:00": 2 } — yazılmayan saat üçün 1.
export const MIN_AMOUNT = 0.5;
export const MAX_AMOUNT = 10;
export const amountOf = (med, time) => med.amounts?.[time] ?? 1;
// 0.5 → "½", 1.5 → "1½", 2 → "2"
export const formatAmount = (value) => {
  const whole = Math.floor(value);
  const half = value - whole >= 0.5;
  return `${whole || ''}${half ? '½' : ''}` || '0';
};
