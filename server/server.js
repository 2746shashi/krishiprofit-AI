'use strict';
require('./loadEnv');
/* server.js — KrishiProfit backend. Zero npm dependencies (Node built-ins only).
   Run: node server/server.js   (port KP_PORT, default 8080)
   Serves the frontend AND the API from one origin, so no CORS problems. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, audit, transaction } = require('./db');
const prices = require('./prices');
const routing = require('./routing');
const sms = require('./sms');
const { predict } = require('./predict');

const ROOT = path.join(__dirname, '..');
const PORT = parseInt(process.env.KP_PORT || '8080', 10);

/* ---------- seed markets (same 22 Karnataka APMCs as the frontend registry) ---------- */
const MARKETS = [
  ['KA-BLR-01','Bengaluru APMC (Yeshwanthpur)','Bengaluru Urban',13.0284,77.5540],
  ['KA-BNR-01','Doddaballapura APMC','Bengaluru Rural',13.2945,77.5430],
  ['KA-MYS-01','Mysuru APMC (Bandipalya)','Mysuru',12.3085,76.6450],
  ['KA-MDY-01','Mandya APMC','Mandya',12.5220,76.8950],
  ['KA-HSN-01','Hassan APMC','Hassan',13.0068,76.0996],
  ['KA-TMK-01','Tumakuru APMC','Tumakuru',13.3392,77.1010],
  ['KA-KLR-01','Kolar APMC','Kolar',13.1360,78.1330],
  ['KA-CBP-01','Chikkaballapura APMC','Chikkaballapura',13.4355,77.7315],
  ['KA-DVG-01','Davanagere APMC','Davanagere',14.4644,75.9218],
  ['KA-CTG-01','Chitradurga APMC','Chitradurga',14.2251,76.3980],
  ['KA-SMG-01','Shivamogga APMC','Shivamogga',13.9299,75.5681],
  ['KA-DWD-01','Hubballi APMC (Dharwad)','Dharwad',15.3647,75.1240],
  ['KA-BGM-01','Belagavi APMC','Belagavi',15.8497,74.4977],
  ['KA-KLB-01','Kalaburagi APMC','Kalaburagi',17.3297,76.8343],
  ['KA-BJP-01','Vijayapura APMC','Vijayapura',16.8302,75.7100],
  ['KA-RCH-01','Raichur APMC','Raichur',16.2076,77.3463],
  ['KA-BLR-02','Ballari APMC','Ballari',15.1394,76.9214],
  ['KA-KPL-01','Koppal APMC','Koppal',15.3500,76.1500],
  ['KA-BDR-01','Bidar APMC','Bidar',17.9104,77.5199],
  ['KA-DK-01','Mangaluru APMC','Dakshina Kannada',12.9141,74.8560],
  ['KA-CMR-01','Chamarajanagara APMC','Chamarajanagara',11.9236,76.9450],
  ['KA-UDP-01','Udupi APMC','Udupi',13.3409,74.7421]
];
(function seedMarkets() {
  const stmt = db.prepare('INSERT OR IGNORE INTO markets(id,name,district,state,lat,lng,type) VALUES (?,?,?,?,?,?,?)');
  MARKETS.forEach(m => stmt.run(m[0], m[1], m[2], 'Karnataka', m[3], m[4], 'APMC'));
})();
try { prices.seedDemo(); } catch (e) { console.error('demo seed failed', e.message); }

