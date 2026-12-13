'use strict';
/* sms.js — SMS queue + provider hooks.
   Providers (env): MSG91 (MSG91_AUTHKEY, MSG91_SENDER), Twilio (TWILIO_*), or none.
   With no provider configured messages stay queued and are visible in the
   admin console — the system never pretends an SMS was sent. */
const { db } = require('./db');

const templates = {
  en: {
    bestMarket: (m, c, net) => `KrishiProfit: Best market for ${c} is ${m}. Est. net profit Rs ${net}. Check the app for full details.`,
    priceAlert: (c, m, p) => `KrishiProfit: ${c} at ${m} is now Rs ${p}/quintal.`,
    dealerBid: (c, p) => `KrishiProfit: A dealer offered Rs ${p}/quintal for your ${c}. Open the app to accept or dispute.`
  },
  kn: {
    bestMarket: (m, c, net) => `ಕೃಷಿಪ್ರಾಫಿಟ್: ${c} ಗೆ ಉತ್ತಮ ಮಂಡಿ ${m}. ಅಂದಾಜು ನಿವ್ವಳ ಲಾಭ ರೂ ${net}.`,
    priceAlert: (c, m, p) => `ಕೃಷಿಪ್ರಾಫಿಟ್: ${m} ನಲ್ಲಿ ${c} ಈಗ ರೂ ${p}/ಕ್ವಿಂಟಾಲ್.`,
    dealerBid: (c, p) => `ಕೃಷಿಪ್ರಾಫಿಟ್: ವ್ಯಾಪಾರಿ ನಿಮ್ಮ ${c} ಗೆ ರೂ ${p}/ಕ್ವಿಂಟಾಲ್ ನೀಡಿದ್ದಾರೆ.`
  },
  hi: {
    bestMarket: (m, c, net) => `KrishiProfit: ${c} के लिए सबसे अच्छी मंडी ${m} है। अनुमानित शुद्ध मुनाफ़ा रु ${net}।`,
    priceAlert: (c, m, p) => `KrishiProfit: ${m} में ${c} अब रु ${p}/क्विंटल है।`,
    dealerBid: (c, p) => `KrishiProfit: एक व्यापारी ने आपकी ${c} के लिए रु ${p}/क्विंटल दिया है।`
  }
};
function tpl(lang, kind, ...args) {
  const d = templates[lang] || templates.en;
  const f = d[kind] || templates.en[kind];
  return f ? f(...args) : kind;
}
function queue(mobile, body, lang) {
  if (!mobile) return null;
  const mob = String(mobile).replace(/\D/g, '').slice(-10);
  if (mob.length !== 10) return null;
  const r = db.prepare('INSERT INTO sms_queue(mobile,body,lang) VALUES (?,?,?)').run(mob, body, lang || 'en');
  return r.lastInsertRowid;
}
async function sendQueued(id) {
  const row = db.prepare('SELECT * FROM sms_queue WHERE id=?').get(id);
  if (!row || row.status === 'sent') return row;
  const provider = (process.env.KP_SMS_PROVIDER || '').toLowerCase();
  try {
    if (provider === 'msg91' && process.env.MSG91_AUTHKEY) {
      const res = await fetch('https://api.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authkey: process.env.MSG91_AUTHKEY },
        body: JSON.stringify({ flow_id: process.env.MSG91_FLOW_ID || '', sender: process.env.MSG91_SENDER || 'KRISHI', mobiles: '91' + row.mobile, message: row.body })
      });
      if (!res.ok) throw new Error('MSG91 HTTP ' + res.status);
      const ref = await res.text();
      db.prepare("UPDATE sms_queue SET status='sent', provider_ref=?, sent_at=datetime('now') WHERE id=?").run(ref.slice(0, 120), id);
    } else if (provider === 'twilio' && process.env.TWILIO_SID) {
      const auth = Buffer.from(process.env.TWILIO_SID + ':' + process.env.TWILIO_TOKEN).toString('base64');
      const form = new URLSearchParams({ To: '+91' + row.mobile, From: process.env.TWILIO_FROM || '', Body: row.body });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_SID}/Messages.json`,
        { method: 'POST', headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
      if (!res.ok) throw new Error('Twilio HTTP ' + res.status);
      const j = await res.json();
      db.prepare("UPDATE sms_queue SET status='sent', provider_ref=?, sent_at=datetime('now') WHERE id=?").run(j.sid || '', id);
    } else {
      return { ...row, status: 'queued', note: 'No SMS provider configured (set KP_SMS_PROVIDER). Message is queued only.' };
    }
  } catch (e) {
    db.prepare('UPDATE sms_queue SET status=lower(?), error=? WHERE id=?').run('failed', String(e.message || e).slice(0, 200), id);
    return { ...row, status: 'failed', error: String(e.message || e) };
  }
  return db.prepare('SELECT * FROM sms_queue WHERE id=?').get(id);
}
async function flushQueue(limit) {
  const rows = db.prepare("SELECT id FROM sms_queue WHERE status='queued' ORDER BY id LIMIT ?").all(Math.min(100, limit || 20));
  const out = [];
  for (const r of rows) out.push(await sendQueued(r.id));
  return out;
}
/* IVR webhook payload helper: JSON/text for a voice provider (Exotel/Twilio). */
function ivrScript(lang, best) {
  const L = lang === 'kn' ? 'kn' : lang === 'hi' ? 'hi' : 'en';
  if (!best) return { lang: L, text: 'No recommendation available. Please try again later.' };
  return {
    lang: L,
    text: tpl(L, 'bestMarket', best.marketName, best.cropName, best.netRounded),
    ssml: `<speak><lang xml:lang="${L === 'kn' ? 'kn-IN' : L === 'hi' ? 'hi-IN' : 'en-IN'}">${tpl(L, 'bestMarket', best.marketName, best.cropName, best.netRounded)}</lang></speak>`
  };
}
module.exports = { queue, sendQueued, flushQueue, tpl, templates, ivrScript };
