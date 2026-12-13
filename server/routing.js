'use strict';
/* routing.js — real road distance via OSRM (OpenStreetMap router).
   Public demo server: https://router.project-osrm.org
   For production self-host OSRM or use Google Directions (set
   KP_ROUTING_URL=google and GOOGLE_ROUTING_KEY). Falls back to
   straight-line x 1.25 when the router is unreachable, and says so. */
function haversine(a, b) {
  const R = 6371.0088, D2R = Math.PI / 180;
  const dLat = (b.lat - a.lat) * D2R, dLng = (b.lng - a.lng) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
const cache = new Map();
function cacheKey(a, b) { return [a.lat, a.lng, b.lat, b.lng].map(v => (+v).toFixed(4)).join(','); }
async function osrmRoute(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false&steps=false`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'KrishiProfit/1.0' } });
    clearTimeout(t);
    if (!res.ok) throw new Error('OSRM HTTP ' + res.status);
    const j = await res.json();
    const r = j.routes && j.routes[0];
    if (!r) throw new Error('No route returned');
    return { roadKm: Math.round(r.distance / 100) / 10, travelMin: Math.round(r.duration / 60), source: 'OSRM road route' };
  } catch (e) { clearTimeout(t); throw e; }
}
async function route(a, b) {
  if (!a || !b || !isFinite(a.lat) || !isFinite(b.lat)) return null;
  const key = cacheKey(a, b);
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    const r = await osrmRoute(a, b);
    result = { ...r, source: r.source, straightKm: Math.round(haversine(a, b) * 10) / 10 };
  } catch (e) {
    const s = haversine(a, b);
    result = { roadKm: Math.round(s * 1.25 * 10) / 10, travelMin: Math.round(s * 1.25 / 35 * 60),
      source: 'estimate (straight line x 1.25) — router unavailable', straightKm: Math.round(s * 10) / 10 };
  }
  cache.set(key, result);
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return result;
}
module.exports = { route, haversine };
