/* ============================================================
   geo.js — distance and map projection helpers (no dependencies).
   Distances are great-circle distances scaled by an assumed road
   factor, because straight-line distance always understates the
   actual drive to a mandi.
   ============================================================ */
(function (global) {
  'use strict';

  var R_KM = 6371.0088;
  var D2R = Math.PI / 180;

  function haversineKm(a, b) {
    if (!a || !b || !isFinite(a.lat) || !isFinite(b.lat)) return null;
    var dLat = (b.lat - a.lat) * D2R;
    var dLng = (b.lng - a.lng) * D2R;
    var lat1 = a.lat * D2R;
    var lat2 = b.lat * D2R;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function roadDistanceKm(a, b, roadFactor) {
    var straight = haversineKm(a, b);
    if (straight == null) return null;
    var f = isFinite(roadFactor) && roadFactor >= 1 ? roadFactor : 1.25;
    return Math.round(straight * f * 10) / 10;
  }

  function travelMinutes(km, speedKmh) {
    if (!isFinite(km)) return null;
    var v = isFinite(speedKmh) && speedKmh > 0 ? speedKmh : 35;
    return Math.round((km / v) * 60);
  }

  function bounds(points, padRatio) {
    var pad = isFinite(padRatio) ? padRatio : 0.12;
    var minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    points.forEach(function (p) {
      if (!p || !isFinite(p.lat) || !isFinite(p.lng)) return;
      minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
      minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng);
    });
    if (!isFinite(minLat)) return { minLat: 11, maxLat: 19, minLng: 74, maxLng: 79 };
    var latSpan = Math.max(maxLat - minLat, 0.05);
    var lngSpan = Math.max(maxLng - minLng, 0.05);
    return {
      minLat: minLat - latSpan * pad, maxLat: maxLat + latSpan * pad,
      minLng: minLng - lngSpan * pad, maxLng: maxLng + lngSpan * pad
    };
  }

  /* Equirectangular projection into an SVG viewport. */
  function project(point, b, width, height) {
    var midLat = (b.minLat + b.maxLat) / 2;
    var xScale = Math.cos(midLat * D2R);
    var spanX = Math.max((b.maxLng - b.minLng) * xScale, 1e-6);
    var spanY = Math.max(b.maxLat - b.minLat, 1e-6);
    var scale = Math.min(width / spanX, height / spanY) * 0.86;
    var x = width / 2 + (point.lng - (b.minLng + b.maxLng) / 2) * xScale * scale;
    var y = height / 2 - (point.lat - midLat) * scale;
    return { x: x, y: y };
  }

  global.Geo = {
    haversineKm: haversineKm,
    roadDistanceKm: roadDistanceKm,
    travelMinutes: travelMinutes,
    bounds: bounds,
    project: project
  };
})(window);
