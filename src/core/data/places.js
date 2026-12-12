import { DISTRICTS, districtOf } from './reference';
import { toLatLng, toXY } from '../utils/geo';

// Ünvan axtarışı (demo). Real sistemdə backend xəritə xidmətinə (Google Places, OpenStreetMap Nominatim və s.)
// sorğu göndərir: GET /geo/search?q=… → eyni formatda nəticə. Burada Bakının bəzi küçə və yerlərinin kiçik siyahısıdır.
// kind: street (küçə / prospekt — ev nömrəsi yazmaq olar) | place (metro, meydan, bina) | district (rayon mərkəzi).
// Koordinatlar təxminidir (küçənin bir nöqtəsi).
const STREETS = [
  ['Nizami küçəsi', 'nasimi', 40.3738, 49.8398],
  ['Azadlıq prospekti', 'nasimi', 40.4005, 49.837],
  ['Füzuli küçəsi', 'nasimi', 40.3772, 49.8463],
  ['Bakıxanov küçəsi', 'nasimi', 40.38, 49.838],
  ['Səməd Vurğun küçəsi', 'nasimi', 40.381, 49.845],
  ['Rəşid Behbudov küçəsi', 'nasimi', 40.379, 49.833],
  ['Neftçilər prospekti', 'sabail', 40.3664, 49.841],
  ['Xaqani küçəsi', 'sabail', 40.3755, 49.844],
  ['Babək prospekti', 'xatai', 40.3855, 49.893],
  ['Nobel prospekti', 'xatai', 40.372, 49.88],
  ['Yusif Səfərov küçəsi', 'xatai', 40.385, 49.876],
  ['Təbriz küçəsi', 'narimanov', 40.4005, 49.873],
  ['Heydər Əliyev prospekti', 'narimanov', 40.404, 49.89],
  ['Atatürk prospekti', 'narimanov', 40.404, 49.866],
  ['Fətəli Xan Xoyski küçəsi', 'narimanov', 40.399, 49.864],
  ['Ziya Bünyadov prospekti', 'narimanov', 40.415, 49.88],
  ['Şərifzadə küçəsi', 'yasamal', 40.382, 49.8085],
  ['Tbilisi prospekti', 'yasamal', 40.4, 49.817],
  ['Hüseyn Cavid prospekti', 'yasamal', 40.377, 49.811],
  ['Həsən bəy Zərdabi prospekti', 'yasamal', 40.386, 49.8],
  ['Mətbuat prospekti', 'yasamal', 40.374, 49.805],
  ['İnşaatçılar prospekti', 'yasamal', 40.3905, 49.803],
  ['Qara Qarayev prospekti', 'nizami', 40.417, 49.93],
  ['Məhəmməd Hadi küçəsi', 'nizami', 40.412, 49.922],
  ['Ələsgər Qayıbov küçəsi', 'nizami', 40.405, 49.915],
  ['Cavadxan küçəsi', 'binagadi', 40.418, 49.825],
  ['Mir Cəlal küçəsi', 'binagadi', 40.414, 49.81],
];

const PLACES = [
  ['28 May metrosu', 'nasimi', 40.3797, 49.8486],
  ['Gənclik metrosu', 'narimanov', 40.4005, 49.8514],
  ['Nərimanov metrosu', 'narimanov', 40.4029, 49.8706],
  ['Nizami metrosu', 'nasimi', 40.3792, 49.8301],
  ['Sahil metrosu', 'sabail', 40.3717, 49.8443],
  ['İçərişəhər metrosu', 'sabail', 40.3664, 49.8338],
  ['Elmlər Akademiyası metrosu', 'yasamal', 40.3755, 49.8146],
  ['İnşaatçılar metrosu', 'yasamal', 40.3906, 49.8034],
  ['20 Yanvar metrosu', 'yasamal', 40.404, 49.809],
  ['Memar Əcəmi metrosu', 'binagadi', 40.411, 49.815],
  ['Nəsimi metrosu', 'binagadi', 40.4245, 49.8236],
  ['Xətai metrosu', 'xatai', 40.3832, 49.8718],
  ['Ulduz metrosu', 'narimanov', 40.4148, 49.8913],
  ['Koroğlu metrosu', 'nizami', 40.4209, 49.9183],
  ['Qara Qarayev metrosu', 'nizami', 40.4177, 49.934],
  ['Fəvvarələr meydanı', 'sabail', 40.3707, 49.8371],
  ['Azadlıq meydanı', 'sabail', 40.372, 49.853],
  ['Dənizkənarı bulvar', 'sabail', 40.3661, 49.8448],
  ['Şəhidlər xiyabanı', 'sabail', 40.3576, 49.8297],
  ['Heydər Əliyev Mərkəzi', 'narimanov', 40.3958, 49.8678],
  ['Gənclik Mall', 'narimanov', 40.399, 49.853],
  ['Tofiq Bəhramov stadionu', 'narimanov', 40.3966, 49.8559],
  ['Bakı Dövlət Universiteti', 'yasamal', 40.3741, 49.8124],
  ['Dəniz vağzalı', 'sabail', 40.374, 49.858],
];

