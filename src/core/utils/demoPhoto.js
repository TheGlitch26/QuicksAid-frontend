// DEMO: dövlət reyestrindən gələn sənəd şəklinin əvəzi. Real şəkil deyil — sadə siluet (SVG data URL).
// Backend qoşulanda şəkil identifikasiya xidmətindən (SİMA / şəxsiyyət vəsiqəsi reyestri) URL kimi gələcək.
const PALETTES = [
  ['#dbe8ff', '#3b6fd8'],
  ['#ffe3dc', '#c2500b'],
  ['#dff5ea', '#16794c'],
  ['#efe4ff', '#6b46c1'],
];

export function demoIdPhoto(seed = '') {
  const index = [...String(seed)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % PALETTES.length;
  const [bg, fg] = PALETTES[index];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150"><rect width="120" height="150" fill="${bg}"/><circle cx="60" cy="58" r="26" fill="${fg}" opacity="0.85"/><path d="M14 150c4-34 22-50 46-50s42 16 46 50z" fill="${fg}" opacity="0.85"/><text x="60" y="142" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="#fff" opacity="0.9">DEMO</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
