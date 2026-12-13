'use strict';
/* prices.js — daily ETL for mandi prices.
   Source: data.gov.in resource (AGMARKNET daily feed), server-side only.
   Needs DATA_GOV_IN_KEY. Without a key it seeds clearly-labelled demo
   rows so the app still works offline, and reports that honestly. */
const { db, audit, transaction } = require('./db');
const { predict } = require('./predict');

const RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';
const CROP_ALIASES = {
  tomato: 'tomato', onion: 'onion', potato: 'potato', brinjal: 'brinjal', 'brinjal / eggplant': 'brinjal',
  beans: 'beans', carrot: 'carrot', banana: 'banana', mango: 'mango', grapes: 'grapes',
  paddy: 'paddy', rice: 'paddy', ragi: 'ragi', maize: 'maize', corn: 'maize', jowar: 'jowar', sorghum: 'jowar',
  groundnut: 'groundnut', coconut: 'coconut', chilli: 'chilli', chillies: 'chilli',
  arecanut: 'arecanut', cotton: 'cotton', sugarcane: 'sugarcane', ginger: 'ginger'
};
function cropIdFrom(name) {
  if (!name) return null;
  const n = String(name).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (CROP_ALIASES[n]) return CROP_ALIASES[n];
  for (const k in CROP_ALIASES) if (n.includes(k)) return CROP_ALIASES[k];
  return null;
}
function parsePrice(v) { const n = parseFloat(String(v || '').replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? n : null; }

// ---- demo seed (from frontend catalog base prices) ----
const DEMO_BASE = { tomato: 1800, onion: 2600, potato: 1500, brinjal: 1900, beans: 5200, carrot: 3000, banana: 2100,
  mango: 4800, grapes: 6200, paddy: 2350, ragi: 3750, maize: 2250, jowar: 2900, groundnut: 6600, coconut: 3100,
  chilli: 11500, arecanut: 32000, cotton: 7100, sugarcane: 340, ginger: 5400 };
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seedDemo() {
  const markets = db.prepare('SELECT id FROM markets').all();
  const today = new Date();
  const ins = db.prepare(`INSERT OR IGNORE INTO price_obs(market_id,crop_id,variety,min_price,max_price,modal_price,arrivals_qtl,observed_on,source,source_label,confidence)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  let n = 0;
  for (const m of markets) for (const crop in DEMO_BASE) {
    const r = rng(hashStr(m.id + '|' + crop));
    const mf = 0.86 + r() * 0.34, trend = (r() - 0.42) * 0.011, ns = 0.012 + r() * 0.02, ab = 80 + r() * 900;
    let drift = 0;
    for (let d = 13; d >= 0; d--) {
      const day = new Date(today); day.setDate(day.getDate() - d);
      drift += trend + (r() - 0.5) * ns;
      const modal = Math.max(50, Math.round(DEMO_BASE[crop] * mf * (1 + drift)));
      const spread = Math.round(modal * (0.05 + r() * 0.09));
      const iso = day.toISOString().slice(0, 10);
      const res = ins.run(m.id, crop, 'Demo', Math.max(1, modal - spread), modal + spread, modal,
        Math.round(ab * (0.7 + r() * 0.6)), iso, 'DEMO', 'Synthetic demo sample', 'low');
      n += res.changes;
    }
  }
  return n;
}

// ---- live ETL ----
async function fetchDaily(limit) {
  const key = process.env.DATA_GOV_IN_KEY;
  if (!key) return { ok: false, error: 'DATA_GOV_IN_KEY is not set on the server. Set it in .env (get a free key at data.gov.in). Demo data stays in use until then.' };
  // data.gov.in caps each page at 10 records and returns newest rows first
  // (all-India), so filter[ state ] server-side and page through with offset.
  // `limit` here is a safety cap on rows fetched, not the page size.
  const cap = Math.min(5000, limit || 2000);
  const PAGE = 10;
  let records = [];
  try {
    for (let offset = 0; offset < cap; offset += PAGE) {
      const qs = new URLSearchParams({ 'api-key': key, format: 'json', limit: String(PAGE), offset: String(offset), 'filters[state]': 'Karnataka' });
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 30000);
      let res, j;
      try { res = await fetch(`${'https://api.data.gov.in/resource'}/${RESOURCE}?${qs}`, { signal: ctrl.signal }); j = await res.json(); }
      finally { clearTimeout(t); }
      if (!res.ok) throw new Error('data.gov.in HTTP ' + res.status);
      const page = j.records || j.data || [];
      records = records.concat(page);
      const total = Number(j.total || 0);
      if (!page.length || (total && records.length >= total) || page.length < PAGE) break;
    }
  } catch (e) { return { ok: false, error: 'Live fetch failed: ' + (e.message || String(e)) }; }
  const stmt = db.prepare(`INSERT INTO price_obs(market_id,market_name,district,state,crop_id,variety,min_price,max_price,modal_price,arrivals_qtl,observed_on,source,source_label,confidence)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(market_id,crop_id,variety,observed_on) DO UPDATE SET min_price=excluded.min_price,max_price=excluded.max_price,modal_price=excluded.modal_price,arrivals_qtl=excluded.arrivals_qtl,source='LIVE',confidence='high'`);
  let inserted = 0, skipped = 0, ka = 0;
  const txn = transaction((rows) => {
    for (const r of rows) {
      const state = String(r.state || '').trim();
      if (state && state.toLowerCase() !== 'karnataka') { skipped++; continue; }
      ka++;
      const cropId = cropIdFrom(r.commodity || r.crop || '');
      const marketName = String(r.market || '').trim();
      const modal = parsePrice(r.modal_price || r.Modal_Price || r.modal);
      if (!cropId || !marketName || !modal) { skipped++; continue; }
      const dateRaw = String(r.arrival_date || r.Arrival_Date || r.date || '').trim();
      let iso = null;
      const m1 = dateRaw.match(/^(\d{4})-(\d{2})-(\d{2})/); const m2 = dateRaw.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
      if (m1) iso = dateRaw.slice(0, 10); else if (m2) iso = `${m2[3]}-${m2[2]}-${m2[1]}`;
      if (!iso) iso = new Date().toISOString().slice(0, 10);
      const district = String(r.district || '').trim();
      // Prefer an exact market match. Otherwise use a same-district registry
      // centre if known, else a same-name market; last resort is a new LIVE-
      // slug market at the district centre (never silently drop a Karnataka row
      // just because its district spelling differs from the registry).
      let marketId = slug(marketName);
      const existing = db.prepare('SELECT id FROM markets WHERE lower(name)=lower(?)').get(marketName);
      if (existing) marketId = existing.id;
      else {
        const centre = district ? db.prepare('SELECT id,lat,lng FROM markets WHERE lower(district)=lower(?) LIMIT 1').get(district) : null;
        const anyCentre = db.prepare('SELECT id,lat,lng FROM markets WHERE lat IS NOT NULL LIMIT 1').get();
        const c = centre || anyCentre;
        if (c) {
          db.prepare('INSERT OR IGNORE INTO markets(id,name,district,state,lat,lng,type) VALUES (?,?,?,?,?,?,?)')
            .run(marketId, marketName, district || 'Karnataka', 'Karnataka', c.lat, c.lng, 'Live (district centre)');
        } else { skipped++; continue; }
      }
      const res = stmt.run(marketId, marketName, district, state || 'Karnataka', cropId, String(r.variety || '').trim() || 'General',
        parsePrice(r.min_price), parsePrice(r.max_price), modal, parsePrice(r.arrivals), iso, 'LIVE', 'data.gov.in / AGMARKNET', 'high');
      inserted += res.changes;
    }
  });
  txn(records);
  audit(null, 'price_etl', `inserted/updated=${inserted} karnataka=${ka} skipped=${skipped}`);
  return { ok: true, fetched: records.length, inserted, skipped, karnataka: ka, at: new Date().toISOString() };
}
function slug(s) { return 'LIVE-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60); }

function seriesFor(cropId, marketId, limit) {
  return db.prepare('SELECT * FROM price_obs WHERE crop_id=? AND market_id=? ORDER BY observed_on DESC LIMIT ?')
    .all(cropId, marketId, limit || 60).reverse();
}
function latestFor(cropId, marketId) {
  const rows = db.prepare('SELECT * FROM price_obs WHERE crop_id=? AND market_id=? ORDER BY observed_on DESC LIMIT 1').all(cropId, marketId);
  return rows[0] || null;
}
function latestPerMarket(cropId) {
  const rows = db.prepare(`SELECT p.*, COALESCE(p.market_name, m.name) AS market_name FROM price_obs p LEFT JOIN markets m ON m.id = p.market_id WHERE p.crop_id = ? AND p.observed_on = (SELECT MAX(observed_on) FROM price_obs WHERE crop_id = p.crop_id AND market_id = p.market_id)`).all(cropId);
  return rows;
}
function predictCrop(cropId, marketId, days) {
  const s = seriesFor(cropId, marketId, 90);
  return predict(s.map(r => ({ modalPrice: r.modal_price, observedOn: r.observed_on, arrivalsQtl: r.arrivals_qtl })), { days: days || 7 });
}
function coverage() {
  const c = db.prepare('SELECT COUNT(*) n, COUNT(DISTINCT market_id) markets, COUNT(DISTINCT crop_id) crops, MAX(observed_on) lastDate FROM price_obs').get();
  const bySrc = {};
  db.prepare('SELECT source, COUNT(*) n FROM price_obs GROUP BY source').all().forEach(r => bySrc[r.source] = r.n);
  return { records: c.n, markets: c.markets, crops: c.crops, lastDate: c.lastDate, sources: bySrc };
}

module.exports = { fetchDaily, seedDemo, seriesFor, latestFor, latestPerMarket, predictCrop, coverage, cropIdFrom };
