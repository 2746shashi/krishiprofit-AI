/* ============================================================
   server.js — frontend client for the KrishiProfit backend.
   Active only when the page is served over http(s) by the backend
   (node server/server.js). On file:// it stays inert and the app
   keeps working fully offline with demo data, exactly as before.
   ============================================================ */
(function (global) {
  'use strict';

  var enabled = (global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:'));

  function api(p, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var tok = (global.Store && global.Store.getToken) ? global.Store.getToken() : null;
    if (tok) headers.Authorization = 'Bearer ' + tok;
    return fetch(p, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'HTTP ' + r.status }; })
        .then(function (j) { if (j && r.ok === false && j.ok === undefined) j.ok = false; return j; });
    });
  }

  var syncedIds = {};
  function mapRow(r) {
    return {
      id: 'S|' + r.market_id + '|' + r.crop_id + '|' + r.observed_on,
      marketId: r.market_id, cropId: r.crop_id, variety: r.variety || 'General',
      minPrice: r.min_price, maxPrice: r.max_price, modalPrice: r.modal_price,
      arrivalsQtl: r.arrivals_qtl, observedOn: r.observed_on,
      source: r.source, sourceLabel: r.source_label, confidence: r.confidence,
      unit: r.unit || 'INR/quintal'
    };
  }

  /* Pull real (non-demo) server rows for a crop into the local engine.
     Returns crossed promise resolving with the health/coverage json. */
  function syncPrices(cropId) {
    return api('/api/prices?crop=' + encodeURIComponent(cropId)).then(function (j) {
      if (!j || !j.ok) return j;
      var fresh = [];
      (j.rows || []).forEach(function (r) {
        if (r.source === 'DEMO') return;
        var row = mapRow(r);
        if (!syncedIds[row.id]) { syncedIds[row.id] = 1; fresh.push(row); }
      });
      if (fresh.length && global.Markets) global.Markets.addImported(fresh);
      return j;
    });
  }

  global.KPServer = {
    available: enabled,
    health: function () { return api('/api/health'); },
    syncPrices: syncPrices,
    predict: function (crop, market, days) {
      return api('/api/predict?crop=' + encodeURIComponent(crop) + '&market=' + encodeURIComponent(market) + '&days=' + (days || 7));
    },
    routes: function (farm, ids) {
      return api('/api/routes', { method: 'POST', body: { from: farm, toIds: ids } })
        .then(function (j) { return j && j.ok ? j.routes : {}; });
    },
    recommend: function (payload) { return api('/api/recommend', { method: 'POST', body: payload }); },
    register: function (b) { return api('/api/auth/register', { method: 'POST', body: b }); },
    login: function (mobile, password) {
      return api('/api/auth/login', { method: 'POST', body: { mobile: mobile, password: password } }).then(function (j) {
        if (j && j.ok && j.token && global.Store) { global.Store.saveToken(j.token); global.Store.saveUser(j.user); }
        return j;
      });
    },
    logout: function () { if (global.Store && global.Store.clearSession) global.Store.clearSession(); },
    me: function () { return api('/api/auth/me'); },
    dealers: function (crop) { return api('/api/dealers' + (crop ? '?crop=' + encodeURIComponent(crop) : '')); },
    createDealer: function (b) { return api('/api/dealers', { method: 'POST', body: b }); },
    dispute: function (b) { return api('/api/dealers/dispute', { method: 'POST', body: b }); },
    disputes: function () { return api('/api/dealers/disputes'); },
    queueSms: function (b) { return api('/api/sms/queue', { method: 'POST', body: b }); },
    fetchPricesLive: function () { return api('/api/prices/fetch', { method: 'POST', body: {} }); },
    adminOverview: function () { return api('/api/admin/overview'); },
    flushSms: function () { return api('/api/sms/flush', { method: 'POST', body: {} }); }
  };
})(window);
