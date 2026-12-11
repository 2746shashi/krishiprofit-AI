/* ============================================================
   i18n — lightweight in-page translator.
   English is the complete dictionary; Kannada/Hindi provide the
   farmer-facing labels and fall back to English per key.
   ============================================================ */
(function (global) {
  'use strict';

  var en = {
    'app.tagline': 'Highest net profit, not just highest price',
    'banner.demo': 'DEMO DATA — prices shown are synthetic samples for demonstration, not live mandi rates.',

    'nav.dashboard': 'Home',
    'nav.sell': 'Sell my crop',
    'nav.prices': 'Mandi prices',
    'nav.data': 'Data',
    'nav.profile': 'Farmer profile',

    'dash.title': 'Namaskara',
    'dash.sub': 'Tell us about your harvested crop and we will show you which market pays you the most after every expense.',
    'dash.cta': 'Find my best market',
    'dash.last': 'Your last recommendation',
    'dash.how': 'How this works',
    'dash.step1t': 'Enter crop',
    'dash.step1': 'Crop, variety, quantity in kg or quintals, and grade.',
    'dash.step2t': 'We add up every cost',
    'dash.step2': 'Transport by your vehicle, loading, mandi commission and cess, weighing charges, and in-transit wastage.',
    'dash.step3t': 'You get a ranked list',
    'dash.step3': 'Markets ordered by estimated net profit, with distance, data freshness and one-tap navigation.',
    'dash.quick': 'Quick actions',
    'dash.q1': "Browse today's mandi prices",
    'dash.q2': 'Import a price CSV / connect a live source',
    'dash.q3': 'Complete your farmer profile',
    'dash.fine': 'Everything is stored on this device only. No account, no upload of personal data.',

    'sell.title': 'Harvest details',
    'f.crop': 'Crop',
    'f.variety': 'Variety',
    'f.qty': 'Quantity you have',
    'f.kg': 'kg',
    'f.qtl': 'quintal',
    'f.ton': 'tonne',
    'f.grade': 'Quality / grade',
    'f.gradeA': 'A — best quality',
    'f.gradeB': 'B — average',
    'f.gradeC': 'C — mixed / lower',
    'f.district': 'Your district (farm location)',
    'f.date': 'Date you plan to sell',
    'f.vehicle': 'Transport vehicle',
    'f.transport': 'Transport cost, if you already know it (₹)',
    'f.location': 'Farm GPS location (optional — improves distance accuracy)',
    'f.gps': '📍 Use my location',
    'f.lat': 'Latitude',
    'f.lng': 'Longitude',
    'f.gpsNote': 'If GPS is not available, your district centre is used. Distances are road estimates.',
    'f.advanced': 'Advanced: market charges & assumptions',
    'f.commission': 'Commission (%)',
    'f.cess': 'Cess / other levy (%)',
    'f.loading': 'Loading (₹/quintal)',
    'f.unloading': 'Unloading (₹/quintal)',
    'f.wastage': 'Wastage in transit (%)',
    'f.misc': 'Weighing / other (₹/quintal)',
    'f.return': 'Vehicle is charged for the return trip too',
    'f.submit': 'Calculate my best market',
    'f.save': 'Save these settings',

    'r.ranked': 'All markets ranked by net profit',
    'r.market': 'Market',
    'r.distance': 'Distance',
    'r.modal': 'Modal ₹/qtl',
    'r.expected': 'Expected ₹/qtl',
    'r.gross': 'Gross ₹',
    'r.costs': 'Costs ₹',
    'r.net': 'Net profit ₹',
    'r.action': 'Action',
    'r.map': 'Map of your options',
    'r.mapNote': 'Tap a market bubble to see its breakdown. Bubble size = net profit.',

    'p.title': 'Mandi price board',
    'p.sourceFilter': 'Source',
    'p.all': 'All sources',
    'p.importedOnly': 'Imported / live only',
    'p.demoOnly': 'Demo only',
    'p.district': 'District',
    'p.variety': 'Variety',
    'p.min': 'Min ₹',
    'p.max': 'Max ₹',
    'p.arrivals': 'Arrivals (qtl)',
    'p.date': 'Observed',
    'p.source': 'Source',
    'p.fine': 'Prices are per quintal (100 kg), the standard Indian mandi unit. Rows marked DEMO are synthetic samples, not real rates.',

    'd.title': 'Where the prices come from',
    'd.sub': 'This build ships with clearly-labelled demo data. Real data enters the platform through the import panel or a live connector below.',
    'd.import': 'Import price file (CSV / Excel export)',
    'd.importSub': 'Export your mandi file as CSV, then drop it here. Column names like Market, Commodity, Variety, Modal_Price, Arrival_Date are detected automatically.',
    'd.choose': 'Choose a CSV file or drop it here',
    'd.template': 'Download sample CSV template',
    'd.clear': 'Remove imported rows',
    'd.live': 'Live connector (data.gov.in / AGMARKNET)',
    'd.liveSub': 'Paste your own data.gov.in API key to pull the current daily mandi price resource. Browsers usually block this call with CORS — if that happens you will see the exact reason below, and the CSV import path stays available.',
    'd.apiKey': 'data.gov.in API key',
    'd.fetch': 'Fetch latest prices',
    'd.dataset': 'Open the dataset page',
    'd.liveNote': 'A production deployment should call this API from a server (never from the browser) and cache the response daily.',
    'd.legend': 'Data confidence legend',
    'd.high': 'High',
    'd.highText': 'Live government API / official market feed.',
    'd.med': 'Medium',
    'd.medText': 'Admin CSV upload of an official price sheet.',
    'd.low': 'Low',
    'd.lowText': 'Synthetic demo sample or stale observation (> 3 days old).',

    'pr.title': 'Farmer registration',
    'pr.sub': 'Saved on this device only. Used to pre-fill your crop form and to centre your market search.',
    'pr.name': 'Full name',
    'pr.mobile': 'Mobile number',
    'pr.village': 'Village',
    'pr.taluk': 'Taluk',
    'pr.district': 'District',
    'pr.state': 'State',
    'pr.lang': 'Preferred language',
    'pr.farmSize': 'Land size (acres)',
    'pr.save': 'Save profile',
    'pr.clear': 'Delete my data',

    'foot.disclaimer': 'Estimates only. Net profit depends on actual auction price, moisture, grading at the gate and local charges. Always confirm rates with the market before transporting.',

    /* --- strings composed in app.js --- */
    'js.bestEybrow': 'Best net profit',
    'js.navigate': 'Navigate',
    'js.rows': 'rows',
    'js.markets': 'markets',
    'js.cropsTracked': 'Crops tracked',
    'js.priceRecords': 'Price records',
    'js.marketsTracked': 'Markets tracked',
    'js.lastUpdate': 'Latest observation',
    'js.none': 'Nothing yet',
    'js.you': 'You',
    'js.netProfit': 'Estimated net profit',
    'js.perQuintal': 'per quintal',
    'js.breakdown': 'Where the money goes',
    'js.grossValue': 'Sale value at that market',
    'js.transport': 'Transport',
    'js.loading': 'Loading + unloading',
    'js.commission': 'Mandi commission + cess',
    'js.wastage': 'Wastage in transit',
    'js.misc': 'Weighing / other charges',
    'js.totalCosts': 'Total costs',
    'js.breakEven': 'Break-even modal price',
    'js.assumptions': 'Assumptions',
    'js.noData': 'No price data for this crop yet. Import a CSV or pick another crop.',
    'js.why': 'Why this market',
    'js.stale': 'Price data is {n} days old — confirm before you load the truck.',
    'js.equal': 'Same profit',
    'js.saved': 'Saved',
    'js.profileSaved': 'Profile saved on this device.',
    'js.profileCleared': 'Your saved data was removed from this browser.',
    'js.importOk': 'Imported {n} price rows from {f}.',
    'js.importErr': 'Nothing was imported.',
    'js.removed': 'Imported rows removed.',
    'js.gpsFail': 'Could not read GPS. Using district centre instead.',
    'js.gpsOk': 'Location captured.',
    'js.demo': 'DEMO',
    'js.imported': 'IMPORTED',
    'js.trips': 'trip(s) of {cap} qtl',
    'js.days': 'days'
  };

  var kn = {
    'app.tagline': 'ಹೆಚ್ಚಿನ ಬೆಲೆ ಮಾತ್ರವಲ್ಲ — ಹೆಚ್ಚಿನ ನಿವ್ವಳ ಲಾಭ',
    'banner.demo': 'ಡೆಮೊ ಮಾಹಿತಿ — ತೋರಿಸಿದ ಬೆಲೆಗಳು ಪ್ರಾತ್ಯಕ್ಷಿಕೆಗಾಗಿ ಸೃಷ್ಟಿಸಿದ ಮಾದರಿ, ನಿಜವಾದ ಮಂಡಿ ದರಗಳಲ್ಲ.',
    'nav.dashboard': 'ಮುಖಪುಟ',
    'nav.sell': 'ಬೆಳೆ ಮಾರಾಟ',
    'nav.prices': 'ಮಂಡಿ ಬೆಲೆ',
    'nav.data': 'ಮಾಹಿತಿ',
    'nav.profile': 'ರೈತ ವಿವರ',
    'dash.title': 'ನಮಸ್ಕಾರ',
    'dash.sub': 'ನಿಮ್ಮ ಕಟಾವು ಬೆಳೆಯ ವಿವರ ನೀಡಿ — ಎಲ್ಲಾ ಖರ್ಚು ಬಿಟ್ಟು ಹೆಚ್ಚು ಲಾಭ ಕೊಡುವ ಮಂಡಿ ತೋರಿಸುತ್ತೇವೆ.',
    'dash.cta': 'ನನ್ನ ಉತ್ತಮ ಮಂಡಿ ಹುಡುಕಿ',
    'f.crop': 'ಬೆಳೆ',
    'f.variety': 'ತಳಿ',
    'f.qty': 'ನಿಮ್ಮಲ್ಲಿ ಇರುವ ಪ್ರಮಾಣ',
    'f.kg': 'ಕೆ.ಜಿ',
    'f.qtl': 'ಕ್ವಿಂಟಾಲ್',
    'f.ton': 'ಟನ್',
    'f.grade': 'ಗುಣಮಟ್ಟ',
    'f.gradeA': 'A — ಉತ್ತಮ ಗುಣಮಟ್ಟ',
    'f.gradeB': 'B — ಸಾಧಾರಣ',
    'f.gradeC': 'C — ಮಿಶ್ರ / ಕಡಿಮೆ',
    'f.district': 'ನಿಮ್ಮ ಜಿಲ್ಲೆ (ಜಮೀನಿನ ಸ್ಥಳ)',
    'f.date': 'ಮಾರಾಟ ಮಾಡುವ ದಿನಾಂಕ',
    'f.vehicle': 'ಸಾಗಣೆ ವಾಹನ',
    'f.transport': 'ಸಾಗಣೆ ಖರ್ಚು ತಿಳಿದಿದ್ದರೆ (₹)',
    'f.gps': '📍 ನನ್ನ ಸ್ಥಳ ಬಳಸಿ',
    'f.submit': 'ನನ್ನ ಉತ್ತಮ ಮಂಡಿ ಲೆಕ್ಕ ಹಾಕಿ',
    'f.save': 'ಈ ಆಯ್ಕೆ ಉಳಿಸಿ',
    'r.market': 'ಮಂಡಿ',
    'r.distance': 'ದೂರ',
    'r.net': 'ನಿವ್ವಳ ಲಾಭ ₹',
    'r.action': 'ಕ್ರಿಯೆ',
    'js.navigate': 'ದಾರಿ ತೋರಿಸಿ',
    'js.netProfit': 'ಅಂದಾಜು ನಿವ್ವಳ ಲಾಭ',
    'js.perQuintal': 'ಕ್ವಿಂಟಾಲ್‌ಗೆ',
    'pr.title': 'ರೈತ ನೋಂದಣಿ',
    'pr.name': 'ಪೂರ್ಣ ಹೆಸರು',
    'pr.mobile': 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    'pr.village': 'ಗ್ರಾಮ',
    'pr.taluk': 'ತಾಲೂಕು',
    'pr.district': 'ಜಿಲ್ಲೆ',
    'pr.state': 'ರಾಜ್ಯ',
    'pr.lang': 'ಇಷ್ಟದ ಭಾಷೆ',
    'pr.save': 'ಉಳಿಸಿ',
    'pr.clear': 'ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ',
    'foot.disclaimer': 'ಇದು ಅಂದಾಜು ಮಾತ್ರ. ನಿಜವಾದ ಹರಾಜು ಬೆಲೆ, ತೇವಾಂಶ, ದರ್ಜೆ ಮತ್ತು ಸ್ಥಳೀಯ ಶುಲ್ಕಗಳನ್ನು ಅವಲಂಬಿಸಿದೆ. ಸಾಗಿಸುವ ಮೊದಲು ಮಂಡಿಯಲ್ಲಿ ದರ ಖಚಿತಪಡಿಸಿ.'
  };

  var hi = {
    'app.tagline': 'सिर्फ ऊँचा भाव नहीं — सबसे ज़्यादा शुद्ध मुनाफ़ा',
    'banner.demo': 'डेमो डेटा — दिखाए गए भाव प्रदर्शन के लिए बनाए नमूने हैं, असली मंडी भाव नहीं।',
    'nav.dashboard': 'होम',
    'nav.sell': 'फसल बेचें',
    'nav.prices': 'मंडी भाव',
    'nav.data': 'डेटा',
    'nav.profile': 'किसान प्रोफ़ाइल',
    'dash.title': 'नमस्ते',
    'dash.sub': 'अपनी कटी फसल की जानकारी दें — हर खर्च घटाकर सबसे ज़्यादा मुनाफ़ा देने वाली मंडी बताएँगे।',
    'dash.cta': 'मेरी सबसे अच्छी मंडी खोजें',
    'f.crop': 'फसल',
    'f.variety': 'किस्म',
    'f.qty': 'आपके पास मात्रा',
    'f.kg': 'किलो',
    'f.qtl': 'क्विंटल',
    'f.ton': 'टन',
    'f.grade': 'गुणवत्ता',
    'f.gradeA': 'A — सबसे अच्छी',
    'f.gradeB': 'B — सामान्य',
    'f.gradeC': 'C — मिली-जुली / कम',
    'f.district': 'आपका जिला (खेत का स्थान)',
    'f.date': 'बेचने की तारीख़',
    'f.vehicle': 'परिवहन वाहन',
    'f.transport': 'परिवहन खर्च पता हो तो (₹)',
    'f.gps': '📍 मेरी लोकेशन लें',
    'f.submit': 'मेरी सबसे अच्छी मंडी निकालें',
    'f.save': 'ये सेटिंग सेव करें',
    'r.market': 'मंडी',
    'r.distance': 'दूरी',
    'r.net': 'शुद्ध मुनाफ़ा ₹',
    'r.action': 'कार्रवाई',
    'js.navigate': 'रास्ता देखें',
    'js.netProfit': 'अनुमानित शुद्ध मुनाफ़ा',
    'js.perQuintal': 'प्रति क्विंटल',
    'pr.title': 'किसान पंजीकरण',
    'pr.name': 'पूरा नाम',
    'pr.mobile': 'मोबाइल नंबर',
    'pr.village': 'गाँव',
    'pr.taluk': 'तहसील',
    'pr.district': 'जिला',
    'pr.state': 'राज्य',
    'pr.lang': 'पसंदीदा भाषा',
    'pr.save': 'सेव करें',
    'pr.clear': 'मेरा डेटा हटाएँ',
    'foot.disclaimer': 'यह केवल अनुमान है। असली नीलामी भाव, नमी, ग्रेडिंग और स्थानीय शुल्क पर निर्भर करता है। भेजने से पहले मंडी में भाव पक्का करें।'
  };

  var dicts = { en: en, kn: kn, hi: hi };
  var current = 'en';
  var listeners = [];

  function t(key, vars) {
    var d = dicts[current] || en;
    var s = d[key];
    if (s == null) s = en[key];
    if (s == null) s = key;
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) {
          s = s.split('{' + k + '}').join(String(vars[k]));
        }
      }
    }
    return s;
  }

  function apply(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    }
    var phs = scope.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < phs.length; j++) {
      phs[j].setAttribute('placeholder', t(phs[j].getAttribute('data-i18n-placeholder')));
    }
    document.documentElement.setAttribute('lang', current);
  }

  function setLang(lang) {
    current = dicts[lang] ? lang : 'en';
    apply(document);
    for (var i = 0; i < listeners.length; i++) listeners[i](current);
  }

  function onChange(fn) { listeners.push(fn); }
  function getLang() { return current; }

  global.I18N = { t: t, setLang: setLang, getLang: getLang, apply: apply, onChange: onChange };
})(window);
