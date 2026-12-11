/* ============================================================
   csv.js — CSV parsing + normalisation into price observations.

   Accepts the usual AGMARKNET / data.gov.in column spellings, so a
   downloaded price sheet can be dropped in without editing headers.
   Prices are normalised to ₹ per quintal; rows that cannot be
   trusted (bad date, no market, unknown crop) are rejected and
   reported instead of being guessed.
   ============================================================ */
(function (global) {
  'use strict';

  var HEADER_ALIASES = {
    state: ['state', 'statename', 'state_name', 'stateut'],
    district: ['district', 'districtname', 'district_name'],
    market: ['market', 'marketname', 'market_name', 'mandi', 'mandiname', 'apmc', 'marketcentre', 'market_centre', 'marketcenter'],
    crop: ['commodity', 'crop', 'cropname', 'crop_name', 'commodityname'],
    variety: ['variety', 'varietyname', 'variety_name'],
    date: ['arrival_date', 'date', 'pricedate', 'price_date', 'reporteddate', 'reported_date', 'observationdate', 'asondate'],
    min: ['min_price', 'minimumprice', 'minprice', 'min', 'minprice_rs_quintal', 'minpriceperquintal'],
    max: ['max_price', 'maximumprice', 'maxprice', 'max', 'maxprice_rs_quintal', 'maxpriceperquintal'],
    modal: ['modal_price', 'model_price', 'modalprice', 'modal', 'modalprice_rs_quintal', 'modalpriceperquintal'],
    arrivals: ['arrivals', 'arrivalqty', 'arrival_quantity', 'arrivals_qtl', 'arrivalsqty', 'quantity', 'arrivals_in_qtl'],
    unit: ['unit', 'unitofprice', 'priceunit', 'price_unit', 'units'],
    lat: ['latitude', 'lat', 'y'],
    lng: ['longitude', 'long', 'lng', 'lon', 'x'],
    grade: ['grade', 'quality', 'qualitygrade']
  };

  function normHeader(h) {
    return String(h == null ? '' : h).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function detectDelimiter(line) {
    var counts = { ',': 0, ';': 0, '\t': 0, '|': 0 };
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && counts[ch] != null) counts[ch]++;
    }
    var best = ',', bestN = -1;
    for (var d in counts) {
      if (counts[d] > bestN) { bestN = counts[d]; best = d; }
    }
    return bestN > 0 ? best : ',';
  }

  /* RFC-4180-ish parser: quoted fields, embedded delimiters/newlines,
     doubled quotes, CRLF or LF. */
  function parse(text) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var firstBreak = clean.indexOf('\n');
    var firstLine = firstBreak === -1 ? clean : clean.slice(0, firstBreak);
    var delim = detectDelimiter(firstLine);

    var rows = [];
    var field = '';
    var row = [];
    var inQuotes = false;

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
        continue;
      }
      if (ch === '"') { inQuotes = true; continue; }
      if (ch === delim) { row.push(field); field = ''; continue; }
      if (ch === '\r') { continue; }
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
      field += ch;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }

    rows = rows.filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ''; });
    });
    if (!rows.length) return { headers: [], records: [], delimiter: delim };

    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var records = [];
    for (var r = 1; r < rows.length; r++) {
      var obj = { __row: r + 1 };
      for (var c = 0; c < headers.length; c++) obj[headers[c]] = rows[r][c] == null ? '' : String(rows[r][c]).trim();
      records.push(obj);
    }
    return { headers: headers, records: records, delimiter: delim };
  }

  function pick(record, field, headerMap) {
    var h = headerMap[field];
    if (!h) return '';
    var v = record[h];
    return v == null ? '' : String(v).trim();
  }

  function buildHeaderMap(headers) {
    var map = {};
    var normalized = headers.map(function (h) { return { raw: h, n: normHeader(h) }; });
    for (var field in HEADER_ALIASES) {
      if (!Object.prototype.hasOwnProperty.call(HEADER_ALIASES, field)) continue;
      /* aliases are written in snake_case in the table above, so compare
         against normalised header names on both sides */
      var aliases = HEADER_ALIASES[field].map(normHeader);
      for (var i = 0; i < normalized.length; i++) {
        if (map[field]) break;
        if (aliases.indexOf(normalized[i].n) !== -1) map[field] = normalized[i].raw;
      }
      /* loose fallback: startsWith for long aliases (e.g. modalpricers...) */
      if (!map[field]) {
        for (var j = 0; j < normalized.length; j++) {
          for (var a = 0; a < aliases.length; a++) {
            if (aliases[a].length >= 6 && normalized[j].n.indexOf(aliases[a]) === 0) { map[field] = normalized[j].raw; break; }
          }
          if (map[field]) break;
        }
      }
    }
    return map;
  }

  function parseNumber(v) {
    if (v == null) return NaN;
    var s = String(v).replace(/[₹,\s]/g, '');
    if (s === '' || s === '-' || s === 'NA' || s === 'N/A') return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  /* India-first date normalisation to YYYY-MM-DD. */
  function parseDate(v) {
    if (!v) return null;
    var s = String(v).trim().replace(/[.]/g, '-').replace(/\//g, '-');
    var parts = s.split(/[-\sT]/).filter(Boolean);
    if (parts.length < 3) return null;
    var y, m, d;
    if (parts[0].length === 4) { y = +parts[0]; m = +parts[1]; d = +parts[2]; }
    else if (parts[2].length === 4) {
      y = +parts[2];
      var p1 = +parts[0], p2 = +parts[1];
      if (p2 > 12 && p1 <= 12) { m = p1; d = p2; }   // MM-DD-YYYY
      else { d = p1; m = p2; }                       // DD-MM-YYYY (Indian default)
    } else return null;
    if (!(y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1) return null;
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
  }

  function unitMultiplier(unit) {
    var u = String(unit || '').toLowerCase();
    if (!u) return 1;
    if (u.indexOf('kg') !== -1 && u.indexOf('qtl') === -1 && u.indexOf('quintal') === -1) return 100; // ₹/kg -> ₹/qtl
    if (u.indexOf('ton') !== -1 || /\bmt\b/.test(u)) return 10;                                      // ₹/tonne -> ₹/qtl
    return 1;                                                                                        // assume quintal
  }

  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  }

  /**
   * Convert parsed CSV records into observation objects.
   * opts: { state, sourceLabel, confidence, createMarkets }
   */
  function toObservations(parsed, opts) {
    var options = opts || {};
    var headerMap = buildHeaderMap(parsed.headers);
    var state = options.state || 'Karnataka';
    var rows = [];
    var rejected = [];
    var seen = {};

    var required = ['market', 'crop', 'date'];
    var missingCols = required.filter(function (f) { return !headerMap[f]; });
    if (!headerMap.modal && !headerMap.min && !headerMap.max) missingCols.push('modal');
    if (missingCols.length) {
      return { rows: [], rejected: [], missingColumns: missingCols, headerMap: headerMap };
    }

    parsed.records.forEach(function (rec) {
      var marketName = pick(rec, 'market', headerMap);
      var cropName = pick(rec, 'crop', headerMap);
      var observedOn = parseDate(pick(rec, 'date', headerMap));

      if (!marketName || !cropName || !observedOn) {
        rejected.push({ row: rec.__row, reason: 'missing market / crop / valid date' });
        return;
      }

      var cropId = global.Catalog.matchCrop(cropName);
      if (!cropId) {
        rejected.push({ row: rec.__row, reason: 'crop not in catalog: "' + cropName + '"' });
        return;
      }

      var market = global.Markets.matchMarket(marketName, pick(rec, 'district', headerMap), pick(rec, 'state', headerMap) || state);
      if (!market) {
        var lat = parseNumber(pick(rec, 'lat', headerMap));
        var lng = parseNumber(pick(rec, 'lng', headerMap));
        if (options.createMarkets !== false && isFinite(lat) && isFinite(lng)) {
          market = global.Markets.addMarket({
            id: 'IMP-' + slug(marketName) + '-' + slug(pick(rec, 'district', headerMap) || 'na'),
            name: marketName,
            district: pick(rec, 'district', headerMap) || 'Unknown',
            state: pick(rec, 'state', headerMap) || state,
            lat: lat,
            lng: lng,
            type: 'Imported'
          });
        } else {
          rejected.push({ row: rec.__row, reason: 'market not found: "' + marketName + '" (add latitude/longitude columns to create it)' });
          return;
        }
      }

      var mult = unitMultiplier(pick(rec, 'unit', headerMap));
      var min = parseNumber(pick(rec, 'min', headerMap));
      var max = parseNumber(pick(rec, 'max', headerMap));
      var modal = parseNumber(pick(rec, 'modal', headerMap));
      if (!isFinite(modal)) modal = isFinite(min) && isFinite(max) ? (min + max) / 2 : NaN;
      if (!isFinite(modal) || modal <= 0) {
        rejected.push({ row: rec.__row, reason: 'no usable price' });
        return;
      }
      min = isFinite(min) ? min : modal;
      max = isFinite(max) ? max : modal;

      var arrivals = parseNumber(pick(rec, 'arrivals', headerMap));
      var variety = pick(rec, 'variety', headerMap) || global.Catalog.getCrop(cropId).varieties[0][0];

      var row = {
        id: 'I|' + market.id + '|' + cropId + '|' + observedOn,
        marketId: market.id,
        cropId: cropId,
        variety: variety,
        minPrice: Math.round(min * mult),
        maxPrice: Math.round(max * mult),
        modalPrice: Math.round(modal * mult),
        unit: 'INR/quintal',
        arrivalsQtl: isFinite(arrivals) ? Math.round(arrivals) : null,
        observedOn: observedOn,
        source: options.source || 'IMPORT',
        sourceLabel: options.sourceLabel || 'CSV import',
        confidence: options.confidence || 'medium'
      };

      if (row.minPrice > row.maxPrice) { var t = row.minPrice; row.minPrice = row.maxPrice; row.maxPrice = t; }
      if (row.modalPrice < row.minPrice) row.minPrice = row.modalPrice;
      if (row.modalPrice > row.maxPrice) row.maxPrice = row.modalPrice;

      var key = row.marketId + '|' + row.cropId + '|' + row.observedOn;
      if (seen[key] != null) {
        rows[seen[key]] = row;   // later row wins within the same file
      } else {
        seen[key] = rows.length;
        rows.push(row);
      }
    });

    return {
      rows: rows,
      rejected: rejected,
      missingColumns: [],
      headerMap: headerMap,
      mappedColumns: Object.keys(headerMap)
    };
  }

  global.Csv = {
    parse: parse,
    toObservations: toObservations,
    parseDate: parseDate,
    parseNumber: parseNumber,
    buildHeaderMap: buildHeaderMap,
    unitMultiplier: unitMultiplier
  };
})(window);
