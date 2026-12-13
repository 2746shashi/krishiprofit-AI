'use strict';
/* db.js — SQLite store via Node's built-in node:sqlite (Node 22+).
   No npm install needed. File: data/krishiprofit.db (git-ignored). */
const fs = require('node:fs');
const path = require('node:path');
let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); }
catch (e) { throw new Error('This server needs Node 22 or newer (built-in SQLite). Your Node version is ' + process.version + '. Install Node 22+ from https://nodejs.org'); }

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.KP_DB || path.join(DATA_DIR, 'krishiprofit.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mobile TEXT UNIQUE NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'farmer',
  village TEXT, taluk TEXT, district TEXT, state TEXT DEFAULT 'Karnataka',
  lang TEXT DEFAULT 'en',
  lat REAL, lng REAL, acres REAL,
  pass_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  last_login TEXT
);
CREATE TABLE IF NOT EXISTS price_obs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  market_id TEXT NOT NULL, market_name TEXT, district TEXT, state TEXT,
  crop_id TEXT NOT NULL, variety TEXT,
  min_price REAL, max_price REAL, modal_price REAL NOT NULL,
  arrivals_qtl REAL, unit TEXT DEFAULT 'INR/quintal',
  observed_on TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'IMPORT',
  source_label TEXT, confidence TEXT DEFAULT 'medium',
  UNIQUE(market_id, crop_id, variety, observed_on)
);
CREATE TABLE IF NOT EXISTS markets (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, district TEXT, state TEXT DEFAULT 'Karnataka',
  lat REAL NOT NULL, lng REAL NOT NULL, type TEXT DEFAULT 'APMC'
);
CREATE TABLE IF NOT EXISTS dealers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL, mobile TEXT, market_id TEXT, crop_id TEXT,
  buyer_name TEXT, tender_price REAL, qty_qtl REAL, valid_until TEXT,
  status TEXT DEFAULT 'open', note TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id), mobile TEXT,
  kind TEXT, title TEXT, body TEXT,
  channel TEXT DEFAULT 'inapp', status TEXT DEFAULT 'new',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS disputes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dealer_id INTEGER REFERENCES dealers(id),
  farmer_mobile TEXT, farmer_name TEXT, market_id TEXT, crop_id TEXT,
  amount REAL, details TEXT, status TEXT DEFAULT 'open',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER, action TEXT, detail TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sms_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mobile TEXT NOT NULL, body TEXT NOT NULL, lang TEXT DEFAULT 'en',
  status TEXT DEFAULT 'queued', provider_ref TEXT, error TEXT,
  created_at TEXT DEFAULT (datetime('now')), sent_at TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now')), expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_price_crop_market ON price_obs(crop_id, market_id, observed_on);
CREATE INDEX IF NOT EXISTS idx_price_date ON price_obs(observed_on);
`);

function audit(userId, action, detail) {
  try { db.prepare('INSERT INTO audit_log(user_id,action,detail) VALUES (?,?,?)').run(userId || null, action, detail || ''); } catch (e) { }
}
// node:sqlite has no .transaction() helper (that is better-sqlite3 API).
// Wrap a function in BEGIN/COMMIT so bulk inserts stay fast and atomic.
function transaction(fn) {
  return function (...args) {
    db.exec('BEGIN');
    try { const r = fn(...args); db.exec('COMMIT'); return r; }
    catch (e) { try { db.exec('ROLLBACK'); } catch (_) { } throw e; }
  };
}
module.exports = { db, audit, DB_PATH, transaction };
