/*
 * Ayarlar ve son 10 maçın özeti (localStorage). Depolama kullanılamazsa oyun bellekte çalışır.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var KEY_SET = 'dkab360_bilgifutbolu_ayarlar_v1';
  var KEY_HIS = 'dkab360_bilgifutbolu_gecmis_v1';
  var memory = {};

  var Store = { available: false };
  try {
    var t = '__dkab_test__';
    root.localStorage.setItem(t, '1');
    root.localStorage.removeItem(t);
    Store.available = true;
  } catch (e) { Store.available = false; }

  Store.get = function (key, def) {
    try {
      var raw = Store.available ? root.localStorage.getItem(key) : memory[key];
      if (raw == null) return def;
      return JSON.parse(raw);
    } catch (e) { return def; }
  };
  Store.set = function (key, val) {
    var raw = JSON.stringify(val);
    memory[key] = raw;
    if (!Store.available) return;
    try { root.localStorage.setItem(key, raw); } catch (e) { /* kota vb. — bellekte kalır */ }
  };

  Store.DEFAULTS = {
    teamA: { name: 'Kırmızı Şimşekler', color: '#d62828' },
    teamB: { name: 'Mavi Yıldızlar', color: '#1e5bd8' },
    duration: 4,
    difficulty: 'orta',
    qTime: 20,
    breaks: 2,
    topics: ['inanc', 'sartlar', 'kuran', 'amentu'],
    shootout: true,
    sound: true,
    volume: 0.7,
    graphics: 'yuksek',
    camera: 'yayin',
    ambience: 0.35,
    offside: false,
    touch: 'oto',
    radar: true,
    control: 'yardimli'
  };

  /* Dokunmatik ve kısa kenarı 600 CSS pikselden küçük ekran: telefon */
  Store.isPhone = function () {
    try {
      var sc = root.screen || {}, k = Math.min(sc.width || 9999, sc.height || 9999);
      return !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches) && k <= 600;
    } catch (e) { return false; }
  };

  Store.loadSettings = function () {
    var s = Store.get(KEY_SET, null) || {};
    var d = JSON.parse(JSON.stringify(Store.DEFAULTS));
    for (var k in d) if (d.hasOwnProperty(k) && s[k] !== undefined) d[k] = s[k];
    // doğrulama
    if ([2, 4, 6].indexOf(d.duration) < 0) d.duration = 4;
    if (s.graphics === undefined && Store.isPhone()) d.graphics = 'telefon';   // telefonda ilk açılış
    if (['yuksek', 'orta', 'dusuk', 'telefon'].indexOf(d.graphics) < 0) d.graphics = 'yuksek';
    if (['kolay', 'orta', 'zor'].indexOf(d.difficulty) < 0) d.difficulty = 'orta';
    if ([15, 20, 30, 0].indexOf(d.qTime) < 0) d.qTime = 20;
    if (d.camera === 'yakin') d.camera = 'yayin';
    if (['yayin', 'genis', 'sabit'].indexOf(d.camera) < 0) d.camera = 'yayin';
    d.ambience = typeof d.ambience === 'number' ? Math.max(0, Math.min(1, d.ambience)) : 0.35;
    d.offside = !!d.offside;
    d.radar = d.radar !== false;
    if (['yardimli', 'manuel'].indexOf(d.control) < 0) d.control = 'yardimli';
    d.breaks = Math.max(0, Math.min(4, d.breaks | 0));
    if (!Array.isArray(d.topics) || !d.topics.length) d.topics = Store.DEFAULTS.topics.slice();
    if (!d.teamA || !d.teamA.name) d.teamA = Store.DEFAULTS.teamA;
    if (!d.teamB || !d.teamB.name) d.teamB = Store.DEFAULTS.teamB;
    return d;
  };
  Store.saveSettings = function (s) { Store.set(KEY_SET, s); };

  Store.loadHistory = function () { var h = Store.get(KEY_HIS, []); return Array.isArray(h) ? h : []; };
  Store.addHistory = function (entry) {
    var h = Store.loadHistory();
    h.unshift(entry);
    if (h.length > 10) h = h.slice(0, 10);
    Store.set(KEY_HIS, h);
    return h;
  };
  Store.clearHistory = function () { Store.set(KEY_HIS, []); };

  DK.Store = Store;
})(window);
