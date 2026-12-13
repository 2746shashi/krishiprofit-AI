/* ============================================================
   store.js — device-local persistence.
   Uses localStorage when available (falls back to memory when a
   browser blocks storage, e.g. some private/incognito modes).
   No personal data ever leaves this device.
   ============================================================ */
(function (global) {
  'use strict';

  var memory = {};
  var available = (function () {
    try {
      var k = '__kp_test__';
      global.localStorage.setItem(k, '1');
      global.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  var KEY = {
    profile: 'kp.profile',
    assumptions: 'kp.assumptions',
    draft: 'kp.draft',
    lastRec: 'kp.lastRec',
    imports: 'kp.imports',
    lang: 'kp.lang',
    apiKey: 'kp.apiKey',
    token: 'kp.token',
    user: 'kp.user'
  };

  function read(key, fallback) {
    try {
      var raw = available ? global.localStorage.getItem(key) : memory[key];
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      var raw = JSON.stringify(value);
      if (available) global.localStorage.setItem(key, raw);
      else memory[key] = raw;
      return true;
    } catch (e) {
      return false;
    }
  }

  function remove(key) {
    try {
      if (available) global.localStorage.removeItem(key);
      else delete memory[key];
    } catch (e) { /* ignore */ }
  }

  var MAX_IMPORTS = 6000;

  global.Store = {
    available: available,
    getProfile: function () { return read(KEY.profile, null); },
    saveProfile: function (p) { return write(KEY.profile, p); },
    getAssumptions: function () { return read(KEY.assumptions, null); },
    saveAssumptions: function (a) { return write(KEY.assumptions, a); },
    getDraft: function () { return read(KEY.draft, null); },
    saveDraft: function (d) { return write(KEY.draft, d); },
    getLastRec: function () { return read(KEY.lastRec, null); },
    saveLastRec: function (r) { return write(KEY.lastRec, r); },
    getImports: function () {
      var rows = read(KEY.imports, []);
      return Array.isArray(rows) ? rows : [];
    },
    saveImports: function (rows) {
      var list = Array.isArray(rows) ? rows : [];
      if (list.length > MAX_IMPORTS) list = list.slice(list.length - MAX_IMPORTS);
      return write(KEY.imports, list);
    },
    getLang: function () { return read(KEY.lang, null); },
    saveLang: function (l) { return write(KEY.lang, l); },
    getApiKey: function () { return read(KEY.apiKey, null); },
    saveApiKey: function (k) { return write(KEY.apiKey, k); },
    getToken: function () { return read(KEY.token, null); },
    saveToken: function (t) { return write(KEY.token, t); },
    getUser: function () { return read(KEY.user, null); },
    saveUser: function (u) { return write(KEY.user, u); },
    clearSession: function () { remove(KEY.token); remove(KEY.user); },
    clearAll: function () {
      for (var k in KEY) if (Object.prototype.hasOwnProperty.call(KEY, k)) remove(KEY[k]);
      memory = {};
    }
  };
})(window);
