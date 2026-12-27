/*
 * Arayüz ekranları: menü, maç öncesi, öğretmen ayarları, soru bankası, son maçlar, yardım,
 * skor tabelası, bilgi molası, devre arası, duraklatma ve sonuç ekranı.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var COLORS = [
    ['#d62828', 'Kırmızı'], ['#1e5bd8', 'Mavi'], ['#f2c418', 'Sarı'], ['#f77f00', 'Turuncu'],
    ['#7b2cbf', 'Mor'], ['#14b8a6', 'Turkuaz'], ['#f4f4f4', 'Beyaz'], ['#222831', 'Siyah'],
    ['#8b1e3f', 'Bordo'], ['#1b2a6b', 'Lacivert']
  ];
  var MODE_NAMES = { cpu: 'Bilgisayara Karşı', 'class': 'Sınıf Maçı', pens: 'Bilgi Penaltıları' };
  var LEVEL_NAMES = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  var UI = { app: null, q: null, qToken: 0, bannerTimer: null, hudCache: {} };
  UI.esc = esc;
  UI.fmtTime = fmtTime;
  UI.COLORS = COLORS;
  UI.MODE_NAMES = MODE_NAMES;

  UI.init = function (app) {
    this.app = app;
    var self = this;
    // menü
    Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (b) {
      b.addEventListener('click', function () { app.click(); self.showPrematch(b.getAttribute('data-mode')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function () { app.click(); self.open(b.getAttribute('data-go')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.js-full'), function (b) {
      b.addEventListener('click', function () { self.toggleFullscreen(); });
    });
    $('btnPause').addEventListener('click', function () { app.togglePause(); });
    // soru seçenekleri: click olayı dokunma ve fare için tek kez tetiklenir
    Array.prototype.forEach.call(document.querySelectorAll('.qopt'), function (b) {
      b.addEventListener('click', function () { self.quizAnswer(parseInt(b.getAttribute('data-i'), 10)); });
    });
    $('qBack').addEventListener('click', function () { self.quizBack(); });
    $('menuNote').textContent = DK.Store.available
      ? 'Ayarlar ve son 10 maç bu bilgisayarda saklanır. Öğrenci adı veya hesap gerekmez.'
      : 'Tarayıcı depolaması kapalı: ayarlar yalnızca bu oturumda geçerli. Oyun normal çalışır.';
  };

  /* ---------------- ekran yönetimi ---------------- */
  var MENU_SCREENS = ['scrMenu', 'scrPrematch', 'scrSettings', 'scrBank', 'scrHistory', 'scrHelp', 'scrPano'];
  UI.hideAll = function () {
    ['scrMenu', 'scrPrematch', 'scrSettings', 'scrBank', 'scrHistory', 'scrHelp', 'scrPano', 'scrHalf', 'scrResult', 'scrQuiz', 'scrPause']
      .forEach(function (id) { $(id).classList.add('hidden'); });
  };
  UI.showScreen = function (id) {
    MENU_SCREENS.forEach(function (s) { $(s).classList.toggle('hidden', s !== id); });
  };
  UI.isMenuOpen = function () {
    for (var i = 0; i < MENU_SCREENS.length; i++) if (!$(MENU_SCREENS[i]).classList.contains('hidden')) return MENU_SCREENS[i];
    return null;
  };
  UI.open = function (id) {
    if (id === 'scrSettings') this.renderSettings();
    if (id === 'scrBank') this.renderBank('all', false);
    if (id === 'scrHistory') this.renderHistory();
    if (id === 'scrHelp') this.renderHelp();
    if (id === 'scrPano') this.renderPano();
    this.showScreen(id);
    var el = $(id).querySelector('.scroll'); if (el) el.scrollTop = 0;
  };
  UI.showMenu = function () {
    this.hideAll();
    this.hideHud();
    this.showScreen('scrMenu');
  };

  UI.toggleFullscreen = function () {
    var d = document, el = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) {
        (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      } else {
        var f = el.requestFullscreen || el.webkitRequestFullscreen;
        if (f) {
          var p = f.call(el);
          var kilit = function () { try { var o = root.screen && root.screen.orientation; if (o && o.lock) { var r = o.lock('landscape'); if (r && r.catch) r.catch(function () { }); } } catch (e2) { /* desteklenmiyor */ } };
          if (p && p.then) p.then(kilit, function () { }); else kilit();
        }
      }
    } catch (e) { /* tam ekran desteklenmiyor */ }
  };

  function backHead(title, extra) {
    return '<div class="panel-head"><h2>' + esc(title) + '</h2><div class="btn-row" style="margin:0">' + (extra || '') +
      '<button type="button" class="btn js-back">← Ana Menü</button></div></div>';
  }
  UI.bindBack = function (root2) {
    var self = this;
    Array.prototype.forEach.call(root2.querySelectorAll('.js-back'), function (b) {
      b.addEventListener('click', function () { self.app.click(); self.showMenu(); });
    });
  };

  function seg(name, options, current) {
    return '<div class="seg" data-seg="' + name + '">' + options.map(function (o) {
      return '<button type="button" data-v="' + esc(String(o[0])) + '" class="' + (String(o[0]) === String(current) ? 'on' : '') + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function bindSeg(root2, name, cb) {
    var el = root2.querySelector('[data-seg="' + name + '"]');
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(el.querySelectorAll('button'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        cb(b.getAttribute('data-v'));
      });
    });
  }

  /* ---------------- maç öncesi ---------------- */
  UI.showPrematch = function (mode) {
    var app = this.app, s = app.settings, self = this;
    var body = $('preBody');
    var topics = s.topics.length === 4 ? 'Bütün ünite' : s.topics.map(function (k) { return DK.KONULAR[k]; }).join(', ');
    var html = '<div class="panel-head"><h2>' + esc(MODE_NAMES[mode]) + '</h2></div>';
    html += '<p style="font-size:1.25rem;margin:.2rem 0 1rem"><span class="swc" style="color:' + s.teamA.color + '">■</span> <b>' + esc(s.teamA.name) +
      '</b> &nbsp;—&nbsp; <span class="swc" style="color:' + s.teamB.color + '">■</span> <b>' + esc(mode === 'cpu' ? s.teamB.name + ' (Bilgisayar)' : s.teamB.name) + '</b></p>';
    if (mode === 'cpu') {
      html += '<div class="field"><span class="lbl">Rakip zorluğu</span>' + seg('diff', [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']], s.difficulty) + '</div>';
    }
    if (mode !== 'pens') html += '<div class="field"><span class="lbl">Kontrol yardımı</span>' + seg('ctl', [['yardimli', 'Yardımlı'], ['manuel', 'Tam Manuel']], s.control) + '<span class="small">Yardımlı: Seçili oyuncu 3 sn komut almazsa takım arkadaşları gibi kendiliğinden koşar ve pas verir, <b>şut çekmez</b>; herhangi bir tuşa ya da düğmeye basılınca kontrol hemen öğrenciye geçer. Tam Manuel: Seçili oyuncu yalnızca öğrencinin komutuyla hareket eder, kendiliğinden pas veya şut atmaz. Diğer takım arkadaşları iki seçenekte de kendiliğinden oynar.</span></div>';
    if (mode === 'class') {
      html += '<div class="field"><span class="lbl">Kontrol biçimi</span>' + seg('turns', [['0', 'Aynı Anda Oyna'], ['1', 'Sırayla Oyna']], app.turnsPref ? '1' : '0') +
        '<span class="small">Sırayla Oyna: Tek dokunuşu destekleyen akıllı tahtalar için. Topa sahip takımı öğrenciler yönetir, rakip takım kendiliğinden savunma yapar; iki takım aynı anda kontrol kullanmaz.</span></div>';
    }
    if (mode === 'pens') {
      html += '<p style="font-size:1.1rem">Takımlar sırayla soru cevaplar ve ardından penaltı kullanır. Doğru cevapta nişan göstergesi yavaşlar, yanlış cevapta hızlanır ama gol atmak yine mümkündür. Her takım 5 atış yapar; eşitlikte eşit sayıda atışla ani ölüm turu oynanır.</p>';
    } else {
      html += '<p class="small" style="font-size:1rem;margin-top:1rem">Süre: <b>' + s.duration + ' dk</b> (2 devre) · Bilgi molası: <b>' +
        (s.breaks ? s.breaks + ' / devre' : 'Kapalı') + '</b> · Soru süresi: <b>' + (s.qTime ? s.qTime + ' sn' : 'Süresiz') + '</b> · Beraberlikte penaltı: <b>' + (s.shootout ? 'Açık' : 'Kapalı') + '</b></p>';
    }
    html += '<p class="small" style="font-size:1rem">Konular: <b>' + esc(topics) + '</b></p>';
    html += '<div class="btn-row"><button type="button" class="primary js-start">Başla</button>' +
      '<button type="button" class="btn js-set">Öğretmen Ayarları</button><button type="button" class="btn js-back">← Geri</button></div>';
    body.innerHTML = html;
    bindSeg(body, 'diff', function (v) { app.updateSettings({ difficulty: v }); });
    bindSeg(body, 'turns', function (v) { app.turnsPref = v === '1'; });
    bindSeg(body, 'ctl', function (v) { app.updateSettings({ control: v }); });
    body.querySelector('.js-start').addEventListener('click', function () { app.click(); app.startGame(mode, { turns: app.turnsPref }); });
    body.querySelector('.js-set').addEventListener('click', function () { app.click(); self.open('scrSettings'); });
    this.bindBack(body);
    this.showScreen('scrPrematch');
  };

  /* ---------------- öğretmen ayarları ---------------- */
  UI.renderSettings = function () {
    var app = this.app, s = app.settings, self = this, body = $('setBody');
    function swatches(key, cur, other) {
      return '<div class="swatches" data-sw="' + key + '">' + COLORS.map(function (c) {
        return '<button type="button" class="swatch' + (c[0] === cur ? ' on' : '') + '" data-c="' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] +
          '" style="background:' + c[0] + '"' + (c[0] === other ? ' disabled' : '') + '></button>';
      }).join('') + '</div>';
    }
    var topicBtns = '<div class="seg" data-topics>' + Object.keys(DK.KONULAR).map(function (k) {
      return '<button type="button" data-t="' + k + '" class="' + (s.topics.indexOf(k) >= 0 ? 'on' : '') + '">' + esc(DK.KONULAR[k]) + '</button>';
    }).join('') + '<button type="button" data-t="all" class="' + (s.topics.length === 4 ? 'on' : '') + '">Bütün Ünite</button></div>';
    var html = backHead('Öğretmen Ayarları', '<button type="button" class="btn js-full2">Tam Ekran</button>');
    html += '<div class="form">';
    html += '<div class="field"><label for="inA">1. takım adı</label><input type="text" id="inA" maxlength="22" value="' + esc(s.teamA.name) + '">' + swatches('A', s.teamA.color, s.teamB.color) + '</div>';
    html += '<div class="field"><label for="inB">2. takım adı</label><input type="text" id="inB" maxlength="22" value="' + esc(s.teamB.name) + '">' + swatches('B', s.teamB.color, s.teamA.color) + '</div>';
    html += '<div class="field"><span class="lbl">Maç süresi (iki devre toplamı)</span>' + seg('dur', [[2, '2 dk'], [4, '4 dk'], [6, '6 dk']], s.duration) + '</div>';
    html += '<div class="field"><span class="lbl">Rakip zorluğu (Bilgisayara Karşı)</span>' + seg('diff', [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']], s.difficulty) + '</div>';
    html += '<div class="field"><span class="lbl">Soru cevap süresi</span>' + seg('qt', [[15, '15 sn'], [20, '20 sn'], [30, '30 sn'], [0, 'Süresiz']], s.qTime) + '</div>';
    html += '<div class="field"><span class="lbl">Devre başına bilgi molası</span>' + seg('br', [[0, 'Kapalı'], [1, '1'], [2, '2'], [3, '3'], [4, '4']], s.breaks) + '</div>';
    html += '<div class="field full"><span class="lbl">Konular</span>' + topicBtns + '</div>';
    html += '<div class="field"><span class="lbl">Beraberlikte penaltı atışları</span>' + seg('so', [['1', 'Açık'], ['0', 'Kapalı']], s.shootout ? '1' : '0') + '</div>';
    html += '<div class="field"><span class="lbl">Ses</span>' + seg('snd', [['1', 'Açık'], ['0', 'Kapalı']], s.sound ? '1' : '0') +
      '<label class="small" for="inVol">Efektler (düdük, vuruş, sorular)</label><input class="range" type="range" id="inVol" min="0" max="100" value="' + Math.round(s.volume * 100) + '" aria-label="Efekt ses düzeyi">' +
      '<label class="small" for="inAmb">Tribün ortam sesi</label><input class="range" type="range" id="inAmb" min="0" max="100" value="' + Math.round(s.ambience * 100) + '" aria-label="Tribün ses düzeyi"></div>';
    html += '<div class="field"><span class="lbl">Grafik kalitesi</span>' + seg('gfx', [['yuksek', 'Yüksek'], ['orta', 'Orta'], ['telefon', 'Telefon'], ['dusuk', 'Düşük (en akıcı)']], s.graphics) + '<span class="small">Orta ve düşükte önce gölge kalitesi, seyirci sayısı ve yedek kulübesi azalır; düşükte gölgeler kapanır. Telefon: seyirci en az, gölgeler ve yedek kulübesi kapalı, görüntü düşükten daha net (telefonda ilk açılışta seçilir). Top ve kontroller aynı akıcılıkta kalır.' + (app.is3D ? '' : ' <b>3D görünüm kullanılamıyor: ' + esc(app.fallbackReason || '') + ' 2D yedek görünüm açık.</b>') + '</span></div>';
    html += '<div class="field"><span class="lbl">Kamera</span>' + seg('cam', [['yayin', 'Yayın'], ['genis', 'Geniş Saha'], ['sabit', 'Tahta İçin Sabit']], s.camera) + '<span class="small">Yayın: topu yumuşakça izler. Geniş: daha yüksekten, daha çok saha. Sabit: bütün saha her an görünür.</span></div>';
    html += '<div class="field"><span class="lbl">Kontrol yardımı</span>' + seg('ctl', [['yardimli', 'Yardımlı'], ['manuel', 'Tam Manuel']], s.control) + '<span class="small">Yardımlı: Seçili oyuncu 3 sn komut almazsa takım arkadaşları gibi kendiliğinden koşar ve pas verir, <b>şut çekmez</b>; herhangi bir tuşa ya da düğmeye basılınca kontrol hemen öğrenciye geçer. Tam Manuel: Seçili oyuncu yalnızca öğrencinin komutuyla hareket eder, kendiliğinden pas veya şut atmaz. Diğer takım arkadaşları iki seçenekte de kendiliğinden oynar.</span></div>';
    html += '<div class="field"><span class="lbl">Ofsayt (gelişmiş)</span>' + seg('off', [['0', 'Kapalı'], ['1', 'Açık']], s.offside ? '1' : '0') + '<span class="small">Açıkken pas anında son savunmacının gerisinde bekleyen oyuncuya ofsayt verilir.</span></div>';
    html += '<div class="field"><span class="lbl">Saha radarı</span>' + seg('rad', [['1', 'Açık'], ['0', 'Kapalı']], s.radar ? '1' : '0') + '<span class="small">Sağ üstte küçük saha haritası: oyuncular, top ve kontrol ettiğiniz oyuncu.</span></div>';
    html += '<div class="field"><span class="lbl">Dokunmatik kontroller</span>' + seg('tc', [['oto', 'Otomatik'], ['acik', 'Her zaman göster'], ['kapali', 'Gizle']], s.touch) + '</div>';
    html += '<div class="field"><span class="lbl">Soru listesi</span><button type="button" class="btn js-bank">Soruları, cevapları ve açıklamaları görüntüle</button></div>';
    html += '</div>';
    html += '<div class="btn-row"><button type="button" class="btn js-reset">Varsayılan ayarlara dön</button><button type="button" class="primary js-back">Kaydet ve Dön</button></div>';
    html += '<p class="note">' + (DK.Store.available ? 'Ayarlar otomatik olarak bu bilgisayara kaydedilir.' : 'Tarayıcı depolaması kullanılamıyor; ayarlar bu oturumda geçerli.') + '</p>';
    body.innerHTML = html;
    this.bindBack(body);

    function nameHandler(id, key) {
      var el = $(id);
      el.addEventListener('input', function () {
        var v = el.value.replace(/\s+/g, ' ').trim();
        if (v) { var o = {}; o[key] = { name: v, color: s[key].color }; app.updateSettings(o); }
      });
      el.addEventListener('blur', function () {
        if (!el.value.trim()) { el.value = s[key].name; }
      });
    }
    nameHandler('inA', 'teamA'); nameHandler('inB', 'teamB');
    Array.prototype.forEach.call(body.querySelectorAll('[data-sw]'), function (wrap) {
      var key = wrap.getAttribute('data-sw') === 'A' ? 'teamA' : 'teamB';
      Array.prototype.forEach.call(wrap.querySelectorAll('.swatch'), function (b) {
        b.addEventListener('click', function () {
          var o = {}; o[key] = { name: s[key].name, color: b.getAttribute('data-c') };
          app.updateSettings(o);
          self.renderSettings();
        });
      });
    });
    bindSeg(body, 'dur', function (v) { app.updateSettings({ duration: +v }); });
    bindSeg(body, 'diff', function (v) { app.updateSettings({ difficulty: v }); });
    bindSeg(body, 'qt', function (v) { app.updateSettings({ qTime: +v }); });
    bindSeg(body, 'br', function (v) { app.updateSettings({ breaks: +v }); });
    bindSeg(body, 'so', function (v) { app.updateSettings({ shootout: v === '1' }); });
    bindSeg(body, 'snd', function (v) { app.updateSettings({ sound: v === '1' }); app.click(); });
    bindSeg(body, 'gfx', function (v) { app.updateSettings({ graphics: v }); });
    bindSeg(body, 'rad', function (v) { app.updateSettings({ radar: v === '1' }); });
    bindSeg(body, 'cam', function (v) { app.updateSettings({ camera: v }); });
    bindSeg(body, 'off', function (v) { app.updateSettings({ offside: v === '1' }); });
    bindSeg(body, 'ctl', function (v) { app.updateSettings({ control: v }); });
    bindSeg(body, 'tc', function (v) { app.updateSettings({ touch: v }); });
    $('inVol').addEventListener('input', function () { app.updateSettings({ volume: $('inVol').value / 100 }); });
    $('inVol').addEventListener('change', function () { app.click(); });
    $('inAmb').addEventListener('input', function () { app.updateSettings({ ambience: $('inAmb').value / 100 }); });
    var tw = body.querySelector('[data-topics]');
    Array.prototype.forEach.call(tw.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-t'), cur = s.topics.slice();
        if (t === 'all') cur = Object.keys(DK.KONULAR);
        else if (cur.length === 4) cur = [t];
        else if (cur.indexOf(t) >= 0) { if (cur.length > 1) cur.splice(cur.indexOf(t), 1); }
        else cur.push(t);
        app.updateSettings({ topics: cur });
        self.renderSettings();
      });
    });
    body.querySelector('.js-bank').addEventListener('click', function () { self.open('scrBank'); });
    body.querySelector('.js-full2').addEventListener('click', function () { self.toggleFullscreen(); });
    body.querySelector('.js-reset').addEventListener('click', function () {
      app.updateSettings(JSON.parse(JSON.stringify(DK.Store.DEFAULTS)));
      self.renderSettings();
    });
  };

  /* ---------------- soru bankası ---------------- */
  UI.renderBank = function (filter, hide) {
    var self = this, body = $('bankBody');
    var counts = {};
    DK.SORULAR.forEach(function (q) { counts[q.konu] = (counts[q.konu] || 0) + 1; });
    var opts = [['all', 'Tümü (' + DK.SORULAR.length + ')']].concat(Object.keys(DK.KONULAR).map(function (k) { return [k, DK.KONULAR[k] + ' (' + (counts[k] || 0) + ')']; }));
    var html = backHead('Soru Bankası', '<button type="button" class="btn js-hide">' + (hide ? 'Cevapları göster' : 'Cevapları gizle') + '</button>');
    html += seg('flt', opts, filter);
    html += '<p class="small">4. sınıf DKAB · 2. ünite “İslam’ı Tanıyalım”. Yeşil seçenek doğru cevaptır. Maçta seçenekler karıştırılır; doğru cevap eşleşmesi korunur. Kaynaklar: KAYNAKLAR.md</p>';
    html += '<div class="bank-list' + (hide ? ' hide-ans' : '') + '">';
    DK.SORULAR.filter(function (q) { return filter === 'all' || q.konu === filter; }).forEach(function (q) {
      html += '<div class="qcard"><div class="meta"><b>' + esc(q.id) + '</b><span>' + esc(DK.KONULAR[q.konu]) + '</span><span>Zorluk: ' + esc(q.zorluk) + '</span></div>' +
        '<div class="q">' + esc(q.soru) + '</div><ol type="A">' + q.secenekler.map(function (o, i) {
          return '<li class="' + (i === q.dogru ? 'ok' : '') + '">' + esc(o) + '</li>';
        }).join('') + '</ol><div class="exp">Açıklama: ' + esc(q.aciklama) + '</div></div>';
    });
    html += '</div>';
    body.innerHTML = html;
    this.bindBack(body);
    bindSeg(body, 'flt', function (v) { self.renderBank(v, hide); });
    body.querySelector('.js-hide').addEventListener('click', function () { self.renderBank(filter, !hide); });
  };

  /* ---------------- son maçlar ---------------- */
  UI.renderHistory = function () {
    var self = this, body = $('hisBody');
    var h = DK.Store.loadHistory();
    var html = backHead('Son Maçlar', h.length ? '<button type="button" class="btn js-clear">Geçmişi temizle</button>' : '');
    if (!h.length) html += '<p style="font-size:1.2rem">Henüz kayıtlı maç yok.</p>';
    else {
      html += '<table class="hist"><thead><tr><th>Tarih</th><th>Mod</th><th>Takımlar</th><th>Skor</th><th>Doğru cevap</th></tr></thead><tbody>';
      h.forEach(function (e) {
        var d = new Date(e.date);
        var ds = isNaN(d) ? '' : d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        var sc = e.score[0] + ' – ' + e.score[1] + (e.pens ? ' (pen. ' + e.pens[0] + '–' + e.pens[1] + ')' : '');
        html += '<tr><td>' + esc(ds) + '</td><td>' + esc(MODE_NAMES[e.mode] || e.mode) + '</td><td>' + esc(e.teams[0]) + ' – ' + esc(e.teams[1]) +
          '</td><td><b>' + esc(sc) + '</b></td><td>' + e.knowledge[0] + '/' + e.asked[0] + ' – ' + e.knowledge[1] + '/' + e.asked[1] + '</td></tr>';
      });
      html += '</tbody></table>';
    }
    body.innerHTML = html;
    this.bindBack(body);
    var c = body.querySelector('.js-clear');
    if (c) c.addEventListener('click', function () { DK.Store.clearHistory(); self.renderHistory(); });
  };

  /* ---------------- yardım ---------------- */
  UI.renderHelp = function () {
    var body = $('helpBody');
    body.innerHTML = backHead('Nasıl Oynanır?') +
      '<div class="res-grid">' +
      '<div class="res-box"><h4>Klavye</h4><table class="hist"><tr><th></th><th>1. oyuncu</th><th>2. oyuncu</th></tr>' +
      '<tr><td>Hareket</td><td>W A S D</td><td>Yön tuşları</td></tr>' +
      '<tr><td>Pas</td><td>F</td><td>K</td></tr>' +
      '<tr><td>Şut (basılı tut, bırak)</td><td>G</td><td>L</td></tr>' +
      '<tr><td>Sprint</td><td>H</td><td>J</td></tr>' +
      '<tr><td>Oyuncu değiştir</td><td>F (top sende değilken)</td><td>K (top sende değilken)</td></tr>' +
      '<tr><td>Top kapma atağı</td><td>G (top sende değilken)</td><td>L (top sende değilken)</td></tr></table>' +
      '<p>P: Duraklat · Esc: Menü · Bilgi molasında 1–4 veya A–D ile cevap, Enter ile “Sahaya Dön”. Penaltıda Boşluk da kullanılabilir.</p></div>' +
      '<div class="res-box"><h4>Dokunmatik / Akıllı tahta</h4><p>Sol alttaki büyük daireyi sürükleyerek koşun. <b>ŞUT</b> düğmesini basılı tutup bırakın: ne kadar uzun basarsanız şut o kadar sert olur. <b>PAS</b> topu takım arkadaşına gönderir; top sizde değilken topa en yakın oyuncuya geçer. <b>HIZ</b> kısa süreli sprint yaptırır.</p>' +
      '<p>Sınıf Maçı’nda sol kontroller 1. takımın, sağ kontroller 2. takımındır. Tek dokunuş destekleyen tahtalarda “Sırayla Oyna” seçeneğini kullanın.</p></div>' +
      '<div class="res-box"><h4>Bilgi molası</h4><p>Hakem düdük çaldığında maç tamamen durur ve dört seçenekli bir soru gelir. Doğru cevap veren takım <b>Bilgi Penaltısı</b> kazanır. Yanlış cevapta doğru cevap ve açıklama gösterilir; rakibe gol yazılmaz. “Sahaya Dön” ile maç kaldığı yerden sürer.</p></div>' +
      '<div class="res-box"><h4>Penaltı</h4><p>Önce sarı nişan göstergesi sağa sola gider: ŞUT ile yönü kilitleyin. Sonra yukarı aşağı gider: tekrar ŞUT ile yüksekliği kilitleyin. Direklerin dışı ve üst direğin üstü auttur.</p></div>' +
      '</div>';
    this.bindBack(body);
  };

  /* ---------------- panolardaki ayet ve hadisler ---------------- */
  UI.renderPano = function () {
    var body = $('panoBody'), list = DK.PanoIcerik || [];
    function kart(it) {
      var bolum = it.bolum ? (it.tur === 'ayet' ? 'mealinden bir bölüm' : 'hadisten bir bölüm') : '';
      return '<li class="pano-kart ' + it.tur + '"><p class="pano-metin">' + esc(it.metin) + '</p>' +
        '<p class="pano-kaynak">' + esc(it.kaynak) + (bolum ? ' <span class="pano-bolum">(' + bolum + ')</span>' : '') + '</p>' +
        // panoda bir bölüm yazıyorsa tam metin kartta doğrudan okunur (açılır bölüme gizlenmez)
        (it.bolum ? '<p class="pano-tam"><b>Tam metin:</b> ' + esc(it.tamMetin) + '</p>' : '') +
        (it.kisa ? '<p class="pano-tam"><b>Dar orta panoda:</b> ' + esc(it.kisa) + ' <span class="pano-bolum">(' + (it.tur === 'ayet' ? 'mealinden bir bölüm' : 'hadisten bir bölüm') + ')</span></p>' : '') +
        '<details><summary>Kaynak ve doğrulama</summary>' +
        '<p><b>Konu:</b> ' + esc(it.konu) + '</p>' +
        (it.ravi ? '<p><b>Rivayet:</b> ' + esc(it.ravi.replace(/:$/, '')) + '</p>' : '') +
        (it.derece ? '<p><b>Derece:</b> ' + esc(it.derece) + '</p>' : '') +
        '<p><b>Eser:</b> ' + esc(it.eser) + '</p>' +
        '<p><b>Bağlantı:</b> ' + it.baglanti.map(function (u) { return '<span class="pano-url">' + esc(u) + '</span>'; }).join('<br>') + '</p>' +
        '<p><b>Doğrulama:</b> ' + esc(it.dogrulama) + '</p></details></li>';
    }
    var ayet = list.filter(function (x) { return x.tur === 'ayet'; }), hadis = list.filter(function (x) { return x.tur === 'hadis'; });
    body.innerHTML = backHead('Panolardaki Ayet ve Hadisler') +
      '<p class="pano-giris">Saha kenarındaki panolarda reklam yerine bu ' + list.length + ' içerik yer alır. Panolar her maçın başında ve devre arasında yeniden dağıtılır. ' +
      'Ayet mealleri Diyanet İşleri Başkanlığı mealinden, hadisler Sahîh-i Buhârî ve Sahîh-i Müslim’den (sahih) alınmıştır; metinler değiştirilmeden yazılır. ' +
      'Kısa olan orta panoda bazı içeriklerin yalnızca bir cümlesi “bölüm” notuyla yazılır; tam metin aşağıdaki kartta okunur. ' +
      'Kaynak bağlantıları ve doğrulama bilgileri için bir kartın “Kaynak ve doğrulama” bölümünü açın.</p>' +
      '<h3 class="pano-baslik">Ayet mealleri (' + ayet.length + ')</h3><ol class="pano-liste">' + ayet.map(kart).join('') + '</ol>' +
      '<h3 class="pano-baslik">Hadisler (' + hadis.length + ')</h3><ol class="pano-liste">' + hadis.map(kart).join('') + '</ol>';
    this.bindBack(body);
  };

  /* ---------------- skor tabelası ---------------- */
  UI.setupHud = function (names, colors, knowledgeLabel) {
    $('hud').classList.remove('hidden');
    $('hudBtns').classList.remove('hidden');
    $('penHud').classList.add('hidden');
    var a = $('hudA'), b = $('hudB');
    a.querySelector('.nm').textContent = names[0];
    b.querySelector('.nm').textContent = names[1];
    a.querySelector('.sw').style.background = colors[0];
    b.querySelector('.sw').style.background = colors[1];
    this.hudCache = { knowledgeLabel: knowledgeLabel };
  };
  UI.setHudVisible = function (v) { $('hud').classList.toggle('hidden', !v); };
  UI.hideHud = function () {
    $('hud').classList.add('hidden');
    $('hudBtns').classList.add('hidden');
    $('penHud').classList.add('hidden');
    $('turnBadge').classList.add('hidden');
  };
  UI.updateHud = function (d) {
    var c = this.hudCache;
    var clock = fmtTime(d.remaining);
    if (c.sa !== d.score[0]) { c.sa = d.score[0]; $('hudA').querySelector('.sc').textContent = d.score[0]; }
    if (c.sb !== d.score[1]) { c.sb = d.score[1]; $('hudB').querySelector('.sc').textContent = d.score[1]; }
    if (c.clock !== clock) { c.clock = clock; $('hudClock').textContent = clock; }
    var half = d.half + '. Devre';
    if (c.half !== half) { c.half = half; $('hudHalf').textContent = half; }
    var sub = d.knowledge ? 'Doğru cevap: ' + d.names[0] + ' ' + d.knowledge[0] + ' · ' + d.names[1] + ' ' + d.knowledge[1] : '';
    if (d.cpu && d.knowledge) sub = 'Doğru cevap: ' + d.knowledge[0] + ' / ' + d.asked[0];
    if (c.sub !== sub) { c.sub = sub; $('hudSub').textContent = sub; }
  };
  UI.turnBadge = function (text, color) {
    var el = $('turnBadge');
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text;
    el.style.borderLeftColor = color;
    el.classList.remove('hidden');
  };

  UI.banner = function (b1, b2, dur, small) {
    var el = $('banner');
    el.innerHTML = '<div class="b1">' + esc(b1) + '</div>' + (b2 ? '<div class="b2">' + esc(b2) + '</div>' : '');
    el.classList.toggle('small', !!small);
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(function () { el.classList.remove('show'); }, (dur || 1.6) * 1000);
  };
  /* Kısa bildirim (taç, korner, faul): ekranın üstünde küçük şerit, oyunu örtmez */
  UI.toast = function (t1, t2, dur) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.innerHTML = '<span class="t1">' + esc(t1) + '</span>' + (t2 ? '<span class="t2">' + esc(t2) + '</span>' : '');
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(function () { el.classList.remove('show'); }, (dur || 1.4) * 1000);
  };
  UI.clearBanner = function () { clearTimeout(this.bannerTimer); $('banner').classList.remove('show'); var t = document.getElementById('toast'); if (t) t.classList.remove('show'); };

  /* ---------------- penaltı tablosu ---------------- */
  UI.showPenHud = function (names, colors, so, knowledge) {
    var el = $('penHud');
    $('hud').classList.add('hidden');
    $('hudBtns').classList.remove('hidden');
    var html = '', open = so.winner() < 0;
    var n = Math.max(5, so.k[0].length, so.k[1].length);
    if (open) n = Math.max(n, so.k[so.turn].length + 1);
    for (var t = 0; t < 2; t++) {
      var kicks = so.k[t];
      var dots = '';
      for (var i = 0; i < n; i++) {
        var cls = i < kicks.length ? (kicks[i] ? 'g' : 'm') : (i === kicks.length && so.turn === t && open ? 'next' : '');
        dots += '<span class="dot ' + cls + '"></span>';
      }
      html += '<span class="nm" style="color:' + colors[t] + '">' + esc(names[t]) + '</span><span class="dots">' + dots + '</span><span class="tot">' + so.goals(t) + '</span>';
    }
    if (knowledge) html += '<span class="kn">Doğru cevap: ' + esc(names[0]) + ' ' + knowledge[0] + ' · ' + esc(names[1]) + ' ' + knowledge[1] + '</span>';
    el.innerHTML = html;
    el.classList.remove('hidden');
  };
  UI.hidePenHud = function () { $('penHud').classList.add('hidden'); };

  /* ---------------- bilgi molası ---------------- */
  /* o: { title, prep, teamName, teamColor, timeLimit, onAnswer(i)->bool, onBack(ok), okText, wrongText } */
  UI.showQuiz = function (o) {
    var token = ++this.qToken;
    this.q = { o: o, answered: false, left: o.timeLimit || 0, ok: null, token: token, since: 0 };
    var scr = $('scrQuiz');
    scr.classList.remove('answered');
    $('qTitle').textContent = o.title || 'BİLGİ MOLASI';
    $('qTeam').textContent = o.teamName;
    $('qTeam').style.background = o.teamColor;
    $('qTeam').style.color = DK.lum(o.teamColor) > 0.6 ? '#111' : '#fff';
    $('qTopic').textContent = DK.KONULAR[o.prep.q.konu];
    $('qText').textContent = o.prep.q.soru;
    var btns = document.querySelectorAll('.qopt');
    for (var i = 0; i < 4; i++) {
      btns[i].querySelector('.qt').textContent = o.prep.options[i];
      btns[i].className = 'qopt';
      btns[i].disabled = false;
    }
    $('qFb').classList.add('hidden');
    $('qBarWrap').classList.toggle('hidden', !o.timeLimit);
    $('qBar').style.transform = 'scaleX(1)';
    $('qTimer').textContent = o.timeLimit ? o.timeLimit : '∞';
    $('qTimer').classList.remove('low');
    scr.classList.remove('hidden');
  };
  UI.quizOpen = function () { return !!this.q; };
  UI.updateQuiz = function (dt) {
    var q = this.q;
    if (!q) return;
    q.since += dt;
    if (q.answered || !q.o.timeLimit) return;
    q.left -= dt;
    var f = Math.max(0, q.left / q.o.timeLimit);
    $('qBar').style.transform = 'scaleX(' + f.toFixed(3) + ')';
    var sec = Math.max(0, Math.ceil(q.left));
    var t = $('qTimer');
    if (t.textContent !== String(sec)) t.textContent = sec;
    t.classList.toggle('low', q.left <= 5);
    if (q.left <= 0) this.quizAnswer(null);
  };
  UI.quizAnswer = function (i) {
    var q = this.q;
    if (!q || q.answered) return;          // dokunma + klavye ile ikinci cevap engellenir
    if (i !== null && q.since < 0.25) return; // açılış anındaki yanlışlıkla basışı yok say
    q.answered = true;
    q.since = 0;
    var o = q.o, prep = o.prep;
    var ok = o.onAnswer(i);
    q.ok = ok;
    var btns = document.querySelectorAll('.qopt');
    for (var k = 0; k < 4; k++) {
      btns[k].disabled = true;
      if (k === prep.correctIndex) btns[k].classList.add('correct');
      else if (k === i) btns[k].classList.add('wrong');
      else btns[k].classList.add('faded');
    }
    var title = $('qFbTitle');
    if (ok) {
      title.textContent = o.okText || 'Doğru cevap!';
      title.className = 'fb-title ok';
    } else {
      title.textContent = (i === null ? 'Süre doldu. ' : 'Yanlış cevap. ') + 'Doğru cevap: ' + prep.correctText;
      title.className = 'fb-title no';
    }
    $('qFbExp').textContent = prep.q.aciklama + (ok ? '' : (o.wrongText ? ' ' + o.wrongText : ''));
    $('qBarWrap').classList.add('hidden');
    $('scrQuiz').classList.add('answered');
    $('qFb').classList.remove('hidden');
  };
  UI.quizBack = function () {
    var q = this.q;
    if (!q || !q.answered || q.since < 0.35) return;
    this.q = null;
    $('scrQuiz').classList.add('hidden');
    q.o.onBack(q.ok);
  };
  UI.closeQuiz = function () { this.q = null; $('scrQuiz').classList.add('hidden'); };
  UI.quizKey = function (code) {
    if (!this.q) return false;
    var map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
    if (map.hasOwnProperty(code)) { this.quizAnswer(map[code]); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { this.quizBack(); return true; }
    return true;   // soru açıkken diğer bütün kısayollar devre dışı
  };

  /* ---------------- devre arası ---------------- */
  UI.showHalftime = function (d, onContinue) {
    var body = $('halfBody');
    body.innerHTML = '<h2 style="text-align:center;font-size:2.2rem">Devre Arası</h2>' +
      '<div class="res-score"><div class="t">' + esc(d.names[0]) + '</div><div class="n">' + d.score[0] + ' – ' + d.score[1] + '</div><div class="t">' + esc(d.names[1]) + '</div></div>' +
      '<p style="text-align:center;font-size:1.2rem">Doğru cevaplar: <b>' + esc(d.names[0]) + ' ' + d.knowledge[0] + '</b> · <b>' + esc(d.names[1]) + ' ' + d.knowledge[1] + '</b></p>' +
      '<p style="text-align:center;font-size:1.15rem"><b>Kale değişiyor:</b> 2. devrede ' + esc(d.names[0]) + ' ← sola, ' + esc(d.names[1]) + ' sağa → hücum edecek.</p>' +
      '<div class="btn-row"><button type="button" class="primary js-go">2. Devreyi Başlat</button></div>';
    $('scrHalf').classList.remove('hidden');
    var done = false;
    body.querySelector('.js-go').addEventListener('click', function () {
      if (done) return; done = true;
      $('scrHalf').classList.add('hidden');
      onContinue();
    });
  };

  /* ---------------- duraklatma ---------------- */
  UI.showPause = function (h) {
    var app = this.app, body = $('pauseBody'), self = this;
    body.innerHTML = '<h2 style="text-align:center;font-size:2.2rem">Oyun Duraklatıldı</h2>' +
      '<div class="btn-row" style="flex-direction:column;align-items:stretch">' +
      '<button type="button" class="primary js-resume">Devam Et</button>' +
      '<button type="button" class="btn js-restart">Maçı Yeniden Başlat</button>' +
      '<button type="button" class="btn js-sound">Ses: ' + (app.settings.sound ? 'Açık' : 'Kapalı') + '</button>' +
      '<button type="button" class="btn js-full3">Tam Ekran</button>' +
      '<button type="button" class="btn js-menu">Ana Menüye Dön</button></div>' +
      '<p class="note">P: devam · Klavye: WASD/F/G/H ve yön tuşları/K/L/J</p>';
    $('scrPause').classList.remove('hidden');
    body.querySelector('.js-resume').addEventListener('click', h.onResume);
    body.querySelector('.js-restart').addEventListener('click', h.onRestart);
    body.querySelector('.js-menu').addEventListener('click', h.onMenu);
    body.querySelector('.js-full3').addEventListener('click', function () { self.toggleFullscreen(); });
    body.querySelector('.js-sound').addEventListener('click', function (e) {
      app.updateSettings({ sound: !app.settings.sound });
      e.target.textContent = 'Ses: ' + (app.settings.sound ? 'Açık' : 'Kapalı');
    });
  };
  UI.hidePause = function () { $('scrPause').classList.add('hidden'); };

  /* ---------------- sonuç ---------------- */
  UI.showResults = function (r, h) {
    var body = $('resBody');
    var html = '<h2 style="text-align:center;font-size:2.2rem;margin-bottom:.2rem">Maç Sonucu</h2>';
    html += '<div class="res-score"><div class="t" style="color:' + r.colors[0] + '">' + esc(r.names[0]) + '</div><div class="n">' +
      r.score[0] + ' – ' + r.score[1] + '</div><div class="t" style="color:' + r.colors[1] + '">' + esc(r.names[1]) + '</div></div>';
    if (r.pens && r.mode !== 'pens') html += '<p style="text-align:center;font-size:1.3rem;margin:0">Penaltılar: <b>' + r.pens[0] + ' – ' + r.pens[1] + '</b></p>';
    html += '<div class="res-win">' + (r.winner >= 0 ? 'Kazanan: ' + esc(r.names[r.winner]) + ' 🏆' : 'Berabere') + '</div>';
    html += '<div class="res-grid">';
    html += '<div class="res-box"><h4>Doğru cevap sayısı</h4>';
    for (var t = 0; t < 2; t++) {
      if (r.mode === 'cpu' && t === 1) continue;
      var a = r.asked[t], c = r.knowledge[t];
      html += '<div><b>' + esc(r.names[t]) + ':</b> ' + c + ' / ' + a + '</div><div class="bar"><div style="width:' + (a ? Math.round(100 * c / a) : 0) + '%"></div></div>';
    }
    html += '</div><div class="res-box"><h4>Konulara göre başarı</h4>';
    var any = false;
    Object.keys(DK.KONULAR).forEach(function (k) {
      var s = r.topic[k];
      if (!s || !s.asked) return;
      any = true;
      html += '<div>' + esc(DK.KONULAR[k]) + ': <b>' + s.correct + ' / ' + s.asked + '</b></div><div class="bar"><div style="width:' + Math.round(100 * s.correct / s.asked) + '%"></div></div>';
    });
    if (!any) html += '<div class="small">Bu maçta soru sorulmadı.</div>';
    html += '</div></div>';
    html += '<div class="res-box" style="margin-top:1rem"><h4>Yanlış cevaplanan sorular</h4>';
    if (!r.wrong.length) html += '<div>Yanlış cevaplanan soru yok. Tebrikler!</div>';
    r.wrong.forEach(function (w) {
      html += '<div class="wrong-item"><div class="wq">' + esc(w.soru) + '</div><div>' + esc(r.names[w.team]) + ' cevabı: ' + esc(w.verilen) +
        '</div><div class="wa">Doğru cevap: ' + esc(w.dogru) + '</div><div class="we">' + esc(w.aciklama) + '</div></div>';
    });
    html += '</div>';
    html += '<div class="btn-row"><button type="button" class="primary js-re">Rövanş</button><button type="button" class="btn js-same">Aynı Konularla Yeniden Oyna</button><button type="button" class="btn js-menu">Ana Menü</button></div>';
    body.innerHTML = html;
    body.scrollTop = 0;
    $('scrResult').classList.remove('hidden');
    body.querySelector('.js-re').addEventListener('click', h.onRematch);
    body.querySelector('.js-same').addEventListener('click', h.onSame);
    body.querySelector('.js-menu').addEventListener('click', h.onMenu);
  };
  UI.hideResults = function () { $('scrResult').classList.add('hidden'); };

  DK.UI = UI;
})(window);
