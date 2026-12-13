/* ============================================================
   crops.js — reference catalog: crops, varieties, grades,
   transport vehicles and districts.
   `demoBase` is a *demo* reference price used only to generate
   synthetic observations. It is never displayed as a real rate.
   ============================================================ */
(function (global) {
  'use strict';

  var CROPS = [
    { id: 'tomato',   name: 'Tomato',    nameKn: 'ಟೊಮೇಟೊ',   nameHi: 'टमाटर',   category: 'Vegetables', demoBase: 1800,  varieties: [['Hybrid', 1.05], ['Local', 0.95], ['Cherry', 1.35]] },
    { id: 'onion',    name: 'Onion',     nameKn: 'ಈರುಳ್ಳಿ',   nameHi: 'प्याज़',  category: 'Vegetables', demoBase: 2600,  varieties: [['Bellary Red', 1.06], ['Local', 0.94], ['White', 0.9]] },
    { id: 'potato',   name: 'Potato',    nameKn: 'ಆಲೂಗಡ್ಡೆ', nameHi: 'आलू',    category: 'Vegetables', demoBase: 1500,  varieties: [['Jyoti', 1.0], ['Kufri', 1.05]] },
    { id: 'brinjal',  name: 'Brinjal',   nameKn: 'ಬದನೆಕಾಯಿ', nameHi: 'बैंगन',   category: 'Vegetables', demoBase: 1900,  varieties: [['Local', 1.0], ['Hybrid', 1.1]] },
    { id: 'beans',    name: 'Beans',     nameKn: 'ಹುರುಳಿಕಾಯಿ', nameHi: 'फलियाँ', category: 'Vegetables', demoBase: 5200, varieties: [['Local', 1.0], ['Hybrid', 1.08]] },
    { id: 'carrot',   name: 'Carrot',    nameKn: 'ಕ್ಯಾರೆಟ್', nameHi: 'गाजर',   category: 'Vegetables', demoBase: 3000,  varieties: [['Ooty', 1.05], ['Local', 0.95]] },
    { id: 'banana',   name: 'Banana',    nameKn: 'ಬಾಳೆಹಣ್ಣು', nameHi: 'केला',   category: 'Fruits',     demoBase: 2100,  varieties: [['Grand Naine', 1.0], ['Yelakki', 1.45], ['Robusta', 0.92]] },
    { id: 'mango',    name: 'Mango',     nameKn: 'ಮಾವು',     nameHi: 'आम',     category: 'Fruits',     demoBase: 4800,  varieties: [['Alphonso', 1.3], ['Banganapalli', 1.0], ['Totapuri', 0.8]] },
    { id: 'grapes',   name: 'Grapes',    nameKn: 'ದ್ರಾಕ್ಷಿ',  nameHi: 'अंगूर',  category: 'Fruits',     demoBase: 6200,  varieties: [['Thompson', 1.0], ['Bangalore Blue', 1.15]] },
    { id: 'paddy',    name: 'Paddy',     nameKn: 'ಭತ್ತ',      nameHi: 'धान',    category: 'Cereals',    demoBase: 2350,  varieties: [['Sona Masuri', 1.1], ['BPT 5204', 1.0], ['IR64', 0.92]] },
    { id: 'ragi',     name: 'Ragi',      nameKn: 'ರಾಗಿ',      nameHi: 'रागी',   category: 'Cereals',    demoBase: 3750,  varieties: [['Local', 1.0], ['Hybrid', 0.97]] },
    { id: 'maize',    name: 'Maize',     nameKn: 'ಮೆಕ್ಕೆಜೋಳ', nameHi: 'मक्का',  category: 'Cereals',    demoBase: 2250,  varieties: [['Yellow', 1.0], ['White', 1.04]] },
    { id: 'jowar',    name: 'Jowar',     nameKn: 'ಜೋಳ',      nameHi: 'ज्वार',  category: 'Cereals',    demoBase: 2900,  varieties: [['White', 1.02], ['Red', 0.96]] },
    { id: 'groundnut', name: 'Groundnut', nameKn: 'ಶೇಂಗಾ',     nameHi: 'मूँगफली', category: 'Oilseeds',  demoBase: 6600,  varieties: [['Kadiri', 1.05], ['Local', 0.95]] },
    { id: 'coconut',  name: 'Coconut',   nameKn: 'ತೆಂಗಿನಕಾಯಿ', nameHi: 'नारियल', category: 'Plantation', demoBase: 3100, varieties: [['Hybrid', 1.06], ['Local', 0.94]] },
    { id: 'chilli',   name: 'Chilli',    nameKn: 'ಮೆಣಸಿನಕಾಯಿ', nameHi: 'मिर्च', category: 'Spices',   demoBase: 11500, varieties: [['Byadgi', 1.25], ['Guntur', 1.0]] },
    { id: 'arecanut', name: 'Arecanut',  nameKn: 'ಅಡಿಕೆ',     nameHi: 'सुपारी', category: 'Plantation', demoBase: 32000, varieties: [['Rashi', 1.1], ['Local', 0.95]] },
    { id: 'cotton',   name: 'Cotton',    nameKn: 'ಹತ್ತಿ',      nameHi: 'कपास',   category: 'Fibre',      demoBase: 7100,  varieties: [['BT', 1.0], ['Desi', 0.94]] },
    { id: 'sugarcane', name: 'Sugarcane', nameKn: 'ಕಬ್ಬು',     nameHi: 'गन्ना',  category: 'Commercial', demoBase: 340,   varieties: [['Co 86032', 1.05], ['Local', 0.95]] },
    { id: 'ginger',   name: 'Ginger',    nameKn: 'ಶುಂಠಿ',     nameHi: 'अदरक',   category: 'Spices',     demoBase: 5400,  varieties: [['Rio de Janeiro', 1.05], ['Local', 0.93]] },
    { id: 'beans',name: 'Beans',nameKn: 'ಬೀನ್ಸ್',nameHi: 'सेम',category: 'Vegetables',demoBase: 4000,varieties: [['Beans (Whole)', 1.00]]},
    { id: 'beetroot',name: 'Beetroot',nameKn: 'ಬೀಟ್ರೂಟ್',nameHi: 'चुकंदर',category: 'Vegetables',demoBase: 1950,varieties: [['Beetroot', 1.00]]},
    { id:'beans',name:'Beans',nameKn:'ಬೀನ್ಸ್',nameHi:'सेम',category:'Vegetables',demoBase:4000,varieties:[['Beans (Whole)',1.00]]},
    {id:'beetroot',name:'Beetroot',nameKn:'ಬೀಟ್ರೂಟ್',nameHi:'चुकंदर',category:'Vegetables',demoBase:1950,varieties:[['Beetroot',1.00]]},
    {id:'bitter-gourd',name:'Bitter Gourd',nameKn:'ಹಾಗಲಕಾಯಿ',nameHi:'करेला',category:'Vegetables',demoBase:3300,varieties:[['Bitter Gourd',1.00]]},
    {id:'bottle-gourd',name:'Bottle Gourd',nameKn:'ಸೋರೆಕಾಯಿ',nameHi:'लौकी',category:'Vegetables',demoBase:1100,varieties:[['Bottle Gourd',1.00]]},
    {id:'brinjal',name:'Brinjal',nameKn:'ಬದನೆಕಾಯಿ',nameHi:'बैंगन',category:'Vegetables',demoBase:1600,varieties:[['Round',0.75],['Brinjal',1.25]]},
    {id:'bunch-beans',name:'Bunch Beans',nameKn:'ಬಂಚ್ ಬೀನ್ಸ್',nameHi:'बंच बीन्स',category:'Vegetables',demoBase:2500,varieties:[['Bunch Beans',1.00]]},
    {id:'cabbage',name:'Cabbage',nameKn:'ಎಲೆಕೋಸು',nameHi:'पत्ता गोभी',category:'Vegetables',demoBase:1200,varieties:[['Cabbage',1.00]]},
    {id:'capsicum',name:'Capsicum',nameKn:'ದೊಣ್ಣೆ ಮೆಣಸಿನಕಾಯಿ',nameHi:'शिमला मिर्च',category:'Vegetables',demoBase:5000,varieties:[['Capsicum',1.00]]},
    {id:'carrot',name:'Carrot',nameKn:'ಕ್ಯಾರೆಟ್',nameHi:'गाजर',category:'Vegetables',demoBase:5000,varieties:[['Carrot',1.00]]},
    {id:'cauliflower',name:'Cauliflower',nameKn:'ಹೂಕೋಸು',nameHi:'फूलगोभी',category:'Vegetables',demoBase:2400,varieties:[['Cauliflower',1.00]]},
    {id:'chilly-capsicum',name:'Chilly Capsicum',nameKn:'ಮೆಣಸಿನಕಾಯಿ ಕ್ಯಾಪ್ಸಿಕಂ',nameHi:'मिर्च कैप्सिकम',category:'Vegetables',demoBase:6000,varieties:[['Chilly Capsicum',1.00]]},
    {id:'cucumbar',name:'Cucumbar',nameKn:'ಸೌತೆಕಾಯಿ',nameHi:'खीरा',category:'Vegetables',demoBase:2200,varieties:[['Cucumbar',1.00]]},
    {id:'drum-stick',name:'Drum Stick',nameKn:'ನುಗ್ಗೆಕಾಯಿ',nameHi:'सहजन',category:'Vegetables',demoBase:2150,varieties:[['Drumstick',1.00]]},
    {id:'green-chilly',name:'Green Chilly',nameKn:'ಹಸಿರು ಮೆಣಸಿನಕಾಯಿ',nameHi:'हरी मिर्च',category:'Vegetables',demoBase:5000,varieties:[['Green Chilly',1.00]]},
    {id:'green-ginger',name:'Green Ginger',nameKn:'ಹಸಿಶುಂಠಿ',nameHi:'हरा अदरक',category:'Vegetables',demoBase:4500,varieties:[['Green Ginger',1.00]]},
    {id:'knool-khol',name:'Knool Khol',nameKn:'ನೂಲ್ ಕೋಲ್',nameHi:'गांठ गोभी',category:'Vegetables',demoBase:2000,varieties:[['Knool Khol',1.00]]},
    {id:'ladies-finger',name:'Ladies Finger',nameKn:'ಬೆಂಡೆಕಾಯಿ',nameHi:'भिंडी',category:'Vegetables',demoBase:3600,varieties:[['Ladies Finger',1.00]]},
    {id:'peas-wet',name:'Peas Wet',nameKn:'ಹಸಿ ಬಟಾಣಿ',nameHi:'हरी मटर',category:'Vegetables',demoBase:5000,varieties:[['Peas Wet',1.00]]},
    {id:'raddish',name:'Raddish',nameKn:'ಮೂಲಂಗಿ',nameHi:'मूली',category:'Vegetables',demoBase:2000,varieties:[['Raddish',1.00]]},
    {id:'ridgeguard',name:'Ridgeguard',nameKn:'ಹೀರೆಕಾಯಿ',nameHi:'तुरई',category:'Vegetables',demoBase:3600,varieties:[['Ridgeguard',1.00]]},
    {id:'seemebadanekai',name:'Seemebadanekai',nameKn:'ಸೀಮೆ ಬದನೆಕಾಯಿ',nameHi:'चायोटे',category:'Vegetables',demoBase:2000,varieties:[['Seemebadanekai',1.00]]},
    {id:'snakeguard',name:'Snakeguard',nameKn:'ಪಡುವಲಕಾಯಿ',nameHi:'चिचिंडा',category:'Vegetables',demoBase:2000,varieties:[['Snakeguard',1.00]]},
    {id:'thogarikai',name:'Thogarikai',nameKn:'ತೊಗರಿಕಾಯಿ',nameHi:'अरहर की फली',category:'Vegetables',demoBase:4400,varieties:[['Thogarikai',1.00]]},
  ];
  
  

  /* Grade multipliers applied to the modal price. */
  var GRADES = [
    { id: 'A', factor: 1.0,  label: 'A' },
    { id: 'B', factor: 0.92, label: 'B' },
    { id: 'C', factor: 0.82, label: 'C' }
  ];

  /* Transport presets. Rates are planning defaults the farmer can override.
     capacityQtl = how many quintals fit in one trip. */
  var VEHICLES = [
    { id: 'bullock',  name: 'Bullock cart',            capacityQtl: 5,   ratePerKm: 8,  note: 'Short hauls only' },
    { id: 'auto',     name: 'Auto / pickup (small)',    capacityQtl: 15,  ratePerKm: 14, note: 'Up to ~15 qtl' },
    { id: 'tractor',  name: 'Tractor trolley',         capacityQtl: 40,  ratePerKm: 22, note: 'Up to ~40 qtl' },
    { id: 'ace',      name: 'Mini truck (Tata Ace)',    capacityQtl: 25,  ratePerKm: 18, note: 'Up to ~25 qtl' },
    { id: 'lcv',      name: 'LCV 14 ft',               capacityQtl: 80,  ratePerKm: 32, note: 'Up to ~80 qtl' },
    { id: 'truck',    name: 'Truck 19 ft',             capacityQtl: 160, ratePerKm: 45, note: 'Up to ~160 qtl' },
    { id: 'own',      name: 'Own vehicle (fuel only)',  capacityQtl: 40,  ratePerKm: 11, note: 'You drive it yourself' }
  ];

  /* District centres used when GPS is unavailable. */
  var DISTRICTS = [
    { name: 'Bengaluru Urban', lat: 12.9716, lng: 77.5946 },
    { name: 'Bengaluru Rural', lat: 13.2845, lng: 77.6200 },
    { name: 'Mysuru',          lat: 12.2958, lng: 76.6394 },
    { name: 'Mandya',          lat: 12.5218, lng: 76.8951 },
    { name: 'Hassan',          lat: 13.0068, lng: 76.0996 },
    { name: 'Tumakuru',        lat: 13.3409, lng: 77.1010 },
    { name: 'Kolar',           lat: 13.1357, lng: 78.1326 },
    { name: 'Chikkaballapura', lat: 13.4355, lng: 77.7315 },
    { name: 'Davanagere',      lat: 14.4644, lng: 75.9218 },
    { name: 'Chitradurga',     lat: 14.2251, lng: 76.3980 },
    { name: 'Shivamogga',      lat: 13.9299, lng: 75.5681 },
    { name: 'Dharwad',         lat: 15.4589, lng: 75.0078 },
    { name: 'Belagavi',        lat: 15.8497, lng: 74.4977 },
    { name: 'Kalaburagi',      lat: 17.3297, lng: 76.8343 },
    { name: 'Vijayapura',      lat: 16.8302, lng: 75.7100 },
    { name: 'Raichur',         lat: 16.2076, lng: 77.3463 },
    { name: 'Ballari',         lat: 15.1394, lng: 76.9214 },
    { name: 'Koppal',          lat: 15.3500, lng: 76.1500 },
    { name: 'Bidar',           lat: 17.9104, lng: 77.5199 },
    { name: 'Dakshina Kannada', lat: 12.9141, lng: 74.8560 },
    { name: 'Udupi',           lat: 13.3409, lng: 74.7421 },
    { name: 'Chamarajanagara', lat: 11.9236, lng: 76.9450 }
  ];

  var byId = {};
  for (var i = 0; i < CROPS.length; i++) byId[CROPS[i].id] = CROPS[i];

  function getCrop(id) { return byId[id] || null; }

  function gradeFactor(gradeId) {
    for (var g = 0; g < GRADES.length; g++) if (GRADES[g].id === gradeId) return GRADES[g].factor;
    return 1;
  }

  function varietyFactor(cropId, varietyName) {
    var crop = getCrop(cropId);
    if (!crop || !varietyName) return 1;
    for (var v = 0; v < crop.varieties.length; v++) {
      if (crop.varieties[v][0] === varietyName) return crop.varieties[v][1];
    }
    return 1;
  }

  function getVehicle(id) {
    for (var v = 0; v < VEHICLES.length; v++) if (VEHICLES[v].id === id) return VEHICLES[v];
    return VEHICLES[2];
  }

  function districtCentre(name) {
    for (var d = 0; d < DISTRICTS.length; d++) if (DISTRICTS[d].name === name) return { lat: DISTRICTS[d].lat, lng: DISTRICTS[d].lng };
    return { lat: 12.9716, lng: 77.5946 };
  }

  /* Resolve a farmer-entered crop name to a catalog crop id. */
  function matchCrop(name) {
    if (!name) return null;
    var n = String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
    for (var c = 0; c < CROPS.length; c++) {
      var crop = CROPS[c];
      if (crop.id === n) return crop.id;
      if (crop.name.toLowerCase().replace(/[^a-z0-9]/g, '') === n) return crop.id;
      for (var vv = 0; vv < crop.varieties.length; vv++) {
        if (crop.varieties[vv][0].toLowerCase().replace(/[^a-z0-9]/g, '') === n) return crop.id;
      }
    }
    return null;
  }

  global.Catalog = {
    CROPS: CROPS,
    GRADES: GRADES,
    VEHICLES: VEHICLES,
    DISTRICTS: DISTRICTS,
    getCrop: getCrop,
    getVehicle: getVehicle,
    gradeFactor: gradeFactor,
    varietyFactor: varietyFactor,
    districtCentre: districtCentre,
    matchCrop: matchCrop
  };
})(window);