// Axtarış üçün: böyük/kiçik hərf və Azərbaycan hərfləri fərq etməsin (ə → e, ş → s …).
const FOLD = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g' };
export const fold = (value = '') =>
  value
    .toLocaleLowerCase('az')
    .replace(/[əıöüşçğ]/g, (char) => FOLD[char])
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// "ə" çox vaxt "a" kimi də yazılır (Sabail, Narimanov).
const foldA = (value = '') => fold(value.toLocaleLowerCase('az').replace(/ə/g, 'a'));

const STREET_WORDS = /\b(kucesi|kuc|prospekti|pr|prosp|kuce|meydani|metrosu|metro)\b/g;

// Rayonların təxmini mərkəzi (axtarışda rayon seçiləndə xəritə ora gedir).
const DISTRICT_CENTERS = {
  binagadi: [40.418, 49.825],
  xatai: [40.383, 49.89],
  xazar: [40.41, 49.945],
  qaradag: [40.332, 49.805],
  narimanov: [40.405, 49.875],
  nasimi: [40.385, 49.835],
  nizami: [40.405, 49.925],
  pirallahi: [40.424, 49.948],
  sabunchu: [40.424, 49.9],
  sabail: [40.36, 49.835],
  suraxani: [40.418, 49.95],
  yasamal: [40.385, 49.81],
};

const entry = ([name, districtId, lat, lng], kind) => ({ id: `${kind}-${fold(name).replace(/ /g, '-')}`, name, kind, districtId, lat, lng });
const INDEX = [
  ...STREETS.map((item) => entry(item, 'street')),
  ...PLACES.map((item) => entry(item, 'place')),
  ...DISTRICTS.map((item) => {
    const [lat, lng] = DISTRICT_CENTERS[item.id] ?? Object.values(toLatLng(item));
    return { id: `district-${item.id}`, name: `${item.label} rayonu`, kind: 'district', districtId: item.id, lat, lng };
  }),
].map((item) => ({ ...item, key: fold(item.name), short: fold(item.name).replace(STREET_WORDS, '').replace(/\s+/g, ' ').trim() }));

// Ev nömrəsinə görə küçə boyunca kiçik sürüşmə (demo: eyni küçədə fərqli evlər fərqli nöqtədə olsun).
function along(item, number) {
  if (!number) return { lat: item.lat, lng: item.lng };
  const n = parseInt(number, 10) || 0;
  const step = ((n % 60) - 30) * 0.00012;
  return { lat: Number((item.lat + step * 0.6).toFixed(5)), lng: Number((item.lng + step).toFixed(5)) };
}

// Nəticə: { id, label, street, building, kind, districtId, district, lat, lng, x, y }.
// "Nizami 45" → Nizami küçəsi 45; "28 may" → 28 May metrosu; "Xətai" → rayon və orada olan küçələr.
export function searchPlaces(query, limit = 8) {
  const text = fold(query);
  if (text.length < 2) return [];
  // Sondakı rəqəm (və ya "45a", "12/3") ev nömrəsi sayılır, əgər sorğuda başqa söz də varsa.
  const match = text.match(/^(.*\D)\s+(\d+[a-z]?(?:\s?\d+)?)$/);
  const words = (match ? match[1] : text).replace(STREET_WORDS, ' ').trim() || text;
  const building = match ? match[2].replace(/\s/g, '/') : '';
  const tokens = words.split(' ').filter(Boolean);

  const scored = INDEX.map((item) => {
    const label = districtOf(item.districtId)?.label ?? '';
    const district = fold(label);
    const hay = `${item.key} ${district} ${foldA(item.name)} ${foldA(label)}`;
    if (!tokens.every((token) => hay.includes(token))) return null;
    let score = 0;
    if (item.short.startsWith(words) || item.key.startsWith(words)) score += 4;
    if (tokens.every((token) => item.key.includes(token))) score += 2;
    if (item.kind === 'district') score += building ? -3 : district.startsWith(words) || foldA(label).startsWith(words) ? 3 : -1;
    if (building && item.kind === 'street') score += 3;
    return { item, score };
  })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'az'))
    .slice(0, limit);

  return scored.map(({ item }) => {
    const withNumber = item.kind === 'street' && building;
    const point = along(item, withNumber ? building : null);
    const district = districtOf(item.districtId);
    const xy = toXY(point);
    return {
      id: withNumber ? `${item.id}-${building}` : item.id,
      kind: item.kind,
      label: withNumber ? `${item.name} ${building}` : item.name,
      street: item.kind === 'district' ? '' : item.name,
      building: withNumber ? building : '',
      districtId: item.districtId,
      district: district?.label ?? '',
      ...point,
      x: Math.round(xy.x * 10) / 10,
      y: Math.round(xy.y * 10) / 10,
    };
  });
}

// Tam ünvan mətni (zəng vərəqəsi ilə eyni format): "Nəsimi rayonu, Nizami küçəsi, bina 45, mənzil 12".
export function addressLabel({ districtId, street = '', building = '', block = '', floor = '', apt = '' } = {}) {
  const district = districtOf(districtId);
  return [
    [district && `${district.label} rayonu`, street.trim()].filter(Boolean).join(', '),
    building && `bina ${building}`,
    block && `korpus ${block}`,
    floor && `mərtəbə ${floor}`,
    apt && `mənzil ${apt}`,
  ]
    .filter(Boolean)
    .join(', ');
}
