/* ============================================================
   profit.js — the core decision engine.

   net profit = sale value
              - transport (trips x km x rate)
              - loading + unloading
              - mandi commission + cess
              - weighing / other charges
              - wastage in transit

   All money in ₹, prices per quintal (100 kg), the Indian mandi
   convention. Nothing here invents a price: the price always
   comes from an observation or a trend forecast built on
   observations.
   ============================================================ */
(function (global) {
  'use strict';

  var DEFAULT_ASSUMPTIONS = {
    commissionPct: 1.5,     // APMC commission / market fee
    cessPct: 0.5,           // state cess or other statutory levy
    loadingPerQtl: 15,
    unloadingPerQtl: 15,
    wastagePct: 1.0,        // spoilage + shrinkage in transit
    miscPerQtl: 5,          // weighing, hamali extras
    returnTrip: true,       // hired vehicles bill the return leg
    roadFactor: 1.25,       // straight-line -> road distance
    speedKmh: 35
  };

  function mergeAssumptions(a) {
    var out = {};
    for (var k in DEFAULT_ASSUMPTIONS) if (Object.prototype.hasOwnProperty.call(DEFAULT_ASSUMPTIONS, k)) out[k] = DEFAULT_ASSUMPTIONS[k];
    if (a) for (var j in a) if (Object.prototype.hasOwnProperty.call(a, j) && a[j] !== '' && a[j] != null && isFinite(a[j])) out[j] = a[j];
    return out;
  }

  function qtyToKg(qty, unit) {
    var q = Number(qty);
    if (!isFinite(q) || q <= 0) return 0;
    if (unit === 'qtl') return q * 100;
    if (unit === 'ton') return q * 1000;
    return q;
  }

  function round0(n) { return Math.round(n); }

  function dataQuality(confidence, staleDays) {
    if (confidence === 'high' && staleDays <= 3) return 'high';
    if (confidence === 'medium' && staleDays <= 3) return 'medium';
    return 'low';
  }

  /* Evaluate a single (market, crop, quantity) combination. */
  function evaluate(input) {
    var market = input.market;
    var fc = input.forecast;
    if (!market || !fc) return null;

    var A = mergeAssumptions(input.assumptions);
    var vehicle = global.Catalog.getVehicle(input.vehicleId);
    var qtyKg = input.qtyKg;
    if (!qtyKg || qtyKg <= 0) return null;

    var qtyQtl = qtyKg / 100;
    var gFactor = global.Catalog.gradeFactor(input.grade) * global.Catalog.varietyFactor(input.cropId, input.variety);

    /* Distance: real road route from the server when available,
       else haversine x road factor. */
    var farm = input.farm;
    var straight = global.Geo.haversineKm(farm, market);
    var distanceKm = straight == null ? 0 : Math.round(straight * A.roadFactor * 10) / 10;
    var travelMin = global.Geo.travelMinutes(distanceKm, A.speedKmh);
    var roadSource = null;
    var rd = input.roadDistances && input.roadDistances[market.id];
    if (rd && isFinite(rd.roadKm)) {
      distanceKm = Math.round(rd.roadKm * 10) / 10;
      if (isFinite(rd.travelMin)) travelMin = rd.travelMin;
      roadSource = rd.source || 'road route';
    }

    var trips = Math.max(1, Math.ceil(qtyQtl / vehicle.capacityQtl));
    var billableKm = A.returnTrip ? distanceKm * 2 : distanceKm;
    var transportEstimate = trips * billableKm * vehicle.ratePerKm;
    var override = Number(input.transportOverride);
    var transport = (isFinite(override) && override > 0) ? override : transportEstimate;

    /* Which price do we plan on? Forecast when we have a history, else modal. */
    var useForecast = fc.samples >= 3 && input.sellingDate;
    var expectedPerQtl = useForecast ? fc.predictedPrice : fc.lastPrice;
    var expectedGradePrice = expectedPerQtl * gFactor;

    var gross = qtyQtl * expectedGradePrice;
    var loading = qtyQtl * (A.loadingPerQtl + A.unloadingPerQtl);
    var commission = gross * (A.commissionPct / 100);
    var cess = gross * (A.cessPct / 100);
    var wastage = gross * (A.wastagePct / 100);
    var misc = qtyQtl * A.miscPerQtl;

    var totalCosts = transport + loading + commission + cess + wastage + misc;
    var net = gross - totalCosts;
    var netPerQtl = net / qtyQtl;

    /* Price at which this trip makes exactly zero. */
    var revenueBasedPct = (A.commissionPct + A.cessPct + A.wastagePct) / 100;
    var fixedCosts = transport + loading + misc;
    var breakEven = (qtyQtl * gFactor * (1 - revenueBasedPct)) > 0
      ? fixedCosts / (qtyQtl * gFactor * (1 - revenueBasedPct))
      : null;

    var staleDays = fc.staleDays;
    return {
      marketId: market.id,
      market: market,
      distanceKm: distanceKm,
      travelMin: travelMin,
      trips: trips,
      capacityQtl: vehicle.capacityQtl,
      vehicleName: vehicle.name,
      qtyKg: qtyKg,
      qtyQtl: qtyQtl,
      grade: input.grade,
      gradeFactor: gFactor,
      modalPrice: fc.lastPrice,
      expectedPrice: round0(expectedGradePrice),
      rawExpectedPrice: expectedPerQtl,
      usedForecast: useForecast,
      forecast: fc,
      gross: gross,
      costs: {
        transport: transport,
        transportEstimate: transportEstimate,
        transportOverridden: isFinite(override) && override > 0,
        loading: loading,
        commission: commission,
        cess: cess,
        wastage: wastage,
        misc: misc
      },
      totalCosts: totalCosts,
      net: net,
      netPerQtl: netPerQtl,
      breakEvenPrice: breakEven != null ? Math.round(breakEven) : null,
      staleDays: staleDays,
      roadSource: roadSource,
      confidence: fc.last ? fc.last.confidence : 'low',
      dataQuality: dataQuality(fc.last ? fc.last.confidence : 'low', staleDays),
      assumptions: A
    };
  }

  /* Rank every market for this crop. */
  function recommend(input) {
    var markets = global.Markets.all();
    var results = [];
    var missing = [];
    for (var i = 0; i < markets.length; i++) {
      var m = markets[i];
      var fc = global.Markets.forecast(input.cropId, m.id, input.horizonDays);
      if (!fc) { missing.push(m); continue; }
      var ev = evaluate({
        market: m,
        forecast: fc,
        cropId: input.cropId,
        variety: input.variety,
        grade: input.grade,
        qtyKg: input.qtyKg,
        farm: input.farm,
        vehicleId: input.vehicleId,
        transportOverride: input.transportOverride,
        roadDistances: input.roadDistances,
        sellingDate: input.sellingDate,
        assumptions: input.assumptions
      });
      if (ev) results.push(ev);
    }
    results.sort(function (a, b) {
      if (b.net !== a.net) return b.net - a.net;
      return a.distanceKm - b.distanceKm;
    });
    return {
      ranked: results,
      best: results[0] || null,
      missingMarkets: missing,
      spreadToSecond: results.length > 1 ? results[0].net - results[1].net : 0
    };
  }

  global.Profit = {
    DEFAULT_ASSUMPTIONS: DEFAULT_ASSUMPTIONS,
    mergeAssumptions: mergeAssumptions,
    qtyToKg: qtyToKg,
    evaluate: evaluate,
    recommend: recommend
  };
})(window);
