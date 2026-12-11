/* ============================================================
   live.js — optional live connector for data.gov.in / AGMARKNET
   daily mandi prices.

   Reality check (documented in README):
   - the API needs a personal api-key,
   - it is meant for server-side use; a browser call from a page
     opened with file:// is frequently blocked by CORS.
   Everything is handled explicitly: the panel shows the network
   error verbatim instead of pretending the import worked.
   ============================================================ */
(function (global) {
  'use strict';

  var RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
  var BASE = 'https://api.data.gov.in/resource/' + RESOURCE_ID;

  function buildUrl(apiKey, limit, offset) {
    return BASE + '?api-key=' + encodeURIComponent(apiKey) +
      '&format=json&limit=' + (limit || 500) + '&offset=' + (offset || 0);
  }

  /* Give markets that exist in the district but are not in the local
     registry a home at the district centre, so live rows are usable
     for distance estimates. Marked with type 'Live (district centre)'. */
  function ensureDistrictMarkets(records) {
    var created = 0;
    records.forEach(function (r) {
      var name = r.market, district = r.district, state = r.state || 'Karnataka';
      if (!name) return;
      if (global.Markets.matchMarket(name, district, state)) return;
      var known = null;
      for (var i = 0; i < global.Catalog.DISTRICTS.length; i++) {
        if (global.Catalog.DISTRICTS[i].name.toLowerCase() === String(district || '').toLowerCase()) {
          known = global.Catalog.DISTRICTS[i];
          break;
        }
      }
      if (!known) return;
      global.Markets.addMarket({
        id: 'LIVE-' + String(state + '-' + district + '-' + name).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60),
        name: String(name),
        district: district,
        state: state,
        lat: known.lat,
        lng: known.lng,
        type: 'Live (district centre)'
      });
      created++;
    });
    return created;
  }

  /**
   * fetchPrices(apiKey, { limit, timeoutMs })
   * Resolves with { rows, rejected, createdMarkets, totalFetched } or
   * rejects with an Error carrying a human-readable reason.
   */
  function fetchPrices(apiKey, options) {
    var opts = options || {};
    var limit = Math.min(2000, Math.max(100, opts.limit || 500));
    var url = buildUrl(apiKey, limit, 0);

    if (!apiKey || String(apiKey).trim().length < 10) {
      return Promise.reject(new Error('API key looks empty or too short. Get a key from data.gov.in → My Account → API key.'));
    }
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('This browser has no fetch() support. Use the CSV import instead.'));
    }

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, opts.timeoutMs || 25000);

    return fetch(url, { method: 'GET', signal: controller ? controller.signal : undefined, mode: 'cors' })
      .then(function (res) {
        if (!res.ok) throw new Error('data.gov.in replied HTTP ' + res.status + ' ' + res.statusText + '. Check that the key is active and the quota is not exhausted.');
        return res.json();
      })
      .then(function (json) {
        clearTimeout(timer);
        var records = (json && (json.records || json.data)) || [];
        if (!Array.isArray(records) || !records.length) {
          throw new Error('The response contained no price records (total=' + (json && json.total) + '). The resource may be between daily updates.');
        }
        var created = ensureDistrictMarkets(records);
        var headers = Object.keys(records[0]);
        var parsed = {
          headers: headers,
          records: records.map(function (r, i) {
            var rec = { __row: i + 1 };
            for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) rec[k] = r[k];
            return rec;
          })
        };
        var normed = global.Csv.toObservations(parsed, {
          source: 'LIVE',
          sourceLabel: 'data.gov.in / AGMARKNET',
          confidence: 'high',
          createMarkets: false
        });
        return {
          rows: normed.rows,
          rejected: normed.rejected,
          missingColumns: normed.missingColumns,
          createdMarkets: created,
          totalFetched: records.length
        };
      })
      .catch(function (err) {
        clearTimeout(timer);
        if (err && err.name === 'AbortError') throw new Error('Request timed out after ' + ((opts.timeoutMs || 25000) / 1000) + 's. Try again, or import a CSV.');
        if (err instanceof TypeError) {
          throw new Error('Network/CORS blocked the request from this page (' + err.message + '). Browsers cannot call data.gov.in directly from a local file. Run a small proxy on a server, or download the dataset as CSV and use the import panel.');
        }
        throw err;
      });
  }

  global.LiveSource = {
    RESOURCE_ID: RESOURCE_ID,
    buildUrl: buildUrl,
    fetchPrices: fetchPrices
  };
})(window);
