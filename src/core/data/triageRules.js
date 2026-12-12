// Triaj qaydaları — KONFİQ. Kod dəyişmədən bu fayl (və ya backend-dən gələn eyni formatlı JSON) əvəz oluna bilər.
// DİQQƏT: aşağıdakılar NÜMUNƏdir. Real qaydaları tibbi ekspert təsdiqləməlidir (məsələn, 103-ün işlətdiyi protokol: MPDS, CBD və ya daxili).
// Dərəcə yalnız iki cürdür: QIRMIZI və ya SADƏ. Bal / prioritet yoxdur.
// Sistem dərəcəni yalnız TƏKLİF edir; son qərarı dispetçer verir və hər dəyişiklik jurnala yazılır.
export const TRIAGE_RULES = {
  version: 'demo-2',
  approvedBy: null, // tibbi ekspert təsdiqləyəndə: { name, date }
  // Qırmızı: dispetçer təsdiqləyənə qədər növbənin ən üstündə yanıb-sönür və səs siqnalı verir.
  redFlags: {
    // Başlanğıc "Qırmızı" növlər. Sonra bunu müdir "Çağırış növləri"ndə idarə edir (Reason.redFlag).
    symptoms: ['chest', 'breath', 'bleeding', 'choking', 'infarct', 'stroke', 'heartpain', 'co', 'childbirth', 'foreign', 'poison'],
    // Qeyddə bu sözlər varsa, növündən asılı olmayaraq qırmızı təklif olunur.
    keywords: ['huşunu itir', 'huşsuz', 'nəfəs almır', 'nəfəs ala bilmir', 'güclü qanaxma', 'doğuş', 'cavab vermir'],
  },
  // Təsdiqlənməmiş qırmızı çağırış üçün səs siqnalı nə qədər tez-tez təkrarlansın.
  alarmRepeatSeconds: 20,
};
