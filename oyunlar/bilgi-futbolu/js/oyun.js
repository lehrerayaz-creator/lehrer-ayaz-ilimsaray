/*
 * DKAB360 Bilgi Futbolu — Ana akış
 * Modlar: Bilgisayara Karşı (cpu), Sınıf Maçı (class), Bilgi Penaltıları (pens).
 * Tek bir requestAnimationFrame döngüsü ve tek seferlik olay dinleyicileri kullanılır;
 * yeniden başlatma yalnızca maç denetleyicisini değiştirir (sayaç/dinleyici çoğalmaz).
 */
(function (root) {
  'use strict';
  var DK = root.DK;
  var UI = DK.UI, Input = DK.Input, Sound = DK.Sound, Store = DK.Store;
  var STEP = 1 / 120;
  var RING = ['#ffe14d', '#5ce1ff'];
  /* Kurgusal oyuncu adları (kontrol edilen oyuncunun üstünde görünür) */
  var NAMES = [['Ali', 'Emir', 'Yusuf', 'Ömer', 'Kerem', 'Talha', 'Bora'], ['Mert', 'Hamza', 'Selim', 'Kaan', 'Eymen', 'Arda', 'Furkan']];
  var GK_COLORS = ['#f59e0b', '#22c55e', '#06b6d4', '#ec4899', '#a3e635', '#f4f4f4', '#222831'];

  function colorDist(a, b) {
    function rgb(h) { var n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    var x = rgb(a), y = rgb(b);
    return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]);
  }
  function makeKit(color) {
    var light = DK.lum(color) > 0.62;
    return { shirt: color, shorts: light ? '#1f2937' : '#f5f5f5', socks: color, trim: DK.shade(color, -0.35), numColor: light ? '#111' : '#fff' };
  }
  function gkKits(cA, cB) {
    var used = [];
    return [cA, cB].map(function () {
      var best = null, bd = -1;
      GK_COLORS.forEach(function (g) {
        if (used.indexOf(g) >= 0) return;
        var d = Math.min(colorDist(g, cA), colorDist(g, cB), colorDist(g, '#3c9a3f'));
        if (d > bd) { bd = d; best = g; }
      });
      used.push(best);
      return { shirt: best, shorts: '#222', socks: best, trim: DK.shade(best, -0.4), numColor: DK.lum(best) > 0.6 ? '#111' : '#fff' };
    });
  }
  /* Fizik adımı çalışmayan karede okunan tek seferlik basışlar (PAS, ŞUT basma/bırakma) sonraki kareye taşınır.
     Kare süresi adımdan (1/120 sn) kısa olduğunda (144 Hz ve üstü ekranlar) bazı karelerde adım çalışmaz; basışlar
     önceden bu karelerde okunup kayboluyordu (ölçülen: 144 Hz'de 20 PAS'tan 15'i, 240 Hz'de 8'i gerçekleşti). */
  function mergeEdges(cur, prev) {
    if (!prev) return cur;
    var out = [];
    for (var i = 0; i < 2; i++) {
      var a = cur[i], c = prev[i];
      if (!a || !c) { out.push(a || c || null); continue; }
      var r = {};
      for (var k in a) if (a.hasOwnProperty(k)) r[k] = a[k];
      r.pass = a.pass || c.pass;
      r.shootDown = a.shootDown || c.shootDown;
      r.shootUp = a.shootUp || c.shootUp;
      if (r.shootHold == null) r.shootHold = c.shootHold;
      r.any = a.any || c.any;
      out.push(r);
    }
    return out;
  }

  function noEdges(inp) {
    if (!inp) return inp;
    return { x: inp.x, y: inp.y, sprint: inp.sprint, shootHeld: inp.shootHeld, shootHold: inp.shootHold, pass: false, shootDown: false, shootUp: false };
  }

  var App = {
    settings: null, renderer: null, ctrl: null, demo: null, paused: false,
    last: 0, sawTouch: false, turnsPref: false, lastCfg: null
  };

  App.init = function () {
    this.settings = Store.loadSettings();
    Sound.setEnabled(this.settings.sound);
    Sound.setVolume(this.settings.volume);
    if (Sound.setAmbienceVolume) Sound.setAmbienceVolume(this.settings.ambience);
    var canvas = document.getElementById('game');
    // Gerçek 3D (WebGL); kullanılamıyorsa 2D yedek görünüm
    this.renderer = null; this.is3D = false; this.fallbackReason = '';
    if (DK.Renderer3D && DK.webglAvailable && DK.webglAvailable() && !/[?&]gorunum=2d/.test(root.location.search)) {
      try { this.renderer = new DK.Renderer3D(canvas); this.is3D = true; }
      catch (e) { this.renderer = null; this.fallbackReason = 'WebGL başlatılamadı: ' + (e && e.message ? e.message : e); if (root.console) console.warn(e); }
    } else this.fallbackReason = DK.Renderer3D ? 'Bu tarayıcıda WebGL (3D grafik) kullanılamıyor.' : '3D dosyaları yüklenemedi.';
    if (!this.renderer) {
      var gl3 = document.getElementById('game3d'); if (gl3 && gl3.parentNode) gl3.parentNode.removeChild(gl3);
      this.renderer = new DK.Renderer(canvas);
    }
    this.renderer.quality = this.settings.graphics;
    this.renderer.cameraMode = this.settings.camera;
    if (this.renderer.setQuality) this.renderer.setQuality(this.settings.graphics);
    this.renderer.setCamera(this.camFor(this.settings.camera));
    this.renderer.resize();
    this.renderer.setTeamColors(this.settings.teamA.color, this.settings.teamB.color);
    Input.init();
    Input.onCommand = this.onKey.bind(this);
    UI.init(this);

    var self = this;
    root.addEventListener('resize', function () { self.renderer.resize(); });
    root.addEventListener('blur', function () { self.onFocusLost(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) self.onFocusLost(); });
    function unlock(e) {
      Sound.unlock();
      if (e && (e.pointerType === 'touch' || e.pointerType === 'pen') && !self.sawTouch) {
        self.sawTouch = true;
        // kontrolleri olay bittikten sonra kur (olayın ortasında DOM değiştirilmez)
        if (self.ctrl && Input.layout === 'none') setTimeout(function () { if (self.ctrl) self.ctrl.applyTouchLayout(); }, 0);
      }
    }
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', function () { Sound.unlock(); }, true);
    // yanlışlıkla sayfa kaymasını ve yakınlaştırmayı engelle (kaydırılabilir paneller hariç)
    document.addEventListener('touchmove', function (e) {
      if (e.target && e.target.closest && e.target.closest('.scroll')) return;
      e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { if (!(e.target && e.target.closest && e.target.closest('input'))) e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); });
    // Sahadaki takım arkadaşına dokunarak pas: ekran noktası kameranın ters dönüşümüyle sahaya çevrilir
    canvas.addEventListener('pointerdown', function (e) { self.tapField(e); });

    this.startDemo();
    UI.showMenu();
    // 3D açılamadıysa nedeni ve yedek görünüm açıkça bildirilir
    if (!this.is3D) UI.banner('2D yedek görünüm', this.fallbackReason + ' Oyun 2D görünümle oynanabilir.', 6, true);
    root.requestAnimationFrame(this.loop.bind(this));
    // ses motoru ilk karelerden sonra, kullanıcı daha menüdeyken askıda kurulur (maçtaki ilk girdide donma olmasın)
    root.setTimeout(function () { Sound.prepare(); }, 600);
  };

  /* 2D yedek görünümde "sabit" ve "geniş" bütün sahayı gösteren kameradır */
  App.camFor = function (c) {
    if (this.is3D) return c;
    return c === 'sabit' || c === 'genis' ? 'genis' : 'yakin';
  };

  App.click = function () { Sound.unlock(); Sound.play('click'); };

  App.tapField = function (e) {
    var c = this.ctrl;
    if (!c || !c.m || this.paused || c.sub !== 'play') return;
    var w = this.renderer.screenToWorld(e.clientX, e.clientY);
    if (!w) return;
    var m = c.m;
    for (var ti = 0; ti < 2; ti++) {
      var t = m.teams[ti];
      if (!t.human || !m.ball.owner || m.ball.owner.team !== ti) continue;
      var best = -1, bd = 2.6;
      for (var i = 0; i < t.players.length; i++) {
        var q = t.players[i];
        if (q === m.ball.owner) continue;
        var d = Math.hypot(q.x - w.x, q.y - w.y);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0 && m.requestPass(ti, best)) { this.lastTap = { x: w.x, y: w.y, team: ti, target: best }; return; }
    }
  };

  App.updateSettings = function (patch) {
    var s = this.settings;
    for (var k in patch) if (patch.hasOwnProperty(k)) s[k] = patch[k];
    if (s.topics.length === 0) s.topics = ['inanc', 'sartlar', 'kuran', 'amentu'];
    Store.saveSettings(s);
    Sound.setEnabled(s.sound);
    Sound.setVolume(s.volume);
    if (Sound.setAmbienceVolume) Sound.setAmbienceVolume(s.ambience);
    if (patch.graphics) this.renderer.setQuality(s.graphics);
    if (patch.camera) this.renderer.setCamera(this.camFor(s.camera));
    if (patch.teamA || patch.teamB) this.renderer.setTeamColors(s.teamA.color, s.teamB.color);
    if (patch.touch && this.ctrl) this.ctrl.applyTouchLayout();
  };

  App.touchWanted = function () {
    var t = this.settings.touch;
    if (t === 'acik') return true;
    if (t === 'kapali') return false;
    var coarse = false;
    try { coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches; } catch (e) { coarse = false; }
    return this.sawTouch || coarse || (navigator.maxTouchPoints || 0) > 0;
  };

  App.view = function () {
    var s = this.settings;
    return { kits: [makeKit(s.teamA.color), makeKit(s.teamB.color)], gkKits: gkKits(s.teamA.color, s.teamB.color), ringColors: RING, names: NAMES };
  };

  /* ---------------- menü arka planı: bilgisayar–bilgisayar gösteri maçı ---------------- */
  App.startDemo = function () {
    this.demo = new DK.Match({ teams: [{ name: 'A' }, { name: 'B' }], humans: [false, false], levels: ['orta', 'orta'], halfLen: 1e9 });
    this.demoAcc = 0;
    this.renderer.updateCamera(0, this.demo, true);
  };

  /* ---------------- ana döngü ---------------- */
  App.loop = function (ts) {
    var dt = this.last ? (ts - this.last) / 1000 : 0;
    this.last = ts;
    this.frames = (this.frames || 0) + 1;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    try { this.frame(dt); } catch (e) { if (root.console) console.error(e && e.stack ? e.stack : e); }
    root.requestAnimationFrame(this.loop.bind(this));
  };

  App.frame = function (dt) {
    var amb = !!(this.ctrl && this.ctrl.m && !this.paused && this.ctrl.sub === 'play');
    if (amb !== this.ambOn) { this.ambOn = amb; Sound.ambience(amb); }
    // duraklatma, soru ekranı, ana menü ve sonuç ekranında maç sesleri (tribün tepkileri, ambiyans) susar
    var quiet = !this.ctrl || this.paused || this.ctrl.sub === 'quiz' || this.ctrl.sub === 'done';
    if (quiet && !this.quietOn) Sound.hush();
    this.quietOn = quiet;
    if (this.ctrl) {
      if (!this.paused) this.ctrl.update(dt);
      this.ctrl.render(this.paused ? 0 : dt);
      return;
    }
    if (this.demo) {
      this.demoAcc += dt;
      var n = 0;
      while (this.demoAcc >= STEP && n < 8) { this.demo.update(STEP, []); this.demo.events.length = 0; this.demoAcc -= STEP; n++; }
      this.renderer.updateCamera(dt, this.demo);
      this.renderer.render(this.demo, dt, this.demoView || (this.demoView = this.view()));
    }
  };

  /* ---------------- oyun başlatma ---------------- */
  App.startGame = function (mode, opts) {
    opts = opts || {};
    this.endGame();
    var cfg = { mode: mode, turns: !!opts.turns, swap: !!opts.swap, settings: JSON.parse(JSON.stringify(this.settings)) };
    this.lastCfg = cfg;
    UI.hideAll();
    UI.clearBanner();
    Input.setEnabled(true);
    this.paused = false;
    this.demoView = null;
    this.ctrl = mode === 'pens' ? new PensCtrl(this, cfg) : new MatchCtrl(this, cfg);
  };

  App.endGame = function () {
    Sound.hush();
    this.ambOn = false;   // bir sonraki maçta ambiyans yeniden (tek kopya) başlasın
    if (this.ctrl && this.ctrl.destroy) this.ctrl.destroy();
    this.ctrl = null;
    this.paused = false;
    UI.closeQuiz();
    UI.hidePause();
    UI.hideResults();
    UI.hideHud();
    UI.turnBadge(null);
    Input.buildTouch(document.getElementById('touch'), 'none');
    Input.clearAll();
  };

  App.toMenu = function () {
    this.endGame();
    this.startDemo();
    UI.showMenu();
  };

  App.restart = function () {
    var c = this.lastCfg;
    if (!c) return this.toMenu();
    this.startGame(c.mode, { turns: c.turns, swap: c.swap });
  };

  /* ---------------- duraklatma ve odak ---------------- */
  App.canPause = function () {
    return this.ctrl && this.ctrl.sub !== 'done' && this.ctrl.sub !== 'halftime';
  };
  App.togglePause = function () {
    if (this.paused) return this.resume();
    if (!this.canPause()) return;
    this.paused = true;
    Input.setEnabled(false);
    if (this.ctrl) this.ctrl.carryIn = null;   // duraklatmadan önce taşınan basış devamda tetiklenmesin
    var self = this;
    UI.showPause({
      onResume: function () { self.click(); self.resume(); },
      onRestart: function () { self.click(); self.restart(); },
      onMenu: function () { self.click(); self.toMenu(); }
    });
  };
  App.resume = function () {
    if (!this.paused) return;
    this.paused = false;
    UI.hidePause();
    Input.setEnabled(!UI.quizOpen());
    if (this.ctrl) this.ctrl.acc = 0;
  };
  App.onFocusLost = function () {
    Input.clearAll();
    if (this.ctrl && !this.paused && this.canPause()) this.togglePause();
  };

  /* ---------------- klavye komutları ---------------- */
  App.onKey = function (code, e) {
    if (this.paused) {
      if (code === 'KeyP' || code === 'Escape') { if (!e.repeat) this.resume(); return true; }
      return true;
    }
    if (UI.quizOpen()) {
      if (e.repeat) return true;
      return UI.quizKey(code);
    }
    if (this.ctrl) {
      if ((code === 'KeyP' || code === 'Escape') && !e.repeat) { this.togglePause(); return true; }
      return false;
    }
    if (code === 'Escape' && UI.isMenuOpen() && UI.isMenuOpen() !== 'scrMenu') { UI.showMenu(); return true; }
    return false;
  };

  /* ================================================================
   * Maç denetleyicisi (Bilgisayara Karşı ve Sınıf Maçı)
   * ================================================================ */
  function MatchCtrl(app, cfg) {
    this.app = app; this.cfg = cfg;
    var s = cfg.settings;
    this.s = s;
    this.mode = cfg.mode;
    this.turns = cfg.mode === 'class' && cfg.turns;
    var humans = cfg.mode === 'cpu' ? [true, false] : [true, true];
    var levels = cfg.mode === 'cpu' ? ['orta', s.difficulty] : ['orta', 'orta'];
    this.names = [s.teamA.name, s.teamB.name];
    this.colors = [s.teamA.color, s.teamB.color];
    this.m = new DK.Match({
      teams: [{ name: this.names[0] }, { name: this.names[1] }], humans: humans, levels: levels,
      durationMin: s.duration, firstKick: cfg.swap ? 1 : 0, offside: !!s.offside,
      // kolay seviyede öğrenci takımına pas ve nişan yardımı
      assist: cfg.mode === 'cpu' ? [s.difficulty === 'kolay', false] : [false, false],
      control: s.control === 'manuel' ? 'manuel' : 'yardimli'
    });
    // 3D görünümde duran top, kamera kadrajı yerleşmeden kullanılmaz
    this.m.waitCam = !!app.renderer.is3D;
    this.quiz = new DK.QuizManager(DK.SORULAR, s.topics);
    this.pen = new DK.PenaltyScene();
    this.view = app.view();
    this.view.labels = cfg.mode === 'class' && !this.turns ? ['1', '2'] : null;
    this.view.radar = s.radar !== false;   // saha radarı yalnızca maçta (menü gösterisi ve penaltılarda yok)
    // duran top ipucunda gösterilen tuş adları
    var both = { pass: 'F/K', shoot: 'G/L' };
    this.view.keys = app.touchWanted() ? [{ pass: 'PAS', shoot: 'ŞUT' }, { pass: 'PAS', shoot: 'ŞUT' }]
      : (cfg.mode === 'cpu' || this.turns) ? [both, both] : [{ pass: 'F', shoot: 'G' }, { pass: 'K', shoot: 'L' }];
    this.sub = 'play';
    this.knowledge = [0, 0];
    this.quizCount = 0;
    this.acc = 0;
    this.afterQuiz = null;
    this.activeTeam = -1;
    this.so = null;
    this.setupBreaks();
    app.renderer.setTeamColors(this.colors[0], this.colors[1]);
    if (app.renderer.setBoardContent) app.renderer.setBoardContent(0);   // panolara maç başı ayet/hadis dağıtımı
    app.renderer.updateCamera(0, this.m, true);
    UI.setupHud(this.names, this.colors);
    this.applyTouchLayout();
    if (this.turns) this.updateTurn(true);
    UI.banner(this.names[0] + ' – ' + this.names[1], s.duration + ' dakikalık maç başlıyor', 2.2, true);
  }
  var MC = MatchCtrl.prototype;

  MC.applyTouchLayout = function () {
    var el = document.getElementById('touch');
    if (!this.app.touchWanted()) { Input.buildTouch(el, 'none'); return; }
    if (this.sub === 'penalty' || this.sub === 'shootout') { Input.buildTouch(el, 'penalty'); return; }
    if (this.mode === 'class' && !this.turns) Input.buildTouch(el, 'dual', this.colors, [this.names[0], this.names[1]]);
    else Input.buildTouch(el, 'single', this.turns ? [this.colors[Math.max(0, this.activeTeam)]] : [RING[0]]);
  };

  MC.setupBreaks = function () {
    var n = this.s.breaks | 0, L = this.m.halfLen;
    this.breakTimes = [];
    for (var i = 0; i < n; i++) this.breakTimes.push(L * (i + 1) / (n + 1));
    this.nextBreak = 0; this.pending = false; this.pendingT = 0;
  };

  MC.updateTurn = function (force) {
    var m = this.m, pt = m.possessionTeam();
    if (pt === this.activeTeam && !force) return;
    this.activeTeam = pt;
    m.teams[pt].human = true; m.teams[pt].level = 'orta';
    m.teams[1 - pt].human = false; m.teams[1 - pt].level = 'kolay';
    m.teams[1 - pt].players.forEach(function (p) { p.ctrl = 'target'; p.charging = false; });
    UI.turnBadge('Sıra: ' + this.names[pt], this.colors[pt]);
    this.applyTouchLayout();
    Input.clearAll();
  };

  MC.inputs = function () {
    if (this.mode === 'cpu') return [Input.read(['k1', 'k2', 't1']), null];
    if (this.turns) {
      var arr = [null, null];
      arr[this.activeTeam] = Input.read(['k1', 'k2', 't1']);
      Input.read(['t2', 'kx']);
      return arr;
    }
    Input.read(['kx']);
    return [Input.read(['k1', 't1']), Input.read(['k2', 't2'])];
  };

  MC.update = function (dt) {
    if (this.sub !== 'play') this.carryIn = null;   // soru, devre arası, penaltı: taşınan basış sonradan tetiklenmesin
    if (this.sub === 'play') this.updatePlay(dt);
    else if (this.sub === 'quiz') UI.updateQuiz(dt);
    else if (this.sub === 'penalty' || this.sub === 'shootout') this.updatePenalty(dt);
    else if (this.sub === 'wait') { this.waitT -= dt; if (this.waitT <= 0) { var f = this.waitFn; this.waitFn = null; this.sub = 'idle'; f(); } }
  };

  MC.updatePlay = function (dt) {
    var m = this.m;
    if (this.turns) this.updateTurn(false);
    var inputs = mergeEdges(this.inputs(), this.carryIn);
    this.carryIn = null;
    // gol kutlaması: kullanıcı PAS / ŞUT ile atlayabilir (santra hemen hazırlanır)
    if (m.phase === 'goal') for (var gi = 0; gi < 2; gi++) { var ip = inputs[gi]; if (ip && (ip.pass || ip.shootDown)) m.skipGoal = true; }
    this.acc += dt;
    var n = 0;
    while (this.acc >= STEP && n < 8) {
      m.update(STEP, n === 0 ? inputs : [noEdges(inputs[0]), noEdges(inputs[1])]);
      this.acc -= STEP; n++;
      this.handleEvents();
      if (this.sub !== 'play') { this.acc = 0; return; }
    }
    if (n === 0) this.carryIn = inputs;   // adım çalışmadı: basışlar bir sonraki karede işlenir
    if (this.acc > STEP * 8) this.acc = 0;
    this.scheduleQuiz(dt);
  };

  MC.handleEvents = function () {
    var m = this.m, ev = m.events, self = this;
    m.events = [];
    // kaçan pozisyon (seyirci kısa tepki): direk, kurtarış ya da şuttan kısa süre sonra kale vuruşu/korner
    var chance = function (team) { if (team != null && self.app.renderer.crowdReact) self.app.renderer.crowdReact('firsat', team); };
    var recentShot = function () { return self.lastShot && m.time - self.lastShot.t < 2.5 ? self.lastShot : null; };
    ev.forEach(function (e) {
      switch (e.type) {
        case 'whistle': Sound.play('whistle', { len: e.len }); break;
        case 'kick': Sound.play('kick', { power: e.power, kind: e.kind }); if (e.kind === 'shot') self.lastShot = { team: e.team, t: m.time }; break;
        case 'post': Sound.play('post'); var rs = recentShot(); chance(rs ? rs.team : null); self.lastShot = null; break;
        case 'save': Sound.play('save'); chance(1 - e.team); self.lastShot = null; break;
        case 'goal':
          Sound.play('goal');
          self.app.renderer.goalCelebration(e.team, self.m.ball);
          var sc = self.m.scorer, nm = !e.own && sc && self.view.names && self.view.names[e.team] ? self.view.names[e.team][sc.idx] + ' ' + sc.num : null;
          var score = self.names[0] + ' ' + self.m.teams[0].score + ' – ' + self.m.teams[1].score + ' ' + self.names[1];
          UI.banner('GOL!', (nm ? nm + ' · ' : (e.own ? 'Kendi kalesine · ' : '')) + score, 2.0);
          break;
        case 'out':
          var rs2 = recentShot(); if (rs2 && (e.kind === 'goalkick' || e.kind === 'corner')) { chance(rs2.team); self.lastShot = null; }
          if (e.kind === 'freekick' || e.kind === 'penalty' || e.kind === 'offside') break;   // faul/ofsayt duyurusu ayrıca yapılır
          UI.toast(e.kind === 'throw' ? 'TAÇ' : e.kind === 'corner' ? 'KORNER' : 'KALE VURUŞU', self.names[e.team], 1.4);
          break;
        case 'foul':
          if (e.penalty) UI.banner('PENALTI!', 'Ceza sahasında faul · ' + self.names[e.victim], 1.8);
          else UI.toast('FAUL', 'Serbest vuruş: ' + self.names[e.victim], 1.6);
          break;
        case 'offside':
          UI.toast('OFSAYT', 'Serbest vuruş: ' + self.names[1 - e.team], 1.6);
          break;
        case 'halftime': self.onHalfEnd(1); break;
        case 'fulltime': self.onHalfEnd(2); break;
      }
    });
  };

  /* Bilgi molası: mümkünse top oyun dışındayken; 4 sn içinde duran top olmazsa güvenli bir anda;
     10 sn sonunda ise (şut havadayken veya gol anında değilse) her durumda. Devre sonunda bekleyen
     mola onHalfEnd içinde açılır; böylece ayarlanan hiçbir mola atlanmaz. */
  MC.scheduleQuiz = function (dt) {
    var m = this.m;
    if (this.sub !== 'play') return;
    if (this.nextBreak >= this.breakTimes.length && !this.pending) return;
    if (!this.pending && m.clock >= this.breakTimes[this.nextBreak]) { this.pending = true; this.pendingT = 0; }
    if (!this.pending) return;
    this.pendingT += dt;
    if (m.isStoppage() || (this.pendingT > 4 && m.isSafeForQuiz()) || (this.pendingT > 10 && m.canFreezeForQuiz())) this.openQuiz();
  };

  MC.quizTeam = function () { return this.mode === 'cpu' ? 0 : this.quizCount % 2; };

  MC.openQuiz = function () {
    var self = this, m = this.m;
    this.pending = false; this.nextBreak++;
    var prep = this.quiz.next();
    if (!prep) { UI.banner('Soru havuzu bitti', 'Bilgi molası atlandı', 1.6, true); this.continueAfterQuiz(); return; }
    var team = this.quizTeam();
    this.quizCount++;
    this.sub = 'quiz';
    Input.setEnabled(false);
    m.clearTransient();
    Sound.play('whistle', { len: 'short' });
    UI.showQuiz({
      title: 'BİLGİ MOLASI', prep: prep, teamName: this.names[team], teamColor: this.colors[team], timeLimit: this.s.qTime,
      okText: 'Doğru! ' + this.names[team] + ' Bilgi Penaltısı kazandı.',
      wrongText: 'Rakibe gol yazılmaz; maç kaldığı yerden devam eder.',
      onAnswer: function (i) {
        var ok = self.quiz.record(team, prep, i);
        if (ok) self.knowledge[team]++;
        Sound.play(ok ? 'correct' : 'wrong');
        return ok;
      },
      onBack: function (ok) {
        Input.setEnabled(true);
        if (ok) self.startBilgiPenalty(team);
        else self.continueAfterQuiz();
      }
    });
  };

  MC.continueAfterQuiz = function () {
    this.sub = 'play';
    UI.setHudVisible(true);
    this.acc = 0;
    this.m.clearTransient();
    Input.clearAll();
    this.applyTouchLayout();
    if (this.afterQuiz) { var h = this.afterQuiz; this.afterQuiz = null; this.onHalfEnd(h); }
  };

  MC.penHint = function (team) {
    if (this.mode === 'cpu') return 'G, L, Boşluk veya ŞUT düğmesi';
    return (team === 0 ? 'G' : 'L') + ', Boşluk veya ŞUT düğmesi';
  };
  MC.penSources = function (team) {
    if (this.mode === 'cpu' || this.turns) return ['k1', 'k2', 'kx', 't1', 't2'];
    return team === 0 ? ['k1', 'kx', 't1'] : ['k2', 'kx', 't1', 't2'];
  };

  MC.startBilgiPenalty = function (team) {
    var self = this;
    this.sub = 'penalty';
    this.penTeam = team;
    Input.clearAll();
    this.applyTouchLayout();
    UI.turnBadge(null);
    UI.setHudVisible(false);
    this.pen.start({
      shooterKit: this.view.kits[team], keeperKit: this.view.gkKits[1 - team],
      keeperLevel: this.mode === 'cpu' ? this.s.difficulty : 'orta',
      speedFactor: 0.85, auto: false, label: 'BİLGİ PENALTISI — ' + this.names[team], hint: this.penHint(team),
      onDone: function (scored) {
        self.m.applyPenaltyResult(team, scored);
        self.m.events = [];
        self.app.renderer.updateCamera(0, self.m, true);   // penaltı sahnesinden maç kamerasına doğrudan dönüş
        if (self.turns) { self.activeTeam = -1; self.updateTurn(true); }
        self.continueAfterQuiz();
      }
    });
  };

  MC.updatePenalty = function (dt) {
    var team = this.sub === 'shootout' ? this.so.turn : this.penTeam;
    var inp = Input.read(this.penSources(team));
    Input.read(['k1', 'k2', 'kx', 't1', 't2']);
    var ev = this.pen.update(dt, inp.shootDown || inp.pass);
    this.penSound(ev, team);
  };

  MC.penSound = function (ev, team) {
    if (!ev) return;
    if (ev === 'kick') Sound.play('kick', { power: 0.8, kind: 'shot' });
    else if (ev === 'lock') Sound.play('click');
    else if (ev === 'goal') {
      Sound.play('goal');
      this.app.renderer.crowdJump = 2;
      if (this.sub === 'penalty') UI.banner('GOL!', this.names[team] + ' – Bilgi Penaltısı', 1.6);
    } else if (ev === 'save') Sound.play('save');
    else if (ev === 'post') Sound.play('post');
    else if (ev === 'miss') Sound.play('save');
  };

  MC.onHalfEnd = function (h) {
    var self = this;
    if (this.pending) { this.afterQuiz = h; this.openQuiz(); return; }
    var m = this.m;
    if (h === 1) {
      this.sub = 'halftime';
      Sound.play('applause');
      Input.setEnabled(false);
      UI.banner('DEVRE ARASI', '', 1.2, true);
      if (this.app.renderer.setBoardContent) this.app.renderer.setBoardContent(1);   // devre arasında panolar yenilenir (oyun dururken)
      UI.showHalftime({ names: this.names, score: [m.teams[0].score, m.teams[1].score], knowledge: this.knowledge }, function () {
        self.app.click();
        m.startSecondHalf();
        m.events = [];
        self.setupBreaks();
        self.sub = 'play';
        self.acc = 0;
        Input.clearAll();
        Input.setEnabled(true);
        self.app.renderer.updateCamera(0, m, true);
        UI.banner('2. DEVRE', 'Kale değişti: ' + self.names[0] + ' ← sola, ' + self.names[1] + ' sağa →', 2.4, true);
        if (self.turns) { self.activeTeam = -1; self.updateTurn(true); }
      });
      return;
    }
    if (m.teams[0].score === m.teams[1].score && this.s.shootout) {
      this.sub = 'wait'; this.waitT = 1.6;
      UI.banner('BERABERLİK', 'Penaltı atışları başlıyor', 1.6, true);
      this.waitFn = function () { self.startShootout(); };
      return;
    }
    this.sub = 'wait'; this.waitT = 1.4;
    UI.banner('MAÇ BİTTİ', this.names[0] + ' ' + m.teams[0].score + ' – ' + m.teams[1].score + ' ' + this.names[1], 1.4, true);
    this.waitFn = function () { self.finish(); };
  };

  MC.startShootout = function () {
    this.so = new DK.Shootout(0);
    this.sub = 'shootout';
    UI.turnBadge(null);
    this.applyTouchLayout();
    this.nextShootKick();
  };

  MC.nextShootKick = function () {
    var self = this, t = this.so.turn;
    UI.showPenHud(this.names, this.colors, this.so, null);
    var auto = this.mode === 'cpu' && t === 1;
    Input.clearAll();
    this.pen.start({
      shooterKit: this.view.kits[t], keeperKit: this.view.gkKits[1 - t],
      keeperLevel: this.mode === 'cpu' && t === 0 ? this.s.difficulty : 'orta',
      speedFactor: 1, auto: auto, shooterName: this.names[t],
      label: 'PENALTI ATIŞLARI — ' + this.names[t], hint: this.penHint(t),
      onDone: function (scored) {
        self.so.record(scored);
        UI.showPenHud(self.names, self.colors, self.so, null);
        if (self.so.winner() >= 0) {
          self.sub = 'wait'; self.waitT = 0.9;
          self.waitFn = function () { self.finish(); };
        } else self.nextShootKick();
      }
    });
  };

  MC.finish = function () {
    var m = this.m;
    this.sub = 'done';
    this.pen.stop();
    Input.setEnabled(false);
    Input.buildTouch(document.getElementById('touch'), 'none');
    UI.turnBadge(null);
    var score = [m.teams[0].score, m.teams[1].score];
    var pens = this.so ? [this.so.goals(0), this.so.goals(1)] : null;
    var winner = score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : (this.so ? this.so.winner() : -1);
    var r = summary(this, score, pens, winner);
    saveHistory(r);
    showResults(this.app, r);
  };

  MC.render = function (dt) {
    var r = this.app.renderer;
    if (this.sub === 'penalty' || this.sub === 'shootout' || (this.sub === 'wait' && this.so)) {
      if (r.renderPenalty) r.renderPenalty(this.pen, dt, this.view); else this.pen.render(r.ctx, r.w, r.h, r.low(), r.time += dt);
      return;
    }
    if (this.sub === 'play' || this.sub === 'wait') r.updateCamera(dt, this.m);
    // Soru ve devre arasında maç tamamen durur: oyuncu, top, hakem ve kamera animasyonları da donar
    r.render(this.m, this.sub === 'play' || this.sub === 'wait' ? dt : 0, this.view);
    var m = this.m;
    UI.updateHud({
      score: [m.teams[0].score, m.teams[1].score], remaining: m.remaining(), half: m.half,
      knowledge: this.s.breaks > 0 ? this.knowledge : null, asked: this.quiz.stats.team.map(function (t) { return t.asked; }),
      names: this.names, cpu: this.mode === 'cpu'
    });
  };

  MC.destroy = function () { this.pen.stop(); };

  /* ================================================================
   * Bilgi Penaltıları modu
   * ================================================================ */
  function PensCtrl(app, cfg) {
    this.app = app; this.cfg = cfg; this.s = cfg.settings;
    this.mode = 'pens';
    this.names = [this.s.teamA.name, this.s.teamB.name];
    this.colors = [this.s.teamA.color, this.s.teamB.color];
    this.quiz = new DK.QuizManager(DK.SORULAR, this.s.topics);
    this.pen = new DK.PenaltyScene();
    this.so = new DK.Shootout(cfg.swap ? 1 : 0);
    this.view = app.view();
    this.knowledge = [0, 0];
    this.sub = 'idle';
    this.acc = 0;
    UI.hideHud();
    document.getElementById('hudBtns').classList.remove('hidden');
    UI.showPenHud(this.names, this.colors, this.so, this.knowledge);
    this.applyTouchLayout();
    var self = this;
    if (app.renderer.setBoardContent) app.renderer.setBoardContent(0);
    UI.banner('BİLGİ PENALTILARI', this.names[0] + ' – ' + this.names[1], 1.6, true);
    this.sub = 'wait'; this.waitT = 1.4; this.waitFn = function () { self.next(); };
  }
  var PC = PensCtrl.prototype;

  PC.applyTouchLayout = function () {
    Input.buildTouch(document.getElementById('touch'), this.app.touchWanted() && this.sub === 'penalty' ? 'penalty' : 'none');
  };

  PC.next = function () {
    var self = this, t = this.so.turn;
    UI.showPenHud(this.names, this.colors, this.so, this.knowledge);
    var prep = this.quiz.next();
    if (!prep) { UI.banner('Soru havuzu bitti', 'Atış sorusuz kullanılıyor', 1.4, true); this.kick(t, 1); return; }
    this.sub = 'quiz';
    this.applyTouchLayout();
    Input.setEnabled(false);
    UI.showQuiz({
      title: 'PENALTI SORUSU', prep: prep, teamName: this.names[t], teamColor: this.colors[t], timeLimit: this.s.qTime,
      okText: 'Doğru! Nişan göstergesi yavaş hareket edecek.',
      wrongText: 'Nişan göstergesi daha hızlı olacak ama yine de gol atabilirsin!',
      onAnswer: function (i) {
        var ok = self.quiz.record(t, prep, i);
        if (ok) self.knowledge[t]++;
        Sound.play(ok ? 'correct' : 'wrong');
        UI.showPenHud(self.names, self.colors, self.so, self.knowledge);
        return ok;
      },
      onBack: function (ok) { Input.setEnabled(true); self.kick(t, ok ? 0.55 : 1.5); }
    });
  };

  PC.kick = function (t, factor) {
    var self = this;
    this.sub = 'penalty';
    Input.clearAll();
    this.applyTouchLayout();
    this.pen.start({
      shooterKit: this.view.kits[t], keeperKit: this.view.gkKits[1 - t], keeperLevel: 'orta',
      keeperRig: this.app.renderer.rigs && this.app.renderer.rigs.pen[1],
      speedFactor: factor, auto: false, label: 'ATIŞ: ' + this.names[t], hint: 'G, L, Boşluk veya ŞUT düğmesi',
      onDone: function (scored) {
        self.so.record(scored);
        UI.showPenHud(self.names, self.colors, self.so, self.knowledge);
        self.sub = 'wait'; self.waitT = 0.5;
        self.waitFn = self.so.winner() >= 0 ? function () { self.finish(); } : function () { self.next(); };
      }
    });
  };

  PC.update = function (dt) {
    if (this.sub === 'quiz') UI.updateQuiz(dt);
    else if (this.sub === 'penalty') {
      var inp = Input.read(['k1', 'k2', 'kx', 't1', 't2']);
      var ev = this.pen.update(dt, inp.shootDown || inp.pass);
      MC.penSound.call(this, ev, this.so.turn);
    } else if (this.sub === 'wait') {
      this.waitT -= dt;
      if (this.waitT <= 0) { var f = this.waitFn; this.waitFn = null; this.sub = 'idle'; if (f) f(); }
    }
  };

  PC.render = function (dt) {
    if (this.sub === 'quiz') dt = 0;
    var r = this.app.renderer;
    r.time += dt;
    if (r.renderPenalty) { r.time -= dt; r.renderPenalty(this.pen, dt, this.view); } else this.pen.render(r.ctx, r.w, r.h, r.low(), r.time);
  };

  PC.finish = function () {
    this.sub = 'done';
    Input.setEnabled(false);
    Input.buildTouch(document.getElementById('touch'), 'none');
    var g = [this.so.goals(0), this.so.goals(1)];
    var r = summary(this, g, g, this.so.winner());
    saveHistory(r);
    showResults(this.app, r);
  };
  PC.destroy = function () { this.pen.stop(); };

  /* ---------------- ortak sonuç işlemleri ---------------- */
  function summary(c, score, pens, winner) {
    var st = c.quiz.stats;
    return {
      date: new Date().toISOString(), mode: c.mode, names: c.names.slice(), colors: c.colors.slice(),
      score: score, pens: pens, winner: winner, knowledge: c.knowledge.slice(),
      asked: st.team.map(function (t) { return t.asked; }), topic: st.topic, wrong: st.wrong
    };
  }
  function saveHistory(r) {
    Store.addHistory({ date: r.date, mode: r.mode, teams: r.names, score: r.score, pens: r.mode === 'pens' ? null : r.pens, knowledge: r.knowledge, asked: r.asked, winner: r.winner });
  }
  function showResults(app, r) {
    if (window.Sampiyon) {
      var sn = [0, 1].map(function (t) { return { ad: r.names[t], ham: 600 * r.knowledge[t] / Math.max(3, r.asked[t]) + (r.winner === t ? 400 : r.winner < 0 ? 200 : 0), dogru: r.knowledge[t], yanlis: r.asked[t] - r.knowledge[t] }; });
      if (r.mode === 'class') Sampiyon.grup(sn.map(function (s) { return { ad: s.ad, puan: s.ham, dogru: s.dogru, yanlis: s.yanlis }; })); else Sampiyon.bitir(r.mode === 'cpu' ? sn[0] : sn);
    }
    Sound.play('whistle', { len: 'final' });
    UI.showResults(r, {
      onRematch: function () { app.click(); var c = app.lastCfg; app.startGame(c.mode, { turns: c.turns, swap: !c.swap }); },
      onSame: function () { app.click(); app.toMenu(); UI.banner('Konular korundu', 'Yeni maç için bir mod seçin', 1.8, true); },
      onMenu: function () { app.click(); app.toMenu(); }
    });
  }

  DK.App = App;
  DK.MatchCtrl = MatchCtrl;
  DK.PensCtrl = PensCtrl;

  /* Test ve öğretmen için konsol yardımcıları (oyunu etkilemez) */
  DK.debug = {
    state: function () {
      var c = App.ctrl;
      return {
        scene: c ? c.mode : 'menu', sub: c ? c.sub : null, paused: App.paused,
        match: c && c.m ? c.m.snapshot() : null, quizOpen: UI.quizOpen(),
        knowledge: c ? c.knowledge : null, pending: c ? c.pending : null,
        shootout: c && c.so ? { k: c.so.k, turn: c.so.turn, winner: c.so.winner() } : null,
        pen: c && c.pen ? { active: c.pen.active, stage: c.pen.stage } : null
      };
    },
    /* Maçı hızlıca ileri sarar (yalnızca oyun alanı açıkken) */
    fastForward: function (sec) {
      var c = App.ctrl;
      if (!c || !c.m) return;
      var steps = Math.round(sec / STEP);
      for (var i = 0; i < steps && c.sub === 'play'; i++) {
        c.m.update(STEP, [null, null]);
        c.handleEvents();
        c.scheduleQuiz(STEP);
      }
    },
    forceQuiz: function () { var c = App.ctrl; if (c && c.sub === 'play') c.openQuiz(); },
    /* Ölçüm: gerçek kare hızı (requestAnimationFrame) ve ortalama çizim süresi */
    perf: function (ms) {
      ms = ms || 3000;
      var r = App.renderer, f0 = App.frames, st0 = { f: r.stats.frames, ms: r.stats.ms }, t0 = performance.now();
      return new Promise(function (res) {
        setTimeout(function () {
          var el = (performance.now() - t0) / 1000, nf = r.stats.frames - st0.f;
          res({ fps: +((App.frames - f0) / el).toFixed(1), renderMs: nf ? +((r.stats.ms - st0.ms) / nf).toFixed(2) : null, w: r.w, h: r.h, quality: r.quality, camera: r.cameraMode });
        }, ms);
      });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { App.init(); });
  else App.init();
})(window);
