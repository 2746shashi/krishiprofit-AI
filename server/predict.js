'use strict';
/* predict.js — price prediction engine.
   Method: recency-weighted linear trend + day-of-week seasonal index
   + arrival-volume effect, blended with the last known price.
   This is a statistical baseline, not a guarantee. It never invents
   a price when there is no history: it returns null then. */

function round(n) { return Math.round(n); }

function predict(series, opts) {
  opts = opts || {};
  var horizonDays = Math.max(1, Math.min(30, opts.days || 7));
  var rows = (series || []).filter(function (r) { return r && isFinite(r.modalPrice) && r.observedOn; })
    .sort(function (a, b) { return a.observedOn < b.observedOn ? -1 : 1; });
  if (!rows.length) return null;
  if (rows.length === 1) {
    var p = rows[0].modalPrice;
    var out1 = [];
    for (var d1 = 1; d1 <= horizonDays; d1++) out1.push({ daysAhead: d1, price: p, low: p, high: p });
    return { lastPrice: p, lastDate: rows[0].observedOn, samples: 1, trendPctPerDay: 0, r2: 0,
      confidence: 'low', method: 'single observation — no trend possible', horizon: out1 };
  }

  var use = rows.slice(-30);
  var n = use.length;

  /* weighted least squares, newer rows weigh more */
  var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  use.forEach(function (r, i) {
    var w = 0.7 + (i / Math.max(1, n - 1)) * 0.9; // 0.7 .. 1.6
    var y = r.modalPrice;
    sw += w; sx += w * i; sy += w * y; sxx += w * i * i; sxy += w * i * y;
  });
  var denom = sw * sxx - sx * sx;
  var slope = denom === 0 ? 0 : (sw * sxy - sx * sy) / denom;
  var intercept = (sy - slope * sx) / sw;

  var meanY = sy / sw, ssTot = 0, ssRes = 0;
  use.forEach(function (r, i) {
    var fit = intercept + slope * i;
    ssTot += Math.pow(r.modalPrice - meanY, 2);
    ssRes += Math.pow(r.modalPrice - fit, 2);
  });
  var r2 = ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot);

  /* day-of-week seasonal index (needs >= 14 samples) */
  var dowSum = [0, 0, 0, 0, 0, 0, 0], dowCount = [0, 0, 0, 0, 0, 0, 0];
  if (n >= 14) {
    use.forEach(function (r) {
      var dt = new Date(r.observedOn + 'T00:00:00');
      if (isNaN(dt)) return;
      var dow = dt.getDay();
      dowSum[dow] += r.modalPrice; dowCount[dow]++;
    });
  }
  var dowIndex = [1, 1, 1, 1, 1, 1, 1];
  if (n >= 14) for (var k = 0; k < 7; k++) if (dowCount[k] >= 2) dowIndex[k] = (dowSum[k] / dowCount[k]) / meanY;

  /* arrival effect: more arrivals -> lower price (simple correlation sign) */
  var arrEffect = 0;
  var paired = use.filter(function (r) { return isFinite(r.arrivalsQtl) && r.arrivalsQtl > 0; });
  if (paired.length >= 7) {
    var ma = paired.reduce(function (s, r) { return s + r.arrivalsQtl; }, 0) / paired.length;
    var mp = paired.reduce(function (s, r) { return s + r.modalPrice; }, 0) / paired.length;
    var cov = 0, va = 0;
    paired.forEach(function (r) { cov += (r.arrivalsQtl - ma) * (r.modalPrice - mp); va += Math.pow(r.arrivalsQtl - ma, 2); });
    if (va > 0) {
      var corr = cov / Math.sqrt(va * paired.reduce(function (s, r) { return s + Math.pow(r.modalPrice - mp, 2); }, 0) || 1);
      arrEffect = Math.max(-0.02, Math.min(0.02, -corr * 0.03)); // -2%..+2% per day max, sign inverted
    }
  }

  /* volatility for the confidence band */
  var resid = [];
  use.forEach(function (r, i) { resid.push(Math.abs(r.modalPrice - (intercept + slope * i))); });
  resid.sort(function (a, b) { return a - b; });
  var mad = resid[Math.floor(resid.length / 2)] || 0;
  var last = rows[rows.length - 1];
  var lastDate = new Date(last.observedOn + 'T00:00:00');
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var staleDays = isNaN(lastDate) ? 0 : Math.max(0, Math.round((today - lastDate) / 86400000));

  var horizon = [];
  for (var d = 1; d <= horizonDays; d++) {
    var futureIdx = (n - 1) + d + staleDays;
    var trend = intercept + slope * futureIdx;
    var target = new Date(today.getTime() + d * 86400000);
    var seasonal = dowIndex[target.getDay()];
    var blended = last.modalPrice * 0.45 + trend * 0.40 + (meanY * seasonal) * 0.15;
    blended *= (1 + arrEffect * Math.min(d, 5));
    var cap = last.modalPrice * 0.25; // never predict beyond +-25%
    blended = Math.max(last.modalPrice - cap, Math.min(last.modalPrice + cap, blended));
    var band = Math.max(mad * 1.5, last.modalPrice * 0.03) * Math.sqrt(d);
    horizon.push({ daysAhead: d, date: target.toISOString().slice(0, 10),
      price: round(blended), low: round(blended - band), high: round(blended + band) });
  }

  var confidence = (n >= 14 && r2 > 0.35 && staleDays <= 3) ? 'high'
    : (n >= 7 && staleDays <= 7) ? 'medium' : 'low';

  return {
    lastPrice: last.modalPrice, lastDate: last.observedOn, samples: n,
    trendPerDay: round(slope),
    trendPctPerDay: last.modalPrice ? +(slope / last.modalPrice * 100).toFixed(2) : 0,
    r2: +r2.toFixed(2), staleDays: staleDays, confidence: confidence,
    method: 'weighted-trend + day-of-week seasonal + arrivals effect (statistical baseline)',
    horizon: horizon
  };
}

module.exports = { predict: predict };
