import en from './en';
import ru from './ru';

// Tərcümə: mətnin özü açardır (Azərbaycan dilində yazılır), en/ru lüğətləri onu tərcümə edir.
// Tərcümə tapılmasa mətn olduğu kimi qalır — ona görə adlar, ünvanlar və istifadəçi mətni t()-dən keçsə də dəyişmir.
// Parametrlər: t('{n} dəq əvvəl', { n: 5 }).
const dictionaries = { en, ru };

export const LANGUAGES = [
  { code: 'az', label: 'AZ' },
  { code: 'en', label: 'EN' },
  { code: 'ru', label: 'RU' },
];

let current = 'az';

// SettingsProvider hər renderdə çağırır, ona görə uşaq komponentlər həmişə cari dildə render olunur.
export function setLanguage(lang) {
  current = LANGUAGES.some((item) => item.code === lang) ? lang : 'az';
}

export const getLanguage = () => current;

export function t(text, params) {
  if (typeof text !== 'string') return text;
  const translated = dictionaries[current]?.[text] ?? text;
  if (!params) return translated;
  // Parametr də lüğətdə varsa tərcümə olunur (məs. hadisədə {level}: "Qırmızı" → "Red"); adlar, ünvanlar dəyişmir.
  return translated.replace(/\{(\w+)\}/g, (match, key) => {
    const param = params[key];
    if (param == null) return match;
    return typeof param === 'string' ? dictionaries[current]?.[param] ?? param : param;
  });
}

// Köhnə interfeys (useSettings().t) üçün.
export const createTranslator = () => t;
