// Koordinatlar. Real sistemdə hər obyektin lat/lng-i olur; x/y isə yalnız sxematik demo xəritə üçündür.
// Demo məlumatda x/y (0–100 faiz) Bakının bir hissəsinə (təxminən 11×11 km) proyeksiya olunur.
const BOUNDS = { north: 40.425, south: 40.326, west: 49.8, east: 49.93 };
const EARTH_KM = 6371;

export const hasCoords = (item) => item && item.lat != null && item.lng != null;
export const hasPoint = (item) => hasCoords(item) || (item && item.x != null && item.y != null);

export function toLatLng({ x, y }) {
  return {
    lat: Number((BOUNDS.north - (y / 100) * (BOUNDS.north - BOUNDS.south)).toFixed(5)),
    lng: Number((BOUNDS.west + (x / 100) * (BOUNDS.east - BOUNDS.west)).toFixed(5)),
  };
}

// lat/lng → demo xəritədəki faiz mövqeyi (backend yalnız lat/lng versə də demo xəritə işləsin).
export function toXY(item) {
  if (item.x != null && item.y != null) return { x: item.x, y: item.y };
  if (!hasCoords(item)) return null;
  return {
    x: ((item.lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * 100,
    y: ((BOUNDS.north - item.lat) / (BOUNDS.north - BOUNDS.south)) * 100,
  };
}

const rad = (deg) => (deg * Math.PI) / 180;

export function distanceKm(a, b) {
  if (!hasPoint(a) || !hasPoint(b)) return null;
  const p = hasCoords(a) ? a : toLatLng(a);
  const q = hasCoords(b) ? b : toLatLng(b);
  const h = Math.sin(rad(q.lat - p.lat) / 2) ** 2 + Math.cos(rad(p.lat)) * Math.cos(rad(q.lat)) * Math.sin(rad(q.lng - p.lng) / 2) ** 2;
  return Number((2 * EARTH_KM * Math.asin(Math.sqrt(h))).toFixed(1));
}

export const etaMinutes = (km) => (km == null ? null : Math.max(3, Math.round(km * 2.4)));

// Xəritənin mərkəzi (demo ərazinin ortası).
export const MAP_CENTER = toLatLng({ x: 50, y: 50 });