/* ---------- helpers ---------- */
function hashPass(pass) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pass), salt, 64).toString('hex');
  return salt + ':' + hash;
}
function checkPass(pass, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    const h = crypto.scryptSync(String(pass), salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex'));
  } catch (e) { return false; }
}
function token() { return crypto.randomBytes(32).toString('hex'); }
function publicUser(u) {
  if (!u) return null;
  return { id: u.id, mobile: u.mobile, name: u.name, role: u.role, village: u.village, taluk: u.taluk,
    district: u.district, state: u.state, lang: u.lang, lat: u.lat, lng: u.lng, acres: u.acres, created_at: u.created_at };
}
function sessionUser(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || req.headers['x-kp-token'] || '';
  if (!t) return null;
  const s = db.prepare('SELECT user_id FROM sessions WHERE token=? AND expires_at > datetime(\'now\')').get(t);
  if (!s) return null;
  return db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id);
}
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function bodyJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 5e6) reject(new Error('body too large')); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(new Error('invalid JSON')); } });
    req.on('error', reject);
  });
}
function notify(userId, mobile, kind, title, bodyText, channel) {
  const r = db.prepare('INSERT INTO notifications(user_id,mobile,kind,title,body,channel) VALUES (?,?,?,?,?,?)')
    .run(userId || null, mobile || null, kind, title, bodyText, channel || 'inapp');
  return r.lastInsertRowid;
}
function requireRole(req, res, roles) {
  const u = sessionUser(req);
  if (!u) { json(res, 401, { ok: false, error: 'Login required. POST /api/auth/login first.' }); return null; }
  if (roles && !roles.includes(u.role)) { json(res, 403, { ok: false, error: 'This action needs role: ' + roles.join(' or ') }); return null; }
  return u;
}

/* ---------- seed admin from env ---------- */
function seedAdmin() {
  const mobile = (process.env.KP_ADMIN_MOBILE || '').replace(/\D/g, '').slice(-10);
  const pass = process.env.KP_ADMIN_PASSWORD || '';
  if (!mobile || pass.length < 8) return;
  const exists = db.prepare('SELECT id FROM users WHERE mobile=?').get(mobile);
  if (!exists) {
    db.prepare('INSERT INTO users(mobile,name,role,pass_hash) VALUES (?,?,?,?)').run(mobile, 'Administrator', 'admin', hashPass(pass));
    console.log('[seed] admin user created for mobile', mobile);
  }
}
seedAdmin();

/* ---------- daily ETL job ---------- */
let etlRunning = false;
async function runEtl(reason) {
  if (etlRunning) return { ok: false, error: 'ETL already running' };
  etlRunning = true;
  try {
    const r = await prices.fetchDaily(2000);
    console.log('[etl]', reason, JSON.stringify(r));
    return r;
  } finally { etlRunning = false; }
}
if (process.env.KP_AUTO_FETCH === '1') {
  runEtl('startup').catch(e => console.error(e));
  setInterval(() => runEtl('daily-timer').catch(() => {}), 24 * 3600 * 1000).unref?.();
}

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
function serveStatic(req, res, urlPath) {
  let p = urlPath === '/' ? '/index.html' : urlPath;
  p = path.normalize(decodeURIComponent(p)).replace(/^(\.\.[\/\\])+/g, '');
  // never serve server/, data DB, or dotfiles
  if (p.startsWith('server') || p.startsWith('data') || p.split('/').some(s => s.startsWith('.'))) return false;
  const full = path.join(ROOT, p);
  if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return false;
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
  return true;
}

