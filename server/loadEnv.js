'use strict';
/* Tiny .env loader (Node built-in, no dependency). Load BEFORE server.js
   via: node -r ./server/loadEnv.js server/server.js  — or require it first. */
const fs = require('node:fs');
const path = require('node:path');
function load(file) {
  const p = file || path.join(__dirname, '..', '.env');
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([\w.]+)\s*=\s*(.*)?\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const key = m[1];
    let val = (m[2] || '').trim();
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
load();
module.exports = { load };
