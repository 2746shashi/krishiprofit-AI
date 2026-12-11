/* ============================================================
   markets.js — market registry, price observations and a simple
   trend forecast.

   IMPORTANT: every price produced here by `buildDemo()` is
   SYNTHETIC DEMO DATA generated from a per-crop reference value
   with a seeded random walk. It is labelled source:"DEMO" and
   confidence:"low" everywhere it is displayed. Real prices only
   enter through imported CSV rows or the live connector.
   ============================================================ */
(function (global) {
  'use strict';

  var MARKETS = [
    { id: 'KA-BLR-01', name: 'Bengaluru APMC (Yeshwanthpur)', district: 'Bengaluru Urban', state: 'Karnataka', lat: 13.0284, lng: 77.5540, type: 'APMC' },
    { id: 'KA-BNR-01', name: 'Doddaballapura APMC',           district: 'Bengaluru Rural', state: 'Karnataka', lat: 13.2945, lng: 77.5430, type: 'APMC' },
    { id: 'KA-MYS-01', name: 'Mysuru APMC (Bandipalya)',      district: 'Mysuru', state: 'Karnataka', lat: 12.3085, lng: 76.6450, type: 'APMC' },
    { id: 'KA-MDY-01', name: 'Mandya APMC',                   district: 'Mandya', state: 'Karnataka', lat: 12.5220, lng: 76.8950, type: 'APMC' },
    { id: 'KA-HSN-01', name: 'Hassan APMC',                   district: 'Hassan', state: 'Karnataka', lat: 13.0068, lng: 76.0996, type: 'APMC' },
    { id: 'KA-TMK-01', name: 'Tumakuru APMC',                 district: 'Tumakuru', state: 'Karnataka', lat: 13.3392, lng: 77.1010, type: 'APMC' },
    { id: 'KA-KLR-01', name: 'Kolar APMC',                    district: 'Kolar', state: 'Karnataka', lat: 13.1360, lng: 78.1330, type: 'APMC' },
    { id: 'KA-CBP-01', name: 'Chikkaballapura APMC',          district: 'Chikkaballapura', state: 'Karnataka', lat: 13.4355, lng: 77.7315, type: 'APMC' },
    { id: 'KA-DVG-01', name: 'Davanagere APMC',               district: 'Davanagere', state: 'Karnataka', lat: 14.4644, lng: 75.9218, type: 'APMC' },
    { id: 'KA-CTG-01', name: 'Chitradurga APMC',              district: 'Chitradurga', state: 'Karnataka', lat: 14.2251, lng: 76.3980, type: 'APMC' },
    { id: 'KA-SMG-01', name: 'Shivamogga APMC',               district: 'Shivamogga', state: 'Karnataka', lat: 13.9299, lng: 75.5681, type: 'APMC' },
    { id: 'KA-DWD-01', name: 'Hubballi APMC (Dharwad)',       district: 'Dharwad', state: 'Karnataka', lat: 15.3647, lng: 75.1240, type: 'APMC' },
    { id: 'KA-BGM-01', name: 'Belagavi APMC',                 district: 'Belagavi', state: 'Karnataka', lat: 15.8497, lng: 74.4977, type: 'APMC' },
    { id: 'KA-KLB-01', name: 'Kalaburagi APMC',               district: 'Kalaburagi', state: 'Karnataka', lat: 17.3297, lng: 76.8343, type: 'APMC' },
    { id: 'KA-BJP-01', name: 'Vijayapura APMC',               district: 'Vijayapura', state: 'Karnataka', lat: 16.8302, lng: 75.7100, type: 'APMC' },
    { id: 'KA-RCH-01', name: 'Raichur APMC',                  district: 'Raichur', state: 'Karnataka', lat: 16.2076, lng: 77.3463, type: 'APMC' },
    { id: 'KA-BLR-02', name: 'Ballari APMC',                  district: 'Ballari', state: 'Karnataka', lat: 15.1394, lng: 76.9214, type: 'APMC' },
    { id: 'KA-KPL-01', name: 'Koppal APMC',                   district: 'Koppal', state: 'Karnataka', lat: 15.3500, lng: 76.1500, type: 'APMC' },
    { id: 'KA-BDR-01', name: 'Bidar APMC',                    district: 'Bidar', state: 'Karnataka', lat: 17.9104, lng: 77.5199, type: 'APMC' },
    { id: 'KA-DK-01',  name: 'Mangaluru APMC',                district: 'Dakshina Kannada', state: 'Karnataka', lat: 12.9141, lng: 74.8560, type: 'APMC' },
    { id: 'KA-CMR-01', name: 'Chamarajanagara APMC',          district: 'Chamarajanagara', state: 'Karnataka', lat: 11.9236, lng: 76.9450, type: 'APMC' },
    { id: 'KA-UDP-01', name: 'Udupi APMC',                    district: 'Udupi', state: 'Karnataka', lat: 13.3409, lng: 74.7421, type: 'APMC' }
  ];

  var HISTORY_DAYS = 7;
  var marketById = {};
  var marketByName = {};
  MARKETS.forEach(function (m) {
    marketById[m.id] = m;
    marketByName[norm(m.name)] = m;
  });

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function keyNorm(s) {
    return norm(s).replace(/[^a-z0-9]/g, '');
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function isoDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }
  function daysBetween(isoA, isoB) {
    var a = Date.parse(isoA + 'T00:00:00');
    var b = Date.parse(isoB + 'T00:00:00');
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  }

  /* ---- deterministic pseudo-random per market+crop seed ---- */
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- synthetic DEMO observations ---- */
  var demoRows = [];
  (function buildDemo() {
    var crops = global.Catalog ? global.Catalog.CROPS : [];
    var today = new Date();
    crops.forEach(function (crop) {
      var variety = crop.varieties[0][0];
      var vFactor = crop.varieties[0][1];
      MARKETS.forEach(function (m) {
        var r = rng(hashStr(m.id + '|' + crop.id));
        var marketFactor = 0.86 + r() * 0.34;          // market-to-market spread
        var dayTrend = (r() - 0.42) * 0.011;           // -0.46% .. +0.64% per day
        var noiseScale = 0.012 + r() * 0.02;
        var arrivalsBase = 80 + r() * 900;
        var drift = 0;
        for (var d = HISTORY_DAYS - 1; d >= 0; d--) {
          var day = new Date(today.getTime());
          day.setDate(day.getDate() - d);
          var offset = HISTORY_DAYS - 1 - d;
          drift += dayTrend + (r() - 0.5) * noiseScale;
          var modal = Math.max(50, Math.round(crop.demoBase * marketFactor * vFactor * (1 + drift)));
          var spread = Math.round(modal * (0.05 + r() * 0.09));
          demoRows.push({
            id: 'D|' + m.id + '|' + crop.id + '|' + isoDate(day),
            marketId: m.id,
            cropId: crop.id,
            variety: variety,
            minPrice: Math.max(1, modal - spread),
            maxPrice: modal + spread,
            modalPrice: modal,
            unit: 'INR/quintal',
            arrivalsQtl: Math.round(arrivalsBase * (0.7 + r() * 0.6)),
            observedOn: isoDate(day),
            source: 'DEMO',
            sourceLabel: 'Synthetic demo sample',
            confidence: 'low',
            seq: offset
          });
        }
      });
    });
  })();

  var importedRows = [];

  function allObservations() {
    if (!importedRows.length) return demoRows;
    var out = demoRows.slice();
    var keys = {};
    for (var i = 0; i < importedRows.length; i++) {
      var r = importedRows[i];
      keys[r.marketId + '|' + r.cropId + '|' + r.observedOn] = true;
    }
    out = out.filter(function (d) { return !keys[d.marketId + '|' + d.cropId + '|' + d.observedOn]; });
    return out.concat(importedRows);
  }

  function byDate(a, b) { return a.observedOn < b.observedOn ? -1 : a.observedOn > b.observedOn ? 1 : 0; }

  function demoFor(cropId, marketId) {
    return demoRows.filter(function (r) {
      return r.cropId === cropId && (!marketId || r.marketId === marketId);
    }).sort(byDate);
  }

  function importedFor(cropId, marketId) {
    return importedRows.filter(function (r) {
      return r.cropId === cropId && (!marketId || r.marketId === marketId);
    }).sort(byDate);
  }

  /* Series for analysis. If real (imported/live) observations exist for
     this market+crop they are authoritative and the synthetic series is
     dropped; demo values are only a stand-in when nothing real exists. */
  function observationsFor(cropId, marketId) {
    var real = importedFor(cropId, marketId);
    if (real.length) return real;
    return demoFor(cropId, marketId);
  }

  function latest(cropId, marketId) {
    var rows = observationsFor(cropId, marketId);
    return rows.length ? rows[rows.length - 1] : null;
  }

  /* Latest price per market for the price board: imported beats demo. */
  function latestPerMarket(cropId) {
    var map = {};
    demoFor(cropId).forEach(function (r) {
      if (!map[r.marketId] || r.observedOn > map[r.marketId].observedOn) map[r.marketId] = r;
    });
    importedFor(cropId).forEach(function (r) {
      if (!map[r.marketId] || map[r.marketId].source === 'DEMO' || r.observedOn > map[r.marketId].observedOn) map[r.marketId] = r;
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  }

  /* Simple least-squares trend on the most recent observations. */
  function forecast(cropId, marketId, horizonDays) {
    var history = observationsFor(cropId, marketId).slice(-8);
    var start = (horizonDays && horizonDays > 0) ? horizonDays : 0;
    if (!history.length) return null;

    var last = history[history.length - 1];
    var n = history.length;
    var sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (var i = 0; i < n; i++) {
      var x = i;
      var y = history[i].modalPrice;
      sumX += x; sumY += y; sumXY += x * y; sumXX += x * x;
    }
    var denom = n * sumXX - sumX * sumX;
    var slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    var intercept = (sumY - slope * sumX) / n;

    var ssTot = 0, ssRes = 0;
    var meanY = sumY / n;
    for (var j = 0; j < n; j++) {
      var fit = intercept + slope * j;
      ssTot += Math.pow(history[j].modalPrice - meanY, 2);
      ssRes += Math.pow(history[j].modalPrice - fit, 2);
    }
    var r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

    var predicted = last.modalPrice + slope * start;
    var cap = last.modalPrice * 0.12;
    predicted = Math.max(last.modalPrice - cap, Math.min(last.modalPrice + cap, predicted));
    predicted = Math.round(predicted);

    var staleDays = daysBetween(last.observedOn, todayIso());
    return {
      last: last,
      lastPrice: last.modalPrice,
      predictedPrice: predicted,
      trendPerDay: Math.round(slope),
      trendPctPerDay: last.modalPrice ? +(slope / last.modalPrice * 100).toFixed(2) : 0,
      r2: +r2.toFixed(2),
      samples: n,
      staleDays: staleDays == null ? 0 : staleDays,
      horizonDays: start
    };
  }

  function matchMarket(name, district, state) {
    if (!name) return null;
    var direct = marketByName[norm(name)];
    if (direct) return direct;
    var kn = keyNorm(name);
    var candidates = MARKETS.filter(function (m) {
      if (m.state.toLowerCase() !== String(state || m.state).toLowerCase()) return false;
      var mk = keyNorm(m.name);
      return mk === kn || mk.indexOf(kn) === 0 || kn.indexOf(mk) === 0;
    });
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1 && district) {
      var dn = keyNorm(district);
      for (var i = 0; i < candidates.length; i++) {
        if (keyNorm(candidates[i].district) === dn) return candidates[i];
      }
    }
    return null;
  }

  function addMarket(m) {
    if (!m || !m.id) return null;
    if (marketById[m.id]) return marketById[m.id];
    MARKETS.push(m);
    marketById[m.id] = m;
    marketByName[norm(m.name)] = m;
    return m;
  }

  function setImported(rows) {
    importedRows = Array.isArray(rows) ? rows.slice() : [];
  }
  function addImported(rows) {
    if (!Array.isArray(rows) || !rows.length) return 0;
    importedRows = importedRows.concat(rows);
    return rows.length;
  }
  function clearImported() { importedRows = []; }
  function importedCount() { return importedRows.length; }

  function coverage() {
    var obs = allObservations();
    var markets = {}, crops = {}, sources = {};
    var lastDate = '';
    obs.forEach(function (r) {
      markets[r.marketId] = true;
      crops[r.cropId] = true;
      var src = r.source || 'DEMO';
      sources[src] = (sources[src] || 0) + 1;
      if (r.observedOn > lastDate) lastDate = r.observedOn;
    });
    return {
      markets: Object.keys(markets).length,
      crops: Object.keys(crops).length,
      records: obs.length,
      lastDate: lastDate,
      sources: sources,
      importedRecords: importedRows.length,
      demoRecords: obs.length - importedRows.length
    };
  }

  global.Markets = {
    MARKETS: MARKETS,
    byId: function (id) { return marketById[id] || null; },
    all: function () { return MARKETS.slice(); },
    matchMarket: matchMarket,
    addMarket: addMarket,
    allObservations: allObservations,
    observationsFor: observationsFor,
    latest: latest,
    latestPerMarket: latestPerMarket,
    forecast: forecast,
    setImported: setImported,
    addImported: addImported,
    clearImported: clearImported,
    importedCount: importedCount,
    coverage: coverage,
    todayIso: todayIso,
    daysBetween: daysBetween,
    isoDate: isoDate
  };
})(window);
