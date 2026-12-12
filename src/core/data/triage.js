import { TRIAGE_RULES } from './triageRules';

// Triaj: qaydalar triageRules.js-dədir. Bu funksiya diaqnoz qoymur — yalnız dispetçerə dərəcə TƏKLİF edir:
// QIRMIZI (növ "Qırmızı"dır və ya qeyddə təhlükə sözü var) və ya SADƏ. Bal yoxdur.
export function assessLevel(symptomId, note = '', rules = TRIAGE_RULES) {
  const text = String(note || '').toLowerCase();
  const flags = [];
  if (rules.redFlags.symptoms.includes(symptomId)) flags.push('symptom');
  const keyword = rules.redFlags.keywords.find((word) => text.includes(word));
  if (keyword) flags.push(keyword);
  return { redFlag: flags.length > 0, flags };
}

// Çağırış növləri kataloqu (müdir idarə edir) → triaj qaydaları: "Qırmızı" seçilən növlər.
// Qeyddəki açar sözlər TRIAGE_RULES-dan qalır.
export function rulesFromReasons(reasons, base = TRIAGE_RULES) {
  if (!reasons?.length) return base;
  return { ...base, redFlags: { ...base.redFlags, symptoms: reasons.filter((item) => item.redFlag).map((item) => item.id) } };
}

// Kataloqun başlanğıc vəziyyəti (backend ilk dəfə bununla doldurur).
export const seedReasons = (list) =>
  list.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    redFlag: TRIAGE_RULES.redFlags.symptoms.includes(item.id),
    active: true,
    builtIn: true,
    citizen: Boolean(item.citizen),
    updatedAt: null,
    updatedBy: null,
  }));

// Dərəcə mətni (Qırmızı / Sadə).
export const levelLabel = (redFlag) => (redFlag ? 'Qırmızı' : 'Sadə');

// Növbədə hələ ekipaj göndərilməmiş qırmızı çağırış (ekipaj yola salınanda levelConfirmed = true olur).
export const needsRedFlagReview = (call) => call.redFlag && !call.levelConfirmed && call.status !== 'closed';
