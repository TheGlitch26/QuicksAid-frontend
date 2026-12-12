// Form yoxlaması. Hər qayda dəyəri yoxlayır: düzgündürsə null, deyilsə { text, params } qaytarır.
// text tərcümə açarıdır — Field komponenti onu t(text, params) ilə göstərir.
const fail = (text, params) => ({ text, params });
const value = (input) => String(input ?? '').trim();

// Azərbaycan mobil və şəhər nömrələri: +994 50 123 45 67, 050 123 45 67, +994 12 400 01 03
const PHONE = /^(\+994|0)(10|12|50|51|55|60|70|77|99)\d{7}$/;
const SERVICE_ID = /^[A-Za-z]{2,4}-\d{3,4}$/;
// Şəxsiyyət vəsiqəsi: FİN — 7 simvol (hərf + rəqəm); seriya — AZE + 8 rəqəm (yeni) və ya AA + 7 rəqəm (köhnə).
const FIN = /^[A-Z0-9]{7}$/;
const ID_SERIAL = /^(AZE\d{8}|AA\d{7})$/;

export const rules = {
  required: (text = 'Bu sahəni doldurun.') => (input) => (value(input) ? null : fail(text)),
  phone: () => (input) => (PHONE.test(value(input).replace(/[\s()-]/g, '')) ? null : fail('Nömrəni +994 50 123 45 67 formatında yazın.')),
  fin: () => (input) => (FIN.test(value(input).toUpperCase()) ? null : fail('FİN 7 simvoldan ibarətdir (hərf və rəqəm).')),
  idSerial: () => (input) => (ID_SERIAL.test(value(input).toUpperCase().replace(/\s/g, '')) ? null : fail('Seriya nömrəsi belə olmalıdır: AZE12345678 və ya AA1234567.')),
  serviceId: () => (input) => (SERVICE_ID.test(value(input)) ? null : fail('Xidməti ID belə olmalıdır: DSP-0103.')),
  // Ekipaj (maşın) kodu: TTY-07, TTY-112.
  crewCode: () => (input) => (/^[A-Z]{2,5}-\d{1,4}$/i.test(value(input).trim()) ? null : fail('Ekipaj kodu belə olmalıdır: TTY-07.')),
  minLength: (n) => (input) => (value(input).length >= n ? null : fail('Ən azı {n} simvol olmalıdır.', { n })),
  digits: (n) => (input) => (new RegExp(`^\\d{${n}}$`).test(value(input)) ? null : fail('{n} rəqəmli kodu daxil edin.', { n })),
  range: (min, max) => (input) => {
    const number = Number(input);
    return value(input) !== '' && Number.isFinite(number) && number >= min && number <= max ? null : fail('{min} ilə {max} arasında rəqəm yazın.', { min, max });
  },
  checked: (text) => (input) => (input ? null : fail(text)),
  // Doğum tarixi ("yyyy-mm-dd", <input type="date">): gələcəkdə ola bilməz, yaş 0–120. Boşdursa — required ayrıca yoxlayır.
  birthDate: () => (input) => {
    const text = value(input);
    if (!text) return null;
    const date = new Date(`${text}T00:00:00`);
    if (Number.isNaN(date.getTime()) || date > new Date()) return fail('Doğum tarixi düzgün deyil.');
    return new Date().getFullYear() - date.getFullYear() > 120 ? fail('Doğum tarixi düzgün deyil.') : null;
  },
  oneOrMore: (text) => (input) => (Array.isArray(input) && input.length ? null : fail(text)),
  sameAs: (field, text) => (input, values) => (input === values[field] ? null : fail(text)),
};

// schema: { sahə: [qayda, ...] } → { sahə: xəta } (yalnız səhv olan sahələr; boş obyekt → hər şey düzgündür)
export function validate(values, schema) {
  return Object.entries(schema).reduce((errors, [field, fieldRules]) => {
    const error = fieldRules.map((rule) => rule(values[field], values)).find(Boolean);
    return error ? { ...errors, [field]: error } : errors;
  }, {});
}

export const isValid = (errors) => Object.keys(errors).length === 0;
