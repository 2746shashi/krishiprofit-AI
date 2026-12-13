/* ============================================================
   app.js — UI wiring for KrishiProfit AI.
   Vanilla DOM, no framework, no build step. All data stays local.
   ============================================================ */
(function (global) {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, vars) { return global.I18N.t(k, vars); };

  var state = {
    view: 'dashboard',
    result: null,
    lastPayload: null,
    selectedMarketId: null,
    cropForPrices: null,
    serverOnline: false
  };

  /* ---------------- formatting ---------------- */
  function fmt(n) {
    if (n == null || !isFinite(n)) return '—';
    var v = Math.round(n);
    try { return v.toLocaleString('en-IN'); } catch (e) {
      return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
  }
  function money(n) { return n == null || !isFinite(n) ? '—' : '₹' + fmt(n); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function minutesLabel(min) {
    if (min == null || !isFinite(min)) return '—';
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }
  function todayIso() { return global.Markets.todayIso(); }

  function toast(msg) {
    var old = document.querySelector('.toast');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ---------------- selects ---------------- */
  function cropLabel(crop) {
    var lang = global.I18N.getLang();
    if (lang === 'kn' && crop.nameKn) return crop.nameKn + ' · ' + crop.name;
    if (lang === 'hi' && crop.nameHi) return crop.nameHi + ' · ' + crop.name;
    return crop.name;
  }

  function fillCropSelects() {
    var sell = $('cropSelect');
    var pf = $('priceCropFilter');
    var previousSell = sell.value;
    var previousPf = pf.value || state.cropForPrices;

    var opts = global.Catalog.CROPS.map(function (c) {
      return '<option value="' + c.id + '">' + esc(cropLabel(c)) + '</option>';
    }).join('');
    sell.innerHTML = opts;
    pf.innerHTML = opts;

    if (previousSell) sell.value = previousSell;
    if (previousPf) pf.value = previousPf;
    if (!sell.value) sell.value = global.Catalog.CROPS[0].id;
    if (!pf.value) pf.value = sell.value;

    fillVarieties();
  }

  function fillVarieties() {
    var crop = global.Catalog.getCrop($('cropSelect').value);
    var sel = $('varietySelect');
    if (!crop) { sel.innerHTML = ''; return; }
    sel.innerHTML = crop.varieties.map(function (v) {
      return '<option value="' + esc(v[0]) + '">' + esc(v[0]) + '</option>';
    }).join('');
  }

  function fillDistricts() {
    var html = global.Catalog.DISTRICTS.map(function (d) {
      return '<option value="' + esc(d.name) + '">' + esc(d.name) + '</option>';
    }).join('');
    $('districtSelect').innerHTML = html;
    $('pfDistrict').innerHTML = '<option value="">—</option>' + html;
  }

  function fillVehicles() {
    $('vehicleSelect').innerHTML = global.Catalog.VEHICLES.map(function (v) {
      return '<option value="' + v.id + '">' + esc(v.name) + ' — ' + v.capacityQtl + ' qtl, ₹' + v.ratePerKm + '/km</option>';
    }).join('');
    /* a tractor trolley is the realistic default for most smallholders */
    $('vehicleSelect').value = 'tractor';
  }

  /* ---------------- dashboard ---------------- */
  function renderDashboard() {
    var profile = global.Store.getProfile();
    var cov = global.Markets.coverage();
    var greeting = t('dash.title') + (profile && profile.name ? ', ' + profile.name.split(' ')[0] : '');
    var h = $('dashTitle');
    if (h) h.textContent = greeting;

    $('dashStats').innerHTML = [
      stat(t('js.marketsTracked'), fmt(cov.markets), 'regulated mandis with coordinates'),
      stat(t('js.cropsTracked'), fmt(cov.crops), 'crop × market price series'),
      stat(t('js.priceRecords'), fmt(cov.records), cov.importedRecords ? fmt(cov.importedRecords) + ' rows are yours' : 'demo data only'),
      stat(t('js.lastUpdate'), cov.lastDate || '—', cov.importedRecords ? 'includes your imported data' : 'regenerated each day')
    ].join('');

    var last = global.Store.getLastRec();
    var card = $('lastRecCard');
    if (!last) { card.hidden = true; }
    else {
      card.hidden = false;
      $('lastRecWhen').textContent = last.when || '';
      var body = '';
      if (!last.ranked || !last.ranked.length) {
        body = '<p class="muted">' + esc(last.error || t('js.noData')) + '</p>';
      } else {
        var b = last.ranked[0];
        body = '<div class="best-head">' +
          '<div>' +
            '<div class="best-eyebrow">' + esc(t('js.bestEybrow')) + '</div>' +
            '<div class="best-market">' + esc(b.market.name) + '</div>' +
            '<div class="best-meta">' + esc(last.cropName) + ' · ' + esc(b.grade) + ' · ' + fmt(last.qtyKg / 100) + ' qtl · ' + b.distanceKm + ' km</div>' +
          '</div>' +
          '<div class="best-net">' +
            '<div class="label">' + esc(t('js.netProfit')) + '</div>' +
            '<div class="value">' + money(b.net) + '</div>' +
            '<div class="muted small">' + money(b.netPerQtl) + ' ' + esc(t('js.perQuintal')) + '</div>' +
          '</div>' +
        '</div>';
      }
      $('lastRecBody').innerHTML = body;
    }
  }

  function stat(label, value, sub) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' +
      esc(value) + '</div><div class="stat-sub">' + esc(sub || '') + '</div></div>';
  }

  /* ---------------- sell form ---------------- */
  function readAssumptions() {
    var base = global.Store.getAssumptions() || {};
    var merged = global.Profit.mergeAssumptions(base);
    var a = {
      commissionPct: numOr($('optCommission').value, merged.commissionPct),
      cessPct: numOr($('optCess').value, merged.cessPct),
      loadingPerQtl: numOr($('optLoading').value, merged.loadingPerQtl),
      unloadingPerQtl: numOr($('optUnloading').value, merged.unloadingPerQtl),
      wastagePct: numOr($('optWastage').value, merged.wastagePct),
      miscPerQtl: numOr($('optMisc').value, merged.miscPerQtl),
      returnTrip: $('optReturn').checked,
      roadFactor: merged.roadFactor,
      speedKmh: merged.speedKmh
    };
    return a;
  }

  function numOr(v, fallback) {
    var n = Number(v);
    return (v !== '' && v != null && isFinite(n)) ? n : fallback;
  }

  function fillAssumptionInputs() {
    var a = global.Profit.mergeAssumptions(global.Store.getAssumptions());
    $('optCommission').value = a.commissionPct;
    $('optCess').value = a.cessPct;
    $('optLoading').value = a.loadingPerQtl;
    $('optUnloading').value = a.unloadingPerQtl;
    $('optWastage').value = a.wastagePct;
    $('optMisc').value = a.miscPerQtl;
    $('optReturn').checked = !!a.returnTrip;
  }

  function farmPoint() {
    var lat = Number($('latInput').value);
    var lng = Number($('lngInput').value);
    if (isFinite(lat) && isFinite(lng) && lat !== 0 && lng !== 0 && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat: lat, lng: lng, gps: true };
    }
    var c = global.Catalog.districtCentre($('districtSelect').value);
    return { lat: c.lat, lng: c.lng, gps: false };
  }

  function onSubmit(e) {
    e.preventDefault();
    var cropId = $('cropSelect').value;
    var crop = global.Catalog.getCrop(cropId);
    var variety = $('varietySelect').value || crop.varieties[0][0];
    var qtyKg = global.Profit.qtyToKg($('qtyInput').value, $('qtyUnit').value);
    if (!qtyKg || qtyKg <= 0) { toast('Enter the quantity you have.'); $('qtyInput').focus(); return; }

    var sellingDate = $('dateInput').value || todayIso();
    var horizon = global.Markets.daysBetween(todayIso(), sellingDate);
    horizon = horizon == null ? 0 : Math.max(0, Math.min(14, horizon));

    var assumptions = readAssumptions();
    var payload = {
      cropId: cropId,
      variety: variety,
      grade: $('gradeSelect').value,
      qtyKg: qtyKg,
      farm: farmPoint(),
      vehicleId: $('vehicleSelect').value,
      transportOverride: Number($('transportInput').value) || 0,
      sellingDate: sellingDate,
      horizonDays: horizon,
      assumptions: assumptions
    };

    global.Store.saveAssumptions(assumptions);
    global.Store.saveDraft(snapshotDraft());

    var finish = function () {
      var res = global.Profit.recommend(payload);
      if (!res.ranked.length) {
        $('results').hidden = false;
        $('bestCard').innerHTML = '<h3>' + esc(t('js.noData')) + '</h3>';
        $('rankTable').querySelector('tbody').innerHTML = '';
        $('breakdownCard').innerHTML = '';
        $('mapBox').innerHTML = '';
        $('rankCount').textContent = '0';
        return;
      }
      state.result = res;
      state.lastPayload = payload;
      state.selectedMarketId = res.best.marketId;
      state.cropForPrices = cropId;
      renderResults(crop, payload);
      saveLastRec(cropId, crop, payload, res);
      loadBestForecast(payload);
      $('formStatus').textContent = t('js.markets') + ': ' + res.ranked.length;
      $('formStatus').className = 'chip';
      var top = $('results');
      top.hidden = false;
      if (top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    /* Server path: real prices + real road routes, then the same profit engine. */
    if (global.KPServer && global.KPServer.available) {
      $('formStatus').textContent = t('js.syncing');
      global.KPServer.syncPrices(cropId).then(function () {
        var ids = global.Markets.all().map(function (m) { return m.id; });
        return global.KPServer.routes(payload.farm, ids);
      }).then(function (routes) {
        if (routes && Object.keys(routes).length) payload.roadDistances = routes;
        finish();
      }).catch(function () { finish(); });
    } else { finish(); }
  }

  function saveLastRec(cropId, crop, payload, res) {
    var b = res.best;
    var rec = {
      when: new Date().toLocaleString('en-IN'),
      cropId: cropId,
      cropName: crop.name,
      qtyKg: payload.qtyKg,
      grade: payload.grade,
      ranked: res.ranked.slice(0, 5).map(function (r) {
        return {
          marketId: r.marketId,
          market: { name: r.market.name, district: r.market.district, lat: r.market.lat, lng: r.market.lng },
          grade: r.grade,
          net: Math.round(r.net),
          netPerQtl: Math.round(r.netPerQtl),
          distanceKm: r.distanceKm,
          expectedPrice: r.expectedPrice
        };
      })
    };
    global.Store.saveLastRec(rec);
    renderDashboard();
  }

  function renderResults(crop, payload) {
    var res = state.result;
    if (!res || !res.ranked.length) return;
    renderBestCard(crop, payload, res);
    renderRankTable();
    renderBreakdown(state.selectedMarketId);
    renderMap(payload.farm);
    $('rankCount').textContent = res.ranked.length + ' ' + t('js.markets');
  }

  /* Re-run the engine after a language switch so every composed
     sentence is re-translated without losing the farmer's inputs. */
  function refreshResults() {
    if (!state.lastPayload) return;
    var crop = global.Catalog.getCrop(state.lastPayload.cropId);
    state.result = global.Profit.recommend(state.lastPayload);
    if (state.result.ranked.length) renderResults(crop, state.lastPayload);
  }

  function highlightList(best, res) {
    var items = [];
    items.push(t('js.netProfit') + ': ' + money(best.expectedPrice) + '/qtl, grade ' + best.grade + ' ' +
      (best.usedForecast ? t('js.expForecast', { n: best.forecast.samples }) : t('js.expLatest')) + '.');
    items.push(t('js.kmAway', { km: best.distanceKm, t: minutesLabel(best.travelMin) }) + '; ' +
      t('js.tripTransport', { n: best.trips, v: best.vehicleName, c: money(best.costs.transport) }));
    if (res.ranked[1]) {
      var diff = best.net - res.ranked[1].net;
      items.push(diff > 0 ? t('js.moreThan', { m: money(diff), name: res.ranked[1].market.name })
        : t('js.tiedWith', { name: res.ranked[1].market.name }));
    }
    var nearest = res.ranked.slice().sort(function (a, b) { return a.distanceKm - b.distanceKm; })[0];
    if (nearest && nearest.marketId !== best.marketId) {
      var gain = best.net - nearest.net;
      items.push((gain >= 0 ? '+' : '-') + money(Math.abs(gain)) + ' ' +
        t('js.vsNearest', { name: nearest.market.name, km: nearest.distanceKm }));
    }
    return items;
  }

  function renderBestCard(crop, payload, res) {
    var b = res.best;
    var navUrl = navigationUrl(b.market);
    var quality = b.dataQuality === 'high' ? 'b-high' : b.dataQuality === 'medium' ? 'b-med' : 'b-low';
    var qualityLabel = b.dataQuality === 'high' ? t('d.high') : b.dataQuality === 'medium' ? t('d.med') : t('d.low');
    var freshness = b.staleDays === 0 ? t('js.observedToday') : t('js.daysOld', { n: b.staleDays });

    $('bestCard').innerHTML =
      '<div class="best-head">' +
        '<div>' +
          '<div class="best-eyebrow">' + esc(t('js.bestEybrow')) + '</div>' +
          '<div class="best-market">' + esc(b.market.name) + '</div>' +
          '<div class="best-meta">' + esc(b.market.district) + ' · ' + b.distanceKm + ' km · ' + minutesLabel(b.travelMin) + ' · ' +
            b.trips + ' ' + esc(t('js.trips', { cap: b.capacityQtl })) + '</div>' +
          '<div class="best-meta">' + esc(crop.name) + ' · ' + esc(payload.variety) + ' · grade ' + esc(b.grade) + ' · ' +
            fmt(b.qtyQtl) + ' qtl</div>' +
        '</div>' +
        '<div class="best-net">' +
          '<div class="label">' + esc(t('js.netProfit')) + '</div>' +
          '<div class="value">' + money(b.net) + '</div>' +
          '<div class="muted small">' + money(b.netPerQtl) + ' ' + esc(t('js.perQuintal')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="kpi-row">' +
        kpi(t('r.gross'), money(b.gross)) +
        kpi(t('r.costs'), money(b.totalCosts)) +
        kpi(t('js.breakEven'), money(b.breakEvenPrice) + '/qtl') +
        kpi(t('r.distance'), b.distanceKm + ' km') +
      '</div>' +
      '<p class="fineprint" style="margin-top:14px">' +
        '<span class="badge ' + quality + '">' + esc(qualityLabel) + '</span> ' +
        'modal ' + money(b.modalPrice) + '/qtl · ' + esc(freshness) + ' · ' + esc(b.forecast.last.sourceLabel || b.forecast.last.source) +
        '</p>' +
      (b.staleDays > 3 ? '<p class="fineprint">⚠ ' + esc(t('js.stale', { n: b.staleDays })) + '</p>' : '') +
      '<p class="fineprint" id="predLine"></p>' +
      '<ul class="steps" style="margin-top:12px">' +
        highlightList(b, res).map(function (x) { return '<li><span style="font-size:.86rem;color:#33473c">' + esc(x) + '</span></li>'; }).join('') +
      '</ul>' +
      '<div class="form-actions" style="margin-top:16px">' +
        '<a class="btn btn-primary" href="' + navUrl + '" target="_blank" rel="noopener">🧭 ' + esc(t('js.navigate')) + '</a>' +
        '<button class="btn btn-outline" type="button" data-market="' + esc(b.marketId) + '">' + esc(t('js.breakdown')) + '</button>' +
      '</div>';
  }

  function kpi(label, value) {
    return '<div class="kpi"><div class="k">' + esc(label) + '</div><div class="v">' + esc(value) + '</div></div>';
  }

  function navigationUrl(market) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' + market.lat + ',' + market.lng + '&travelmode=driving';
  }

  function renderRankTable() {
    var res = state.result;
    var tbody = $('rankTable').querySelector('tbody');
    tbody.innerHTML = res.ranked.map(function (r, i) {
      var isBest = i === 0;
      return '<tr class="' + (isBest ? 'is-best' : '') + '">' +
        '<td><b>' + esc(r.market.name) + '</b>' + (isBest ? ' <span class="chip">best</span>' : '') +
          '<div class="muted" style="font-size:.76rem">' + esc(r.market.district) + ' · ' + minutesLabel(r.travelMin) + '</div></td>' +
        '<td class="num">' + r.distanceKm + ' km</td>' +
        '<td class="num">' + fmt(r.modalPrice) + '</td>' +
        '<td class="num">' + fmt(r.expectedPrice) + (r.usedForecast ? ' <span class="muted" title="trend forecast">↗</span>' : '') + '</td>' +
        '<td class="num">' + fmt(r.gross) + '</td>' +
        '<td class="num">' + fmt(r.totalCosts) + '</td>' +
        '<td class="num ' + (r.net >= 0 ? 'pos' : 'neg') + '">' + fmt(r.net) + '</td>' +
        '<td><a class="btn btn-sm btn-outline" href="' + navigationUrl(r.market) + '" target="_blank" rel="noopener">🧭</a> ' +
          '<button class="btn btn-sm btn-ghost" type="button" data-market="' + esc(r.marketId) + '">ⓘ</button></td>' +
      '</tr>';
    }).join('');
  }

  function renderBreakdown(marketId) {
    var res = state.result;
    if (!res) return;
    var r = null;
    for (var i = 0; i < res.ranked.length; i++) if (res.ranked[i].marketId === marketId) r = res.ranked[i];
    if (!r) r = res.best;
    var a = r.assumptions;
    var diff = res.best.net - r.net;

    var html =
      '<div class="card-head"><h3>' + esc(t('js.breakdown')) + '</h3><span class="chip">' + esc(r.market.name) + '</span></div>' +
      '<table class="breakdown">' +
        '<tr><td>' + esc(t('js.grossValue')) + '<div class="muted" style="font-size:.78rem">' + fmt(r.qtyQtl) + ' qtl × ' + money(r.expectedPrice) + '/qtl' +
          (r.grade !== 'A' ? ' (grade ' + esc(r.grade) + ' adjustment)' : '') + '</div></td><td>' + money(r.gross) + '</td></tr>' +
        '<tr><td>' + esc(t('js.transport')) + '<div class="muted" style="font-size:.78rem">' + r.distanceKm + ' km' +
          (r.roadSource ? ' · ' + esc(t('js.roadRoute')) + ' (' + esc(r.roadSource) + ')' : ' × ' + a.roadFactor + ' ' + esc(t('js.roadFactorNote'))) + ' · ' +
          r.trips + ' trip(s) · ' + esc(r.vehicleName) + (a.returnTrip ? ' · ' + esc(t('js.returnIncluded')) : '') +
          (r.costs.transportOverridden ? ' · ' + esc(t('js.quotedCost')) : '') + '</div></td><td>−' + money(r.costs.transport) + '</td></tr>' +
        '<tr><td>' + esc(t('js.loading')) + '<div class="muted" style="font-size:.78rem">' + money(a.loadingPerQtl + a.unloadingPerQtl) + '/qtl</div></td><td>−' + money(r.costs.loading) + '</td></tr>' +
        '<tr><td>' + esc(t('js.commission')) + '<div class="muted" style="font-size:.78rem">' + a.commissionPct + '% + ' + a.cessPct + '% of sale value</div></td><td>−' + money(r.costs.commission + r.costs.cess) + '</td></tr>' +
        '<tr><td>' + esc(t('js.wastage')) + '<div class="muted" style="font-size:.78rem">' + a.wastagePct + '% of sale value</div></td><td>−' + money(r.costs.wastage) + '</td></tr>' +
        '<tr><td>' + esc(t('js.misc')) + '<div class="muted" style="font-size:.78rem">' + money(a.miscPerQtl) + '/qtl</div></td><td>−' + money(r.costs.misc) + '</td></tr>' +
        '<tr class="total"><td>' + esc(t('js.netProfit')) + '</td><td class="' + (r.net >= 0 ? 'pos' : 'neg') + '">' + money(r.net) + '</td></tr>' +
        '<tr class="sub"><td>' + esc(t('js.perQuintal')) + '</td><td>' + money(r.netPerQtl) + '</td></tr>' +
        '<tr class="sub"><td>' + esc(t('js.breakEven')) + '</td><td>' + money(r.breakEvenPrice) + '/qtl</td></tr>' +
      '</table>' +
      (diff > 0 ? '<p class="fineprint">' + esc(t('js.lessThanBest', { m: money(diff), name: res.best.market.name })) + '</p>' : '') +
      '<p class="fineprint">' + esc(t('js.assumptions')) + ': ' + a.speedKmh + ' km/h average, ' + a.roadFactor + ' road factor, ' +
        'observation ' + esc(r.forecast.last.observedOn) + ' (' + esc(r.forecast.last.source) + ').</p>';

    $('breakdownCard').innerHTML = html;
  }

  function renderMap(farm) {
    var res = state.result;
    var top = res.ranked.slice(0, 10);
    var points = top.map(function (r) { return r.market; });
    points.push({ lat: farm.lat, lng: farm.lng });
    var b = global.Geo.bounds(points, 0.18);
    var W = 460, H = 320;

    var maxNet = Math.max.apply(null, top.map(function (r) { return Math.max(1, r.net); }));
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Market map">');
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#f0f7f3"/>');

    /* faint grid */
    for (var gx = 40; gx < W; gx += 60) parts.push('<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + H + '" stroke="#e0ede5" stroke-width="1"/>');
    for (var gy = 40; gy < H; gy += 60) parts.push('<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy + '" stroke="#e0ede5" stroke-width="1"/>');

    var fp = global.Geo.project({ lat: farm.lat, lng: farm.lng }, b, W, H);

    top.forEach(function (r) {
      var p = global.Geo.project(r.market, b, W, H);
      parts.push('<line x1="' + fp.x.toFixed(1) + '" y1="' + fp.y.toFixed(1) + '" x2="' + p.x.toFixed(1) + '" y2="' + p.y.toFixed(1) +
        '" stroke="#9fd3b4" stroke-width="1.2" stroke-dasharray="4 3"/>');
    });

    top.forEach(function (r, idx) {
      var p = global.Geo.project(r.market, b, W, H);
      var rad = 7 + 11 * Math.max(0, r.net) / (maxNet || 1);
      var color = idx === 0 ? '#1e8149' : r.net > 0 ? '#4aa972' : '#c58b3e';
      var label = r.market.name.replace(/\s*APMC.*$/, '').replace(/\s*\(.*\)$/, '');
      parts.push(        '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + rad.toFixed(1) +
        '" fill="' + color + '" fill-opacity="' + (idx === 0 ? '.92' : '.72') + '" stroke="#fff" stroke-width="2" data-market="' + esc(r.marketId) + '" style="cursor:pointer"/>');
      var labelX = Math.min(W - 6, p.x + rad + 4);
      var anchor = p.x + rad + 60 > W ? 'end' : 'start';
      if (anchor === 'end') labelX = Math.max(6, p.x - rad - 4);
      parts.push('<text x="' + labelX.toFixed(1) + '" y="' + (p.y - 2).toFixed(1) + '" class="map-note" text-anchor="' + anchor + '">' +
        esc(label) + '</text>');
      parts.push('<text x="' + labelX.toFixed(1) + '" y="' + (p.y + 11).toFixed(1) + '" class="map-note" text-anchor="' + anchor + '" fill="#17683b">' +
        esc(money(r.net)) + '</text>');
    });

    parts.push('<circle cx="' + fp.x.toFixed(1) + '" cy="' + fp.y.toFixed(1) + '" r="9" fill="#0f3d24" stroke="#fff" stroke-width="2.5"/>');
    parts.push('<text x="' + Math.min(W - 6, fp.x + 12).toFixed(1) + '" y="' + (fp.y + 4).toFixed(1) + '" class="map-note" fill="#0f3d24">' +
      esc(t('js.you')) + '</text>');
    parts.push('</svg>');

    $('mapBox').innerHTML = parts.join('');
  }

  /* ---------------- prices view ---------------- */
  function renderPrices() {
    var cropId = $('priceCropFilter').value || global.Catalog.CROPS[0].id;
    var sourceFilter = $('priceSourceFilter').value;
    var rows = global.Markets.latestPerMarket(cropId);

    if (sourceFilter === 'imported') rows = rows.filter(function (r) { return r.source !== 'DEMO'; });
    if (sourceFilter === 'demo') rows = rows.filter(function (r) { return r.source === 'DEMO'; });

    var list = rows.slice().sort(function (a, b) { return b.modalPrice - a.modalPrice; });

    var tbody = $('priceTable').querySelector('tbody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="muted">' + esc(t('js.noData')) + '</td></tr>';
    } else {
      tbody.innerHTML = list.map(function (r) {
        var m = global.Markets.byId(r.marketId);
        var isDemo = r.source === 'DEMO';
        var confClass = r.confidence === 'high' ? 'b-high' : r.confidence === 'medium' ? 'b-med' : 'b-low';
        var conf = r.confidence === 'high' ? 'High' : r.confidence === 'medium' ? 'Medium' : 'Low';
        return '<tr>' +
          '<td><b>' + esc(m ? m.name : r.marketId) + '</b></td>' +
          '<td>' + esc(m ? m.district : '—') + '</td>' +
          '<td>' + esc(r.variety) + '</td>' +
          '<td class="num">' + fmt(r.minPrice) + '</td>' +
          '<td class="num">' + fmt(r.maxPrice) + '</td>' +
          '<td class="num"><b>' + fmt(r.modalPrice) + '</b></td>' +
          '<td class="num">' + (r.arrivalsQtl == null ? '—' : fmt(r.arrivalsQtl)) + '</td>' +
          '<td>' + esc(r.observedOn) + '</td>' +
          '<td><span class="badge ' + confClass + '">' + esc(isDemo ? t('js.demo') : r.source) + '</span> ' +
            '<span class="muted" style="font-size:.74rem">' + esc(conf) + '</span></td>' +
        '</tr>';
      }).join('');
    }

    var cov = global.Markets.coverage();
    $('priceMeta').textContent = list.length + ' ' + t('js.rows') + ' · ' + (cov.lastDate || '') +
      (cov.importedRecords ? ' · ' + fmt(cov.importedRecords) + ' imported' : ' · demo');
    $('priceMeta').className = 'chip' + (global.Markets.importedCount() ? '' : ' warn');
  }

  /* ---------------- data view ---------------- */
  function renderSources() {
    var sources = [
      {
        name: 'AGMARKNET (Directorate of Marketing & Inspection)',
        status: 'manual', statusLabel: 'Report download',
        desc: 'Canonical source for daily mandi arrivals and min/max/modal prices across India.',
        facts: ['Public site publishes daily and monthly reports as HTML/PDF; there is no documented free REST API.',
                'Coverage: 3,000+ regulated markets, 300+ commodities.',
                'Use the monthly/annual exports, save as CSV and import here.']
      },
      {
        name: 'data.gov.in (OGD India)',
        status: 'live', statusLabel: 'API — key required',
        desc: 'Open Government Data platform mirrors the AGMARKNET daily price feed as JSON/XML/CSV.',
        facts: ['Endpoint resource: 9ef84268-d588-465a-a308-a864a43d0070  (Current daily price of various commodities from various markets).',
                'Auth: personal api-key sent as a query parameter; rate limited per key.',
                'Frequency: refreshed daily. Licence: Government Open Data Licence – India (attribution required).',
                'Browser CORS is a known blocker — the live panel reports the exact failure.']
      },
      {
        name: 'eNAM (National Agriculture Market)',
        status: 'manual', statusLabel: 'No open API',
        desc: 'Pan-India electronic trading portal; trade-level prices per lot.',
        facts: ['No public API for third-party apps; integration is partner/onboarding based.',
                'Aggregate trade data is published on the portal dashboard.',
                'Treat eNAM prices as auction results, not board rates.']
      },
      {
        name: 'Karnataka State Agricultural Marketing Board',
        status: 'manual', statusLabel: 'Daily bulletin',
        desc: 'State APMC price bulletins for Karnataka markets (the registry in this build).',
        facts: ['Daily commodity-wise price sheets published by district and market.',
                'Often distributed as PDF/Excel; convert to CSV before import.',
                'Best source for correct local market names and market codes.']
      },
      {
        name: 'Market administrator / farmer uploads',
        status: 'import', statusLabel: 'Built in',
        desc: 'APMC staff, FPOs or traders upload the day sheet collected at the gate.',
        facts: ['CSV import supports AGMARKNET column names without renaming.',
                'Rows are tagged with source, confidence and observation date.',
                'Unknown markets are only created when latitude/longitude are supplied.']
      }
    ];

    $('sourceGrid').innerHTML = sources.map(function (s) {
      return '<div class="source-card">' +
        '<span class="source-status s-' + s.status + '">' + esc(s.statusLabel) + '</span>' +
        '<h4>' + esc(s.name) + '</h4>' +
        '<p>' + esc(s.desc) + '</p>' +
        '<ul>' + s.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
      '</div>';
    }).join('');

    var cov = global.Markets.coverage();
    var srcList = Object.keys(cov.sources).map(function (k) { return esc(k) + ': ' + fmt(cov.sources[k]); }).join(' · ');
    $('coverageBox').innerHTML =
      '<div class="kpi-row" style="margin-top:14px">' +
        kpi(t('js.marketsTracked'), fmt(cov.markets)) +
        kpi(t('js.cropsTracked'), fmt(cov.crops)) +
        kpi(t('js.priceRecords'), fmt(cov.records)) +
        kpi(t('js.lastUpdate'), cov.lastDate || '—') +
      '</div>' +
      '<p class="fineprint">Records by source — ' + srcList + '</p>' +
      '<p class="fineprint">Demo rows are generated from a fixed per-crop reference value with a seeded random walk, so they never change between reloads and are never shown without the DEMO tag.</p>';
  }

  function importRows(rows, label) {
    var existing = global.Store.getImports();
    var byKey = {};
    existing.forEach(function (r, i) { byKey[r.id] = i; });
    rows.forEach(function (r) {
      if (byKey[r.id] != null) existing[byKey[r.id]] = r;
      else { byKey[r.id] = existing.length; existing.push(r); }
    });
    global.Store.saveImports(existing);
    global.Markets.setImported(existing);
    renderPrices();
    renderDashboard();
    renderCoverageOnly();
    refreshResults();
    return existing.length;
  }

  function renderCoverageOnly() {
    var cov = global.Markets.coverage();
    var srcList = Object.keys(cov.sources).map(function (k) { return esc(k) + ': ' + fmt(cov.sources[k]); }).join(' · ');
    if ($('coverageBox')) {
      $('coverageBox').innerHTML =
        '<div class="kpi-row" style="margin-top:14px">' +
          kpi(t('js.marketsTracked'), fmt(cov.markets)) +
          kpi(t('js.cropsTracked'), fmt(cov.crops)) +
          kpi(t('js.priceRecords'), fmt(cov.records)) +
          kpi(t('js.lastUpdate'), cov.lastDate || '—') +
        '</div>' +
        '<p class="fineprint">Records by source — ' + srcList + '</p>';
    }
  }

  function handleFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result || '');
      var parsed = global.Csv.parse(text);
      if (!parsed.records.length) {
        $('importReport').innerHTML = '<span class="err">' + esc(t('js.importErr')) + '</span><ul><li>No data rows found. Is this a CSV file with a header row?</li></ul>';
        return;
      }
      var profile = global.Store.getProfile();
      var normed = global.Csv.toObservations(parsed, {
        state: (profile && profile.state) || 'Karnataka',
        source: 'IMPORT',
        sourceLabel: 'CSV import — ' + file.name,
        confidence: 'medium'
      });

      if (normed.missingColumns && normed.missingColumns.length) {
        $('importReport').innerHTML = '<span class="err">' + esc(t('js.importErr')) + '</span>' +
          '<ul><li>Could not find required column(s): <b>' + esc(normed.missingColumns.join(', ')) + '</b></li>' +
          '<li>Detected headers: ' + esc(parsed.headers.join(', ')) + '</li></ul>';
        return;
      }

      if (!normed.rows.length) {
        $('importReport').innerHTML = '<span class="err">' + esc(t('js.importErr')) + '</span>' +
          '<ul>' + normed.rejected.slice(0, 6).map(function (r) {
            return '<li>Row ' + r.row + ': ' + esc(r.reason) + '</li>';
          }).join('') + '</ul>';
        return;
      }

      var total = importRows(normed.rows, file.name);
      var html = '<span class="ok">' + esc(t('js.importOk', { n: normed.rows.length, f: file.name })) + '</span>' +
        '<ul><li>Library now holds ' + fmt(total) + ' imported price rows.</li>' +
        '<li>Check that the file contains official rates before relying on these estimates.</li>' +
        '<li>Matched columns: ' + esc((normed.mappedColumns || []).join(', ')) + '</li>';
      if (normed.rejected.length) {
        html += '<li><b>' + normed.rejected.length + '</b> row(s) skipped:</li>';
        normed.rejected.slice(0, 5).forEach(function (r) {
          html += '<li>Row ' + r.row + ': ' + esc(r.reason) + '</li>';
        });
      }
      html += '</ul>';
      $('importReport').innerHTML = html;
    };
    reader.onerror = function () {
      $('importReport').innerHTML = '<span class="err">Could not read that file.</span>';
    };
    reader.readAsText(file);
  }

  function runLiveFetch() {
    var key = ($('apiKeyInput').value || '').trim();
    if (!key) { toast('Paste your data.gov.in API key first.'); return; }
    global.Store.saveApiKey(key);
    var log = $('liveLog');
    log.hidden = false;
    log.textContent = 'Requesting ' + global.LiveSource.RESOURCE_ID + ' …';
    $('liveFetchBtn').disabled = true;

    global.LiveSource.fetchPrices(key, { limit: 1000 }).then(function (result) {
      var total = importRows(result.rows, 'live');
      log.textContent =
        'HTTP OK\n' +
        'records received: ' + result.totalFetched + '\n' +
        'normalised rows: ' + result.rows.length + '\n' +
        'markets created (district centre): ' + result.createdMarkets + '\n' +
        'rows skipped: ' + result.rejected.length + '\n' +
        'imported library size: ' + total +
        (result.rejected.length ? '\n\nfirst skipped rows:\n' + result.rejected.slice(0, 5).map(function (r) {
          return ' row ' + r.row + ' — ' + r.reason;
        }).join('\n') : '');
      toast('Live prices imported: ' + result.rows.length + ' rows');
    }).catch(function (err) {
      log.textContent = 'FAILED\n' + (err && err.message ? err.message : String(err)) +
        '\n\nFallback: open the dataset page, download CSV/JSON, and use the import panel above.';
      toast('Live fetch failed — see the log.');
    }).then(function () {
      $('liveFetchBtn').disabled = false;
    });
  }

  /* ---------------- profile ---------------- */
  function loadProfileIntoForm() {
    var p = global.Store.getProfile();
    if (!p) return;
    $('pfName').value = p.name || '';
    $('pfMobile').value = p.mobile || '';
    $('pfVillage').value = p.village || '';
    $('pfTaluk').value = p.taluk || '';
    $('pfDistrict').value = p.district || '';
    $('pfState').value = p.state || 'Karnataka';
    $('pfLang').value = p.lang || global.I18N.getLang();
    $('pfLat').value = p.lat || '';
    $('pfLng').value = p.lng || '';
    $('pfAcres').value = p.acres || '';
  }

  function onProfileSubmit(e) {
    e.preventDefault();
    var mobile = $('pfMobile').value.replace(/\D/g, '');
    if (mobile && mobile.length !== 10) {
      $('profileMsg').innerHTML = '<span class="err">Mobile number should be 10 digits.</span>';
      return;
    }
    var p = {
      name: $('pfName').value.trim(),
      mobile: mobile,
      village: $('pfVillage').value.trim(),
      taluk: $('pfTaluk').value.trim(),
      district: $('pfDistrict').value,
      state: $('pfState').value.trim() || 'Karnataka',
      lang: $('pfLang').value,
      lat: Number($('pfLat').value) || null,
      lng: Number($('pfLng').value) || null,
      acres: Number($('pfAcres').value) || null
    };
    global.Store.saveProfile(p);
    global.Store.saveLang(p.lang);
    global.I18N.setLang(p.lang);
    $('langSelect').value = p.lang;
    fillCropSelects();

    if (p.district) $('districtSelect').value = p.district;
    if (p.lat && p.lng) { $('latInput').value = p.lat; $('lngInput').value = p.lng; }
    $('profileChipText').textContent = p.name ? p.name.split(' ')[0] : t('nav.profile');
    $('profileMsg').innerHTML = '<span class="ok">' + esc(t('js.profileSaved')) + '</span>';
    renderDashboard();
    toast(t('js.profileSaved'));
  }

  function snapshotDraft() {
    return {
      cropId: $('cropSelect').value,
      variety: $('varietySelect').value,
      qty: $('qtyInput').value,
      unit: $('qtyUnit').value,
      grade: $('gradeSelect').value,
      district: $('districtSelect').value,
      date: $('dateInput').value,
      vehicleId: $('vehicleSelect').value,
      transport: $('transportInput').value,
      lat: $('latInput').value,
      lng: $('lngInput').value
    };
  }

  function restoreDraft() {
    var d = global.Store.getDraft();
    var p = global.Store.getProfile();
    if (d) {
      if (d.cropId) $('cropSelect').value = d.cropId;
      fillVarieties();
      if (d.variety) $('varietySelect').value = d.variety;
      if (d.qty) $('qtyInput').value = d.qty;
      if (d.unit) $('qtyUnit').value = d.unit;
      if (d.grade) $('gradeSelect').value = d.grade;
      if (d.district) $('districtSelect').value = d.district;
      if (d.vehicleId) $('vehicleSelect').value = d.vehicleId;
      if (d.transport) $('transportInput').value = d.transport;
      if (d.lat) $('latInput').value = d.lat;
      if (d.lng) $('lngInput').value = d.lng;
    } else if (p && p.district) {
      $('districtSelect').value = p.district;
      if (p.lat && p.lng) { $('latInput').value = p.lat; $('lngInput').value = p.lng; }
    }
    if (!$('dateInput').value) {
      var d2 = new Date();
      d2.setDate(d2.getDate() + 1);
      $('dateInput').value = global.Markets.isoDate(d2);
    }
  }

  /* ---------------- navigation ---------------- */
  function switchView(view) {
    state.view = view;
    document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('is-active'); });
    var target = $('view-' + view);
    if (target) target.classList.add('is-active');
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-view') === view);
    });
    if (view === 'prices') renderPrices();
    if (view === 'data') { renderSources(); renderCoverageOnly(); }
    if (view === 'dashboard') renderDashboard();
    if (view === 'account') refreshAccount();
    if (view === 'predict') fillPredictSelects();
    if (view === 'dealer') { fillDealerSelects(); loadDealers(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function initGps() {
    $('gpsBtn').addEventListener('click', function () {
      if (!navigator.geolocation) { toast(t('js.gpsFail')); return; }
      var btn = $('gpsBtn');
      btn.disabled = true;
      navigator.geolocation.getCurrentPosition(function (pos) {
        $('latInput').value = pos.coords.latitude.toFixed(5);
        $('lngInput').value = pos.coords.longitude.toFixed(5);
        $('gpsNote').textContent = t('js.gpsOk');
        btn.disabled = false;
        toast(t('js.gpsOk'));
      }, function () {
        $('gpsNote').textContent = t('js.gpsFail');
        btn.disabled = false;
        toast(t('js.gpsFail'));
      }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    });
  }

  /* ---------------- server screens ---------------- */
  function srvOk() { return global.KPServer && global.KPServer.available; }

  function loadBestForecast(payload) {
    var slot = $('predLine');
    if (!slot || !srvOk() || !state.result || !state.result.best) return;
    var days = Math.max(1, Math.min(14, payload.horizonDays || 1));
    global.KPServer.predict(payload.cropId, state.result.best.marketId, days).then(function (j) {
      if (!j || !j.ok || !j.prediction || !j.prediction.horizon || !j.prediction.horizon.length) return;
      var h = j.prediction.horizon[Math.min(days, j.prediction.horizon.length) - 1];
      slot.textContent = t('js.predLine', { p: fmt(h.price), lo: fmt(h.low), hi: fmt(h.high), c: j.prediction.confidence });
    }).catch(function () { });
  }

  function fillMarketSelect(sel, keep) {
    if (!sel) return;
    var prev = keep || sel.value;
    sel.innerHTML = global.Markets.all().map(function (m) {
      return '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>';
    }).join('');
    if (prev) sel.value = prev;
  }
  function fillCropInto(sel) {
    if (!sel) return;
    var prev = sel.value;
    sel.innerHTML = global.Catalog.CROPS.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(cropLabel(c)) + '</option>';
    }).join('');
    if (prev) sel.value = prev;
  }
  function fillPredictSelects() { fillCropInto($('predCrop')); fillMarketSelect($('predMarket')); }
  function fillDealerSelects() { fillCropInto($('dealCrop')); fillMarketSelect($('dealMarket')); }

  function refreshAccount() {
    var chip = $('srvChip');
    if (chip) chip.textContent = state.serverOnline ? t('srv.connected') : t('srv.offline');
    var u = global.Store.getUser ? global.Store.getUser() : null;
    var box = $('acctStatus');
    if (box) {
      box.innerHTML = u ? '<span class="ok">' + esc(t('acct.statusIn')) + ': ' + esc(u.name || u.mobile) + ' (' + esc(u.role || '') + ')</span>'
        : '<span class="muted">' + esc(t('acct.statusOut')) + '</span>';
    }
    var adminBox = $('adminBox');
    if (adminBox) adminBox.hidden = !(u && u.role === 'admin');
    if (u && u.role === 'admin') loadAdmin();
  }

  function loadAdmin() {
    if (!srvOk()) return;
    global.KPServer.adminOverview().then(function (j) {
      var el = $('adminOverview');
      if (el) el.textContent = j && j.ok ? JSON.stringify(j, null, 1) : ((j && j.error) || '—');
    }).catch(function () { });
  }

  function runAccountLogin() {
    if (!srvOk()) { toast(t('srv.offline')); return; }
    var m = ($('acctMobile').value || '').replace(/\D/g, '');
    var p = $('acctPassword').value || '';
    global.KPServer.login(m, p).then(function (j) {
      if (j && j.ok) { toast(t('acct.statusIn') + ': ' + (j.user.name || j.user.mobile)); refreshAccount(); }
      else toast((j && j.error) || 'Login failed');
    }).catch(function () { toast(t('srv.offline')); });
  }
  function runAccountRegister() {
    if (!srvOk()) { toast(t('srv.offline')); return; }
    var prof = global.Store.getProfile() || {};
    var b = {
      name: $('acctName').value.trim(), mobile: ($('acctMobile').value || '').replace(/\D/g, ''),
      password: $('acctPassword').value || '', role: $('acctRole').value || 'farmer',
      district: prof.district || '', village: prof.village || '', taluk: prof.taluk || '',
      state: prof.state || 'Karnataka', lang: global.I18N.getLang(),
      lat: prof.lat || null, lng: prof.lng || null, acres: prof.acres || null
    };
    global.KPServer.register(b).then(function (j) {
      var msg = $('acctMsg');
      if (j && j.ok) { if (msg) msg.textContent = t('acct.statusIn') + ': ' + (j.user.mobile || ''); toast(t('js.saved')); }
      else if (msg) msg.textContent = (j && j.error) || 'Register failed';
    }).catch(function () { var msg = $('acctMsg'); if (msg) msg.textContent = t('srv.offline'); });
  }

  function runPredict() {
    var out = $('predOut');
    if (!srvOk()) { if (out) out.innerHTML = '<p class="muted">' + esc(t('pred.noServer')) + '</p>'; return; }
    var crop = $('predCrop').value, market = $('predMarket').value;
    var days = Math.max(1, Math.min(30, Number($('predDays').value) || 7));
    global.KPServer.predict(crop, market, days).then(function (j) {
      if (!out) return;
      if (!j || !j.ok || !j.prediction) { out.innerHTML = '<p class="muted">' + esc((j && j.error) || t('js.noData')) + '</p>'; return; }
      var p = j.prediction;
      var rows = p.horizon.map(function (h) {
        return '<tr><td>' + esc(h.date || ('+' + h.daysAhead + 'd')) + '</td><td class="num">' + fmt(h.price) + '</td><td class="num">' + fmt(h.low) + ' – ' + fmt(h.high) + '</td></tr>';
      }).join('');
      out.innerHTML = '<p class="fineprint">' + esc(t('pred.conf')) + ': <b>' + esc(p.confidence) + '</b> · ' +
        esc(t('pred.method')) + ': ' + esc(p.method || '') + ' · ' + esc(t('js.lastUpdate')) + ': ' + esc(p.lastDate || '') +
        ' (' + fmt(p.lastPrice) + ')</p>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>' + esc(t('pred.date')) + '</th>' +
        '<th class="num">' + esc(t('pred.price')) + '</th><th class="num">' + esc(t('pred.range')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }).catch(function () { if (out) out.innerHTML = '<p class="muted">' + esc(t('srv.offline')) + '</p>'; });
  }

  function loadDealers() {
    var tbodyEl = $('dealerTable') ? $('dealerTable').querySelector('tbody') : null;
    if (!srvOk() || !tbodyEl) return;
    global.KPServer.dealers().then(function (j) {
      if (!j || !j.ok) { tbodyEl.innerHTML = '<tr><td colspan="5" class="muted">' + esc((j && j.error) || t('srv.offline')) + '</td></tr>'; return; }
      var rows = j.rows || [];
      var empty = $('dealerList');
      if (empty) empty.innerHTML = rows.length ? '' : '<p class="muted">' + esc(t('deal.none')) + '</p>';
      tbodyEl.innerHTML = rows.map(function (r) {
        return '<tr><td>' + esc(r.crop_id || '') + '</td><td>' + esc(r.market_id || '') + '</td>' +
          '<td class="num">' + fmt(r.tender_price) + '</td><td class="num">' + fmt(r.qty_qtl) + '</td><td>' + esc(r.note || '') + '</td></tr>';
      }).join('');
    }).catch(function () { });
  }

  function runDealerCreate() {
    if (!srvOk()) { toast(t('srv.offline')); return; }
    var b = { cropId: $('dealCrop').value, marketId: $('dealMarket').value, tenderPrice: Number($('dealPrice').value) || null, qtyQtl: Number($('dealQty').value) || null, note: $('dealNote').value || '' };
    global.KPServer.createDealer(b).then(function (j) {
      var msg = $('dealMsg');
      if (j && j.ok) { if (msg) msg.textContent = 'OK # ' + j.id; loadDealers(); }
      else if (msg) msg.textContent = (j && j.error) || 'Failed';
    }).catch(function () { var m2 = $('dealMsg'); if (m2) m2.textContent = t('srv.offline'); });
  }
  function runDispute() {
    if (!srvOk()) { toast(t('srv.offline')); return; }
    var b = { mobile: ($('dispMobile').value || ''), amount: Number($('dispAmount').value) || null, details: $('dispDetails').value || '', cropId: ($('dealCrop') || {}).value || '', marketId: ($('dealMarket') || {}).value || '' };
    global.KPServer.dispute(b).then(function (j) {
      var msg = $('disputeMsg');
      if (msg) msg.textContent = (j && j.ok) ? ('OK # ' + j.disputeId) : ((j && j.error) || 'Failed');
    }).catch(function () { var m2 = $('disputeMsg'); if (m2) m2.textContent = t('srv.offline'); });
  }
  function runAdminFetch() {
    if (!srvOk()) return;
    global.KPServer.fetchPricesLive().then(function (j) {
      var msg = $('adminMsg');
      if (msg) msg.textContent = j && j.ok ? ('Fetched ' + j.fetched + ', saved ' + j.inserted) : ((j && j.error) || 'Fetch failed');
      loadAdmin();
      if (j && j.ok) global.KPServer.syncPrices($('cropSelect').value).then(function () { renderPrices(); renderDashboard(); });
    }).catch(function () { });
  }
  function runAdminFlush() {
    if (!srvOk()) return;
    global.KPServer.flushSms().then(function (j) { var m = $('adminMsg'); if (m) m.textContent = j && j.ok ? ('Processed ' + (j.sent || []).length) : ((j && j.error) || ''); loadAdmin(); }).catch(function () { });
  }
  function runQueueSms() {
    if (!srvOk()) return;
    global.KPServer.queueSms({ mobile: $('smsMobile').value, body: $('smsBody').value, lang: global.I18N.getLang() }).then(function (j) { var m = $('adminMsg'); if (m) m.textContent = j && j.ok ? ('Queued #' + j.id) : ((j && j.error) || 'Failed'); loadAdmin(); }).catch(function () { });
  }

  function bootServer() {
    if (!srvOk()) { state.serverOnline = false; refreshAccount(); return; }
    global.KPServer.health().then(function (j) {
      state.serverOnline = !!(j && j.ok);
      if (state.serverOnline && j.coverage && j.coverage.sources && (j.coverage.sources.LIVE || j.coverage.sources.IMPORT)) {
        var banner = $('demoBanner');
        if (banner) { banner.className = 'demo-banner live-banner'; banner.innerHTML = '<span class="dot"></span><span>' + esc(t('banner.live')) + '</span>'; }
      }
      refreshAccount();
      global.KPServer.syncPrices($('cropSelect').value || 'tomato').then(function () { renderPrices(); renderDashboard(); });
      loadDealers();
    }).catch(function () { state.serverOnline = false; refreshAccount(); });
  }

  function bindServerUI() {
    var map = [['acctLoginBtn', runAccountLogin], ['acctRegisterBtn', runAccountRegister],
      ['predBtn', runPredict], ['btnDealCreate', runDealerCreate], ['btnDispute', runDispute],
      ['btnFetchPrices', runAdminFetch], ['btnFlushSms', runAdminFlush], ['btnQueueSms', runQueueSms]];
    map.forEach(function (pair) { var el = $(pair[0]); if (el) el.addEventListener('click', pair[1]); });
    var out = $('acctLogoutBtn');
    if (out) out.addEventListener('click', function () { global.KPServer.logout(); refreshAccount(); toast(t('acct.statusOut')); });
  }

  /* ---------------- boot ---------------- */
  function init() {
    var savedLang = global.Store.getLang() || (global.Store.getProfile() || {}).lang || 'en';
    global.I18N.setLang(savedLang);
    $('langSelect').value = global.I18N.getLang();

    global.Markets.setImported(global.Store.getImports());

    fillCropSelects();
    fillDistricts();
    fillVehicles();
    fillAssumptionInputs();
    restoreDraft();
    loadProfileIntoForm();

    var p = global.Store.getProfile();
    if (p && p.name) $('profileChipText').textContent = p.name.split(' ')[0];
    if (global.Store.getApiKey()) $('apiKeyInput').value = global.Store.getApiKey();

    $('tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('.tab');
      if (btn) switchView(btn.getAttribute('data-view'));
    });
    document.querySelectorAll('[data-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () { switchView(btn.getAttribute('data-goto')); });
    });
    $('profileChip').addEventListener('click', function () { switchView('profile'); });

    $('cropSelect').addEventListener('change', fillVarieties);
    $('cropForm').addEventListener('submit', onSubmit);
    $('saveDefaultsBtn').addEventListener('click', function () {
      global.Store.saveAssumptions(readAssumptions());
      global.Store.saveDraft(snapshotDraft());
      toast(t('js.saved'));
    });

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-market]');
      if (btn && state.result) {
        state.selectedMarketId = btn.getAttribute('data-market');
        renderBreakdown(state.selectedMarketId);
        $('breakdownCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    $('priceCropFilter').addEventListener('change', renderPrices);
    $('priceSourceFilter').addEventListener('change', renderPrices);

    $('langSelect').addEventListener('change', function () {
      var lang = $('langSelect').value;
      global.I18N.setLang(lang);
      global.Store.saveLang(lang);
      fillCropSelects();
      renderDashboard();
      renderPrices();
      renderSources();
      refreshResults();
      var prof = global.Store.getProfile();
      if (prof && prof.name) $('profileChipText').textContent = prof.name.split(' ')[0];
    });

    var fileInput = $('csvFile');
    var dz = $('dropzone');
    dz.addEventListener('click', function (e) {
      if (e.target.tagName !== 'INPUT') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
      fileInput.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('is-over'); });
    });
    dz.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });

    $('clearImportsBtn').addEventListener('click', function () {
      if (!global.Markets.importedCount()) { toast('No imported rows to remove.'); return; }
      global.Store.saveImports([]);
      global.Markets.clearImported();
      renderPrices();
      renderDashboard();
      renderCoverageOnly();
      refreshResults();
      $('importReport').innerHTML = '<span class="ok">' + esc(t('js.removed')) + '</span>';
      toast(t('js.removed'));
    });

    $('liveFetchBtn').addEventListener('click', runLiveFetch);
    $('profileForm').addEventListener('submit', onProfileSubmit);
    $('clearProfileBtn').addEventListener('click', function () {
      global.Store.clearAll();
      global.Markets.setImported([]);
      $('profileForm').reset();
      $('profileChipText').textContent = t('nav.profile');
      $('latInput').value = ''; $('lngInput').value = '';
      $('profileMsg').innerHTML = '<span class="ok">' + esc(t('js.profileCleared')) + '</span>';
      renderDashboard();
      renderPrices();
      toast(t('js.profileCleared'));
    });

    initGps();
    fillPredictSelects();
    fillDealerSelects();
    bindServerUI();
    renderDashboard();
    renderPrices();
    renderSources();
    bootServer();

    /* silent self-check in the console for anyone inspecting the build */
    try {
      var cov = global.Markets.coverage();
      console.info('[KrishiProfit] ready — ' + cov.records + ' price observations across ' + cov.markets +
        ' markets, ' + cov.crops + ' crops; imported rows: ' + cov.importedRecords + '. Storage: ' +
        (global.Store.available ? 'localStorage' : 'memory only') + '.');
    } catch (e) { /* no-op */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