/* ---------- request handling ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname;
  try {
    /* health */
    if (route === '/api/health' && req.method === 'GET') {
      return json(res, 200, { ok: true, service: 'krishiprofit', time: new Date().toISOString(),
        coverage: prices.coverage(), etlKeySet: !!process.env.DATA_GOV_IN_KEY,
        smsProvider: process.env.KP_SMS_PROVIDER || 'none (queue only)' });
    }

    /* auth */
    if (route === '/api/auth/register' && req.method === 'POST') {
      const b = await bodyJson(req);
      const mobile = String(b.mobile || '').replace(/\D/g, '').slice(-10);
      if (mobile.length !== 10) return json(res, 400, { ok: false, error: 'Mobile must be 10 digits.' });
      if (!b.password || String(b.password).length < 6) return json(res, 400, { ok: false, error: 'Password must be at least 6 characters.' });
      const role = ['farmer', 'dealer'].includes(b.role) ? b.role : 'farmer'; // admin only via env/seed
      if (db.prepare('SELECT id FROM users WHERE mobile=?').get(mobile)) return json(res, 409, { ok: false, error: 'This mobile is already registered. Log in instead.' });
      const r = db.prepare(`INSERT INTO users(mobile,name,role,village,taluk,district,state,lang,lat,lng,acres,pass_hash)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(mobile, b.name || '', role, b.village || '', b.taluk || '', b.district || '',
        b.state || 'Karnataka', b.lang || 'en', b.lat || null, b.lng || null, b.acres || null, hashPass(b.password));
      const u = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
      audit(u.id, 'register', 'role=' + role);
      return json(res, 201, { ok: true, user: publicUser(u) });
    }
    if (route === '/api/auth/login' && req.method === 'POST') {
      const b = await bodyJson(req);
      const mobile = String(b.mobile || '').replace(/\D/g, '').slice(-10);
      const u = db.prepare('SELECT * FROM users WHERE mobile=?').get(mobile);
      if (!u || !checkPass(b.password || '', u.pass_hash)) return json(res, 401, { ok: false, error: 'Mobile or password is wrong.' });
      const t = token();
      db.prepare("INSERT INTO sessions(token,user_id,expires_at) VALUES (?,?,datetime('now','+30 days'))").run(t, u.id);
      db.prepare("UPDATE users SET last_login=datetime('now') WHERE id=?").run(u.id);
      audit(u.id, 'login', '');
      return json(res, 200, { ok: true, token: t, user: publicUser(u) });
    }
    if (route === '/api/auth/me' && req.method === 'GET') {
      const u = sessionUser(req);
      return json(res, u ? 200 : 401, u ? { ok: true, user: publicUser(u) } : { ok: false, error: 'Not logged in.' });
    }

    /* markets */
    if (route === '/api/markets' && req.method === 'GET') {
      return json(res, 200, { ok: true, markets: db.prepare('SELECT * FROM markets ORDER BY district,name').all() });
    }

    /* prices */
    if (route === '/api/prices' && req.method === 'GET') {
      const crop = url.searchParams.get('crop') || 'tomato';
      const rows = prices.latestPerMarket(crop);
      return json(res, 200, { ok: true, crop, count: rows.length, rows });
    }
    if (route.startsWith('/api/prices/series') && req.method === 'GET') {
      const crop = url.searchParams.get('crop'), market = url.searchParams.get('market');
      if (!crop || !market) return json(res, 400, { ok: false, error: 'crop and market are required' });
      return json(res, 200, { ok: true, crop, market, rows: prices.seriesFor(crop, market, 90) });
    }
    if (route === '/api/prices/import' && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      const b = await bodyJson(req);
      const rows = Array.isArray(b.rows) ? b.rows : [];
      const stmt = db.prepare(`INSERT INTO price_obs(market_id,market_name,district,state,crop_id,variety,min_price,max_price,modal_price,arrivals_qtl,observed_on,source,source_label,confidence)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(market_id,crop_id,variety,observed_on) DO UPDATE SET modal_price=excluded.modal_price,min_price=excluded.min_price,max_price=excluded.max_price,arrivals_qtl=excluded.arrivals_qtl`);
      let n = 0;
      const txn = transaction(rs => { for (const r of rs) if (r.marketId && r.cropId && r.modalPrice) n += stmt.run(r.marketId, r.marketName || '', r.district || '', r.state || 'Karnataka', r.cropId, r.variety || 'General', r.minPrice || null, r.maxPrice || null, r.modalPrice, r.arrivalsQtl || null, r.observedOn, r.source || 'IMPORT', r.sourceLabel || 'Admin import', r.confidence || 'medium').changes; });
      txn(rows);
      audit(me.id, 'price_import', 'rows=' + n);
      return json(res, 200, { ok: true, imported: n, coverage: prices.coverage() });
    }
    if (route === '/api/prices/fetch' && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      const r = await runEtl('manual-by-' + me.mobile);
      return json(res, r.ok ? 200 : 400, { ok: r.ok, ...r, coverage: prices.coverage() });
    }

    /* prediction — item 7: predict the current market price automatically */
    if (route === '/api/predict' && req.method === 'GET') {
      const crop = url.searchParams.get('crop'), market = url.searchParams.get('market');
      const days = parseInt(url.searchParams.get('days') || '7', 10);
      if (!crop || !market) return json(res, 400, { ok: false, error: 'crop and market are required' });
      const p = prices.predictCrop(crop, market, days);
      if (!p) return json(res, 404, { ok: false, error: 'No price history for this market + crop yet.' });
      return json(res, 200, { ok: true, crop, market, prediction: p });
    }
    if (route === '/api/predict/all' && req.method === 'GET') {
      const crop = url.searchParams.get('crop') || 'tomato';
      const days = parseInt(url.searchParams.get('days') || '7', 10);
      const markets = db.prepare('SELECT id,name,district FROM markets').all();
      const out = markets.map(m => {
        const last = prices.latestFor(crop, m.id);
        const pred = prices.predictCrop(crop, m.id, days);
        return { marketId: m.id, marketName: m.name, district: m.district,
          lastPrice: last ? last.modal_price : null, lastDate: last ? last.observed_on : null, source: last ? last.source : null,
          predicted: pred ? pred.horizon[0].price : null, confidence: pred ? pred.confidence : null };
      }).filter(x => x.lastPrice != null);
      return json(res, 200, { ok: true, crop, days, count: out.length, rows: out });
    }

    /* routing */
    if (route === '/api/route' && req.method === 'POST') {
      const b = await bodyJson(req);
      const from = b.from;
      let to = b.to;
      if (!to && b.toId) to = db.prepare('SELECT lat,lng FROM markets WHERE id=?').get(b.toId);
      if (!from || !to) return json(res, 400, { ok: false, error: 'from {lat,lng} and to {lat,lng} (or toId) are required' });
      return json(res, 200, { ok: true, route: await routing.route(from, to) });
    }
    if (route === '/api/routes' && req.method === 'POST') {
      const b = await bodyJson(req);
      const from = b.from;
      const ids = Array.isArray(b.toIds) ? b.toIds.slice(0, 60) : [];
      if (!from || !ids.length) return json(res, 400, { ok: false, error: 'from and toIds[] are required' });
      const out = {};
      await Promise.all(ids.map(async id => {
        const m = db.prepare('SELECT lat,lng FROM markets WHERE id=?').get(id);
        if (m) out[id] = await routing.route(from, m);
      }));
      return json(res, 200, { ok: true, routes: out });
    }

    /* server-side recommendation: predict + real road + profit (same formula as js/profit.js) */
    if (route === '/api/recommend' && req.method === 'POST') {
      const b = await bodyJson(req);
      const cropId = b.cropId || 'tomato';
      const qtyQtl = Math.max(0.01, (b.qtyKg || 1000) / 100);
      const A = Object.assign({ commissionPct: 1.5, cessPct: 0.5, loadingPerQtl: 15, unloadingPerQtl: 15, wastagePct: 1, miscPerQtl: 5, returnTrip: true }, b.assumptions || {});
      const markets = db.prepare('SELECT * FROM markets').all();
      const results = [];
      await Promise.all(markets.map(async m => {
        const pred = prices.predictCrop(cropId, m.id, Math.max(1, b.horizonDays || 1));
        const last = prices.latestFor(cropId, m.id);
        if (!last) return;
        const priceUsed = pred && pred.samples >= 3 ? pred.horizon[Math.min(pred.horizon.length, Math.max(1, b.horizonDays || 1)) - 1].price : last.modal_price;
        const rt = b.farm ? await routing.route(b.farm, m) : { roadKm: 0, travelMin: null, source: 'no farm point' };
        const trips = Math.max(1, Math.ceil(qtyQtl / (b.capacityQtl || 40)));
        const transport = b.transportOverride > 0 ? b.transportOverride : trips * rt.roadKm * (A.returnTrip ? 2 : 1) * (b.ratePerKm || 22);
        const gross = qtyQtl * priceUsed;
        const costs = transport + qtyQtl * (A.loadingPerQtl + A.unloadingPerQtl) + qtyQtl * A.miscPerQtl
          + gross * (A.commissionPct + A.cessPct + A.wastagePct) / 100;
        results.push({ marketId: m.id, marketName: m.name, district: m.district, distanceKm: rt.roadKm,
          travelMin: rt.travelMin, routeSource: rt.source, lastPrice: last.modal_price,
          predictedPrice: priceUsed, gross: Math.round(gross), costs: Math.round(costs), net: Math.round(gross - costs),
          source: last.source, observedOn: last.observed_on, confidence: pred ? pred.confidence : 'low' });
      }));
      results.sort((x, y) => y.net - x.net || x.distanceKm - y.distanceKm);
      return json(res, 200, { ok: true, cropId, qtyQtl, ranked: results, best: results[0] || null });
    }

    /* SMS */
    if (route === '/api/sms/queue' && req.method === 'POST') {
      const b = await bodyJson(req);
      let bodyText = b.body;
      if (!bodyText && b.kind === 'bestMarket') bodyText = sms.tpl(b.lang || 'en', 'bestMarket', b.marketName || '', b.cropName || '', b.netRounded || '');
      const id = sms.queue(b.mobile, bodyText, b.lang || 'en');
      if (!id) return json(res, 400, { ok: false, error: 'Valid 10-digit mobile and body/kind are required' });
      return json(res, 201, { ok: true, id, queued: db.prepare('SELECT * FROM sms_queue WHERE id=?').get(id) });
    }
    if (route === '/api/sms/list' && req.method === 'GET') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true, rows: db.prepare('SELECT * FROM sms_queue ORDER BY id DESC LIMIT 100').all() });
    }
    if (route.startsWith('/api/sms/send/') && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      const id = parseInt(route.split('/').pop(), 10);
      return json(res, 200, { ok: true, row: await sms.sendQueued(id) });
    }
    if (route === '/api/sms/flush' && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true, sent: await sms.flushQueue(20) });
    }
    /* IVR: voice providers call this; returns JSON script + SSML in the farmer language */
    if (route === '/api/ivr/best' && req.method === 'GET') {
      const crop = url.searchParams.get('crop') || 'tomato';
      const lang = url.searchParams.get('lang') || 'en';
      const preds = prices.latestPerMarket(crop).sort((a, b2) => b2.modal_price - a.modal_price)[0];
      const best = preds ? { marketName: preds.market_name || preds.market_id, cropName: crop, netRounded: preds.modal_price } : null;
      return json(res, 200, { ok: true, programme: sms.ivrScript(lang, best) });
    }

    /* dealers: tenders/bids + farmer disputes */
    if (route === '/api/dealers' && req.method === 'POST') {
      const me = requireRole(req, res, ['dealer', 'admin']); if (!me) return;
      const b = await bodyJson(req);
      const r = db.prepare(`INSERT INTO dealers(user_id,name,mobile,market_id,crop_id,buyer_name,tender_price,qty_qtl,valid_until,note)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(me.id, b.name || me.name || '', b.mobile || me.mobile, b.marketId || null, b.cropId || '',
        b.buyerName || b.name || '', b.tenderPrice || null, b.qtyQtl || null, b.validUntil || null, b.note || '');
      audit(me.id, 'dealer_create', 'dealerId=' + r.lastInsertRowid);
      return json(res, 201, { ok: true, id: r.lastInsertRowid });
    }
    if (route === '/api/dealers' && req.method === 'GET') {
      const crop = url.searchParams.get('crop');
      const rows = crop
        ? db.prepare("SELECT * FROM dealers WHERE status='open' AND crop_id=? ORDER BY created_at DESC LIMIT 200").all(crop)
        : db.prepare("SELECT * FROM dealers WHERE status='open' ORDER BY created_at DESC LIMIT 200").all();
      return json(res, 200, { ok: true, rows });
    }
    if (route.startsWith('/api/dealers/dispute') && req.method === 'POST') {
      const b = await bodyJson(req);
      const r = db.prepare('INSERT INTO disputes(dealer_id,farmer_mobile,farmer_name,market_id,crop_id,amount,details) VALUES (?,?,?,?,?,?,?)')
        .run(b.dealerId || null, b.mobile || '', b.name || '', b.marketId || null, b.cropId || '', b.amount || null, b.details || '');
      // notify the farmer by SMS queue if a mobile was given
      if (b.mobile) sms.queue(b.mobile, sms.tpl('en', 'dealerBid', b.cropId || '', b.amount || ''), b.lang || 'en');
      return json(res, 201, { ok: true, disputeId: r.lastInsertRowid });
    }
    if (route === '/api/dealers/disputes' && req.method === 'GET') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true, rows: db.prepare('SELECT * FROM disputes ORDER BY id DESC LIMIT 200').all() });
    }
    if (route.startsWith('/api/dealers/disputes/') && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      const id = parseInt(route.split('/').pop(), 10);
      const b = await bodyJson(req);
      db.prepare('UPDATE disputes SET status=? WHERE id=?').run(b.status || 'resolved', id);
      audit(me.id, 'dispute_update', 'id=' + id + ' status=' + (b.status || 'resolved'));
      return json(res, 200, { ok: true, row: db.prepare('SELECT * FROM disputes WHERE id=?').get(id) });
    }

    /* admin console data */
    if (route === '/api/admin/overview' && req.method === 'GET') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true,
        users: db.prepare('SELECT role, COUNT(*) n FROM users GROUP BY role').all(),
        coverage: prices.coverage(),
        dealers: db.prepare('SELECT COUNT(*) n FROM dealers').get().n,
        openDisputes: db.prepare("SELECT COUNT(*) n FROM disputes WHERE status='open'").get().n,
        smsQueued: db.prepare("SELECT COUNT(*) n FROM sms_queue WHERE status='queued'").get().n });
    }
    if (route === '/api/admin/users' && req.method === 'GET') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true, rows: db.prepare('SELECT id,mobile,name,role,district,lang,created_at,last_login FROM users ORDER BY id').all() });
    }
    if (route === '/api/admin/audit' && req.method === 'GET') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      return json(res, 200, { ok: true, rows: db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200').all() });
    }
    if (route.startsWith('/api/admin/users/') && req.method === 'POST') {
      const me = requireRole(req, res, ['admin']); if (!me) return;
      const id = parseInt(route.split('/').pop(), 10);
      const b = await bodyJson(req);
      if (!['farmer', 'dealer', 'admin'].includes(b.role)) return json(res, 400, { ok: false, error: 'role must be farmer, dealer or admin' });
      db.prepare('UPDATE users SET role=? WHERE id=?').run(b.role, id);
      audit(me.id, 'user_role', 'userId=' + id + ' role=' + b.role);
      return json(res, 200, { ok: true, user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(id)) });
    }

    if (route.startsWith('/api/')) return json(res, 404, { ok: false, error: 'Unknown API route: ' + route });

    /* static frontend */
    if (req.method === 'GET' && serveStatic(req, res, route)) return;
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { ok: false, error: String(e.message || e) });
  }
});

server.listen(PORT, () => {
  console.log(`KrishiProfit server running at http://localhost:${PORT}`);
  console.log('Frontend + API on one port. API key set:', !!process.env.DATA_GOV_IN_KEY, '| SMS provider:', process.env.KP_SMS_PROVIDER || 'none (queue only)');
  console.log('Daily price job:', process.env.KP_AUTO_FETCH === '1' ? 'ON (startup + every 24h)' : 'OFF (set KP_AUTO_FETCH=1, or POST /api/prices/fetch as admin)');
});
