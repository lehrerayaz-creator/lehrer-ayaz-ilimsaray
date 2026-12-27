/*
 * DKAB360 Bilgi Futbolu — 3D çizimci (WebGL)
 * DK.Renderer (2D) ile aynı arayüz: render, updateCamera, screenToWorld, worldToScreen, setQuality,
 * setCamera, setTeamColors, resize, goalCelebration, renderPenalty, low, stats.
 * Yazılar (oyuncu adı, şut gücü, penaltı nişanı) şeffaf 2D katmanda çizilir.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var T = root.THREE;
  var F = DK.FIELD;

  DK.webglAvailable = function () {
    try {
      if (!T) return false;
      var c = document.createElement('canvas');
      return !!(root.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  };
  if (!T) return;

  var IK = DK.ik3d;
  var clamp = IK.clamp, lerp = IK.lerp, sstep = IK.sstep, angDiff = IK.angDiff;
  var QN = { yuksek: 2, orta: 1, dusuk: 0, telefon: 0 };   // telefon: düşük ile aynı sahne ayrıntısı, daha net çözünürlük
  var CAMS = { yayin: 1, genis: 1, sabit: 1 };

  function W(x, y, z, out) { return (out || new T.Vector3()).set(x - F.cx, z || 0, y - F.cy); }

  /* ---------------- top dokusu: kesik ikosahedron (12 beşgen) ---------------- */
  function ballTexture() {
    var w = 512, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    var t = (1 + Math.sqrt(5)) / 2;
    var P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .map(function (v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
    for (var y = 0; y < h; y++) {
      var lat = (0.5 - (y + 0.5) / h) * Math.PI;
      for (var x = 0; x < w; x++) {
        var lon = ((x + 0.5) / w) * Math.PI * 2;
        var vx = Math.cos(lat) * Math.cos(lon), vy = Math.sin(lat), vz = Math.cos(lat) * Math.sin(lon);
        var best = -2, second = -2;
        for (var k = 0; k < 12; k++) {
          var dd = vx * P[k][0] + vy * P[k][1] + vz * P[k][2];
          if (dd > best) { second = best; best = dd; } else if (dd > second) second = dd;
        }
        var ang = Math.acos(Math.min(1, best));
        var col;
        if (ang < 0.33) col = [28, 30, 36];                     // beşgen panel
        else if (best - second < 0.012 || Math.abs(ang - 0.33) < 0.015) col = [150, 154, 160];   // dikiş
        else col = [244, 244, 240];
        var i = (y * w + x) * 4;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }

  /* ---------------- çizimci ---------------- */
  function Renderer3D(overlay) {
    var self = this;
    this.ov = overlay;
    this.ctx = overlay.getContext('2d');
    this.glc = document.createElement('canvas');
    this.glc.id = 'game3d';
    this.glc.setAttribute('aria-hidden', 'true');
    overlay.parentNode.insertBefore(this.glc, overlay);
    this.gl = new T.WebGLRenderer({ canvas: this.glc, antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: false });
    this.gl.outputColorSpace = T.SRGBColorSpace;
    this.gl.toneMapping = T.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.05;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFSoftShadowMap;
    this.quality = 'yuksek';
    this.cameraMode = 'yayin';
    this.teamColors = ['#d62828', '#1e5bd8'];
    this.time = 0; this.crowdJump = 0;
    this.stats = { frames: 0, ms: 0 };
    this.confetti = [];
    this.w = 0; this.h = 0; this.cw = 0; this.ch = 0; this.dpr = 1;
    this.is3D = true;

    var sc = this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(25, 16 / 9, 0.5, 1500);
    this.cs = null;   // kamera durumu (updateCamera)
    // ışık: gökyüzü + güneş (bütün sahnede tek yön)
    this.hemi = new T.HemisphereLight('#e3eeff', '#5b7a3c', 1.05); sc.add(this.hemi);
    var sun = this.sun = new T.DirectionalLight('#fff3df', 2.6);
    sun.position.set(-38, 70, 34); sun.target.position.set(0, 0, 0);
    sc.add(sun); sc.add(sun.target);
    var sh = sun.shadow.camera; sh.left = -75; sh.right = 75; sh.top = 60; sh.bottom = -60; sh.near = 10; sh.far = 220;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;

    this.stadium = new DK.Stadium3D(sc, 2, this.teamColors);

    // top
    this.ballMesh = new T.Mesh(new T.SphereGeometry(F.ballR, 32, 16), new T.MeshStandardMaterial({ map: ballTexture(), roughness: 0.42, metalness: 0 }));
    this.ballMesh.castShadow = true; sc.add(this.ballMesh);
    this.ballShadow = new T.Mesh(new T.CircleGeometry(F.ballR * 1.1, 16), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false }));
    this.ballShadow.rotation.x = -Math.PI / 2; sc.add(this.ballShadow);
    // kontrol halkaları
    this.rings = [0, 1].map(function () {
      var m = new T.Mesh(new T.RingGeometry(0.62, 0.78, 40), new T.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.95, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; sc.add(m);
      var arrow = new T.Mesh(new T.CircleGeometry(0.22, 3), m.material); arrow.rotation.x = -Math.PI / 2; arrow.renderOrder = 3; m.add(arrow);
      arrow.position.set(0, 1.0, 0.002); arrow.rotation.set(0, 0, Math.PI / 2);
      m.userData.arrow = arrow;
      return m;
    });
    // serbest vuruş nişan oku
    this.aimArrow = new T.Mesh(new T.PlaneGeometry(1, 0.22), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
    this.aimArrow.rotation.x = -Math.PI / 2; this.aimArrow.visible = false; this.aimArrow.renderOrder = 3; sc.add(this.aimArrow);
    // duran topta hedef takım arkadaşı halkası
    this.targetRing = new T.Mesh(new T.RingGeometry(0.7, 0.9, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    this.targetRing.rotation.x = -Math.PI / 2; this.targetRing.visible = false; this.targetRing.renderOrder = 3; sc.add(this.targetRing);
    this.lbl = [{ idx: -1, t: 0 }, { idx: -1, t: 0 }];

    this.ref = { x: F.cx - 5, y: F.cy + 9, vx: 0, vy: 0, face: 0 };
    this.rigs = null;
    this.kitSig = '';
    this.fac = new DK.RigFactory3D(function () { self.onModel(); });
    this.raycaster = new T.Raycaster();
    this.setQuality('yuksek');
    this.resize();
  }
  var R = Renderer3D.prototype;

  R.q = function () { return QN[this.quality] != null ? QN[this.quality] : 2; };
  R.low = function () { return this.q() === 0; };

  R.onModel = function () {
    var f = this.fac, sc = this.scene, self = this;
    this.rigs = { players: [], ref: f.create(), coaches: [f.create(), f.create()], bench: [], pen: [f.create(), f.create()] };
    function add(r) { sc.add(r.obj); return r; }
    for (var t = 0; t < 2; t++) {
      var arr = [];
      for (var i = 0; i < (DK.TEAM_SIZE || 7); i++) arr.push(add(f.create()));
      this.rigs.players.push(arr);
    }
    add(this.rigs.ref);
    this.rigs.ref.setKit({ shirt: '#15171b', shorts: '#15171b', socks: '#15171b', trim: '#f2e600', skin: DK.SKINS3D[1], hair: DK.HAIRS3D[2] }, null, false);
    this.rigs.coaches.forEach(function (r, i) {
      add(r); r.setKit({ shirt: '#2b2f36', shorts: '#2b2f36', socks: '#1f2328', trim: self.teamColors[i], boot: '#111', skin: DK.SKINS3D[i ? 3 : 0], hair: DK.HAIRS3D[i ? 6 : 4] }, null, false);
    });
    var seats = this.stadium.benchSeats;
    for (var s = 0; s < seats.length; s++) {
      if (s % 7 === 0 || s % 7 === 2 || s % 7 === 4 || s % 7 === 5) {
        var br = add(f.create()); br.seat = seats[s]; br.idleT = Math.random() * 2; this.rigs.bench.push(br);
      }
    }
    this.rigs.pen.forEach(add);
    this.kitSig = '';
    this.applyQualityToRigs();
    this.warmShaders();
  };

  /* Gölgelendiricileri önceden derler: menüde görünmeyen oyuncu, hakem, yedek ve penaltı modelleri ilk maçın
     başında derlenince ilk saniyede 300 ms'yi aşan takılmalar oluyordu (ölçüm: testler/ciktilar). */
  R.warmShaders = function () {
    var hidden = [];
    try {
      this.scene.traverse(function (o) { if (!o.visible) { hidden.push(o); o.visible = true; } });
      this.gl.compile(this.scene, this.cam);
    } catch (e) { /* derleme yalnızca hızlandırma içindir */ }
    for (var i = 0; i < hidden.length; i++) hidden[i].visible = false;
  };

  R.applyQualityToRigs = function () {
    if (!this.rigs) return;
    var q = this.q();
    this.rigs.bench.forEach(function (r) { r.setVisible(q >= 1); });
    var all = this.allRigs();
    var bench = this.rigs.bench.concat(this.rigs.coaches);
    // orta kalitede yalnızca sahadaki oyuncular, hakem ve top gölge düşürür
    for (var i = 0; i < all.length; i++) for (var k = 0; k < all[i].meshes.length; k++) all[i].meshes[k].castShadow = q >= 2 || (q === 1 && bench.indexOf(all[i]) < 0);
  };
  R.allRigs = function () {
    var r = this.rigs; if (!r) return [];
    return [].concat(r.players[0], r.players[1], [r.ref], r.coaches, r.bench, r.pen);
  };

  R.setQuality = function (q) {
    this.quality = QN[q] != null ? q : 'yuksek';
    var n = this.q();
    this.gl.shadowMap.enabled = n >= 1;
    // orta kalitede gölge haritası iki karede bir güncellenir (gölge geçişi en pahalı adımdır)
    this.gl.shadowMap.autoUpdate = n >= 2;
    this.gl.shadowMap.type = n >= 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
    // orta kalitede tribünler gölge almaz (geniş yüzeyde gölge örneklemesi pahalıdır)
    this.stadium.stands.forEach(function (d) { d.mesh.receiveShadow = n >= 2; });
    this.gl.shadowMap.needsUpdate = true;
    this.sun.castShadow = n >= 1;
    this.sun.shadow.mapSize.set(n >= 2 ? 2048 : 1024, n >= 2 ? 2048 : 1024);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.ballShadow.visible = n === 0;
    this.stadium.buildCrowd(n);
    this.stadium.ground.receiveShadow = n >= 1;
    // pano yazı atlası: telefonda ve düşük kalitede 50 piksel/metre (2048 genişlik), diğerlerinde 80 piksel/metre (4096)
    if (n === 0 || this.quality === 'telefon' || (this.gl.capabilities.maxTextureSize || 0) < 4096) this.stadium.setBoardResolution(50, 2048); else this.stadium.setBoardResolution(80, 4096);
    this.scene.traverse(function (o) { if (o.material) { var ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(function (m) { m.needsUpdate = true; }); } });
    this.applyQualityToRigs();
    this.resize();
    if (this.rigs) this.warmShaders();   // gölge ayarı değişince malzemeler yeniden derlenir
  };
  R.setBoardContent = function (yari) { this.stadium.setBoardContent(yari); };
  R.setCamera = function (c) { this.cameraMode = CAMS[c] ? c : (c === 'genis' ? 'genis' : (c === 'sabit' ? 'sabit' : 'yayin')); this.snapCam = true; };
  R.setTeamColors = function (a, b) {
    this.teamColors = [a, b];
    this.stadium.setColors([a, b]);
    this.kitSig = '';
    if (this.rigs) {
      var self = this;
      this.rigs.coaches.forEach(function (r, i) { var u = r.mat.userData.u.uC.value; u[7].set(self.teamColors[i]); });
    }
  };

  R.resize = function () {
    var cw = Math.max(1, root.innerWidth || 1), ch = Math.max(1, root.innerHeight || 1);
    var n = this.q();
    var tel = this.quality === 'telefon';
    var dpr = Math.min(root.devicePixelRatio || 1, tel ? 1.5 : [1, 1.25, 2][n]);
    var scale = n === 0 && !tel ? 0.8 : 1;
    this.gl.setPixelRatio(dpr * scale);
    this.gl.setSize(cw, ch, false);
    this.glc.style.width = cw + 'px'; this.glc.style.height = ch + 'px';
    var od = Math.min(root.devicePixelRatio || 1, 2);
    this.ov.width = Math.round(cw * od); this.ov.height = Math.round(ch * od);
    this.cw = cw; this.ch = ch; this.dpr = od;
    this.w = this.ov.width; this.h = this.ov.height;
    this.cam.aspect = cw / ch;
    this.cam.updateProjectionMatrix();
    this.snapCam = true;
  };

  /* ---------------- kamera ----------------
     Yayın kamerası durumları açıkça ayırır: oyun, taç, korner, kale vuruşu, serbest vuruş, penaltı, santra, gol.
     Her durum bir istenen hedef ve kadrajda kalması gereken noktalar (top, kullanan oyuncunun baş ve ayakları,
     yakın pas seçenekleri, kale ağzı) verir. Kadraj çözücü kamerayı bu noktalar güvenli alana (skor tabelasının
     altı, dokunmatik düğmelerin üstü, kenarlardan pay) sığana kadar kaydırır ve gerekirse uzaklaştırır.
     Önceki sürümde hedef saha ortasından ±16 m'ye sıkıştırılıyordu; 28 m'deki yakın taç çizgisi kadrajın
     altında kalıyordu. Takip, kare hızından bağımsız yumuşak sönümle (SmoothDamp) yapılır. */
  var GRAV = 9.81;
  function sdamp(cur, tgt, vel, k, st, dt, maxSp) {
    st = Math.max(0.0001, st);
    var o = 2 / st, x = o * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    var ch = cur - tgt, mx = (maxSp || 1e9) * st;
    ch = clamp(ch, -mx, mx);
    var t2 = cur - ch, tmp = (vel[k] + o * ch) * dt;
    vel[k] = (vel[k] - o * tmp) * e;
    var out = t2 + (ch + tmp) * e;
    if ((tgt - cur > 0) === (out > tgt)) { out = tgt; vel[k] = 0; }
    return out;
  }
  var SETPIECES = { throw: 1, corner: 1, goalkick: 1, freekick: 1, offside: 1, penalty: 1 };
  R.camSituation = function (m) {
    var ph = m.phase, r = m.restart;
    if (ph === 'goal') return 'goal';
    if (ph === 'kickoff') return 'kickoff';
    if ((ph === 'out' || ph === 'setpiece') && r) return r.kind === 'offside' ? 'freekick' : r.kind;
    if (ph === 'halfover' || ph === 'fullover') return 'end';
    return 'play';
  };
  /* Güvenli kadraj (NDC): skor tabelası, dokunmatik düğmeler ve kenar payı. DOM yarım saniyede bir okunur. */
  R.safeArea = function () {
    var now = this.time;
    if (this.safeC && now - this.safeT < 0.5 && this.safeC.w === this.cw && this.safeC.h === this.ch) return this.safeC;
    var top = 0, bot = this.ch, doc = root.document;
    try {
      var hud = doc.getElementById('hud');
      if (hud && !hud.classList.contains('hidden')) { var hb = (hud.querySelector('.hud-bar') || hud).getBoundingClientRect(); if (hb.height > 2) top = Math.max(top, hb.bottom); }
      var els = doc.querySelectorAll('#touch .tbtn, #touch .joy');
      for (var i = 0; i < els.length; i++) { var rb = els[i].getBoundingClientRect(); if (rb.height > 2 && rb.top < this.ch) bot = Math.min(bot, rb.top); }
    } catch (e) { /* DOM yoksa tam ekran */ }
    var padX = Math.max(14, this.cw * 0.035), padT = Math.max(12, this.ch * 0.03), padB = Math.max(12, this.ch * 0.035);
    var s = { w: this.cw, h: this.ch,
      l: -1 + 2 * padX / this.cw, r: 1 - 2 * padX / this.cw,
      t: 1 - 2 * (top + padT) / this.ch, b: 1 - 2 * (bot - padB) / this.ch };
    if (s.t - s.b < 0.6) { s.t = 0.85; s.b = -0.85; }
    this.safeC = s; this.safeT = now;
    return s;
  };
  /* Durum → istenen hedef (saha koordinatı, merkezden) ve kadrajda kalacak noktalar [x, y, yükseklik, ...] */
  R.camPlan = function (m, sit) {
    var b = m.ball, r = m.restart, pts = [], self = this;
    function add(x, y, h) { pts.push(x - F.cx, y - F.cy, h); }
    function addP(p, h) { add(p.x, p.y, 0); add(p.x, p.y, h || 1.95); }
    var tx, tz, ball = { x: b.x, y: b.y, h: Math.max(0, b.z) + F.ballR };
    var near = function (p, q, d) { return Math.hypot(p.x - q.x, p.y - q.y) < d; };
    if (sit === 'play' || sit === 'end') {
      var pt = m.possessionTeam ? m.possessionTeam() : -1, dir = pt >= 0 ? m.teams[pt].dir : 0;
      var hasBall = !!b.owner || !!b.pass;
      var lx = clamp(b.vx * 0.35, -6, 6) + (hasBall ? dir * 3 : dir * 1.5), lz = clamp(b.vy * 0.2, -3, 3);
      tx = b.x - F.cx + lx; tz = b.y - F.cy + lz;
      // kontrol edilen oyuncu: hedefe hafifçe katılır, yakınsa kadrajda tutulur
      var hum = -1;
      if (pt >= 0 && m.teams[pt].human) hum = pt; else if (m.teams[0].human) hum = 0; else if (m.teams[1].human) hum = 1;
      var cp = hum >= 0 ? m.teams[hum].players[m.teams[hum].controlled] : null;
      if (cp && near(cp, b, 20)) { tx += (cp.x - b.x) * 0.18; tz += (cp.y - b.y) * 0.18; }
      add(ball.x, ball.y, ball.h); add(ball.x, ball.y, 0);
      if (cp && near(cp, b, 22)) addP(cp);
      if (b.owner) addP(b.owner);
      // havadaki top (uzun pas, degaj): iniş noktası da kadrajda kalır
      if (b.z > 0.3 || b.vz > 1) {
        var tl = (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 2 * GRAV * Math.max(0, b.z)))) / GRAV;
        tl = Math.min(tl, 2.2);
        var ldx = clamp(b.x + b.vx * tl * 0.85, -3, F.W + 3), ldy = clamp(b.y + b.vy * tl * 0.85, -2, F.H + 2);
        add(ldx, ldy, 0);
        tx += (ldx - b.x) * 0.35; tz += (ldy - b.y) * 0.25;
      }
      // hızlı top (kontra, sert pas, şut): yarım saniye sonrası da kadrajda
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > 12) add(clamp(b.x + b.vx * 0.45, -2, F.W + 2), clamp(b.y + b.vy * 0.45, -2, F.H + 2), 0);
      tx = clamp(tx, -33, 33); tz = clamp(tz, -16, 16);
      return { tx: tx, tz: tz, pts: pts, dead: true };
    }
    if (sit === 'goal') {
      var s = m.scorer || b;
      addP(s, 2.1); add(ball.x, ball.y, ball.h);
      return { tx: clamp(s.x - F.cx, -36, 36), tz: clamp(s.y - F.cy, -18, 18), pts: pts };
    }
    if (sit === 'kickoff') {
      var kt = m.kickTaker;
      add(F.cx, F.cy, 0);
      if (kt) addP(kt);
      return { tx: 0, tz: 0, pts: pts };
    }
    // ---- duran toplar ----
    var t = m.teams[r.team], tk = r.taker, R0 = { x: r.x, y: r.y };
    var gx = m.goalX(t), adir = t.dir;
    add(R0.x, R0.y, 0);
    if (tk && near(tk, R0, 14)) addP(tk, sit === 'throw' ? 2.35 : 1.95);
    if (near(b, R0, 14)) add(ball.x, ball.y, ball.h);
    var mates = t.players.filter(function (q) { return q !== tk && q.role !== 'GK'; })
      .sort(function (a, c) { return Math.hypot(a.x - R0.x, a.y - R0.y) - Math.hypot(c.x - R0.x, c.y - R0.y); });
    if (sit === 'throw') {
      var inw = r.y < F.cy ? 1 : -1;
      tx = R0.x - F.cx + adir * 3; tz = R0.y - F.cy + inw * 7;
      add(R0.x, R0.y, 2.35);
      mates.slice(0, 2).forEach(function (q) { if (near(q, R0, 24)) addP(q); });
      if (r.preview && near(r.preview, R0, 24)) addP(r.preview);
    } else if (sit === 'corner') {
      var spotX = gx - adir * F.spot;
      tx = (R0.x + spotX) / 2 - F.cx; tz = (R0.y + F.cy) / 2 - F.cy;
      add(gx, F.cy + (R0.y < F.cy ? -1 : 1) * F.goalHalf, F.goalH);
      add(spotX, F.cy, 0);
    } else if (sit === 'goalkick') {
      tx = R0.x - F.cx + adir * 8; tz = clamp(R0.y - F.cy, -10, 10);
      mates.filter(function (q) { return q.role === 'DEF'; }).forEach(function (q) { if (near(q, R0, 26)) addP(q); });
    } else {
      var gd = Math.hypot(gx - R0.x, F.cy - R0.y);
      if (gd < 30) {
        tx = R0.x + (gx - R0.x) * 0.35 - F.cx; tz = R0.y + (F.cy - R0.y) * 0.35 - F.cy;
        add(gx, F.cy - F.goalHalf, F.goalH); add(gx, F.cy + F.goalHalf, F.goalH);
        (r.wall || []).forEach(function (q) { addP(q); });
      } else {
        tx = R0.x - F.cx + adir * 6; tz = R0.y - F.cy + (R0.y < F.cy ? 4 : -4);
        mates.slice(0, 2).forEach(function (q) { if (near(q, R0, 20)) addP(q); });
      }
    }
    void self;
    return { tx: clamp(tx, -42, 42), tz: clamp(tz, -26, 26), pts: pts };
  };
  /* Kameranın hedeften konumu (yayın / geniş). tx, tz saha merkezine göre hedeftir. */
  R.poseCam = function (mode, tx, tz, fov) {
    var c = this.cam;
    c.fov = fov;
    if (mode === 'genis') { c.position.set(tx * 0.3, 34, 72); c.updateProjectionMatrix(); c.lookAt(tx * 0.92, 0, tz * 0.35 + 2); }
    else { c.position.set(tx * 0.34, 23, 50); c.updateProjectionMatrix(); c.lookAt(tx, 0, tz * 0.55 + 1.2); }
    c.updateMatrixWorld(true);
  };
  var _cv = new T.Vector3();
  R.projBounds = function (pts) {
    var bb = { l: 9, r: -9, b: 9, t: -9, behind: false };
    for (var i = 0; i < pts.length; i += 3) {
      _cv.set(pts[i], pts[i + 2], pts[i + 1]).project(this.cam);
      if (_cv.z > 1) { bb.behind = true; continue; }
      if (_cv.x < bb.l) bb.l = _cv.x; if (_cv.x > bb.r) bb.r = _cv.x;
      if (_cv.y < bb.b) bb.b = _cv.y; if (_cv.y > bb.t) bb.t = _cv.y;
    }
    return bb;
  };
  /* Kadraj çözücü: noktalar güvenli alana sığana kadar hedef kaydırılır, sığmazsa görüş açısı büyütülür. */
  R.fitFrame = function (mode, tx, tz, fov, pts, maxFov) {
    var S = this.safeArea(), D2R = Math.PI / 180;
    var cx = 0, cz = 0, n = pts.length / 3;
    for (var i = 0; i < pts.length; i += 3) { cx += pts[i]; cz += pts[i + 1]; }
    cx /= n || 1; cz /= n || 1;
    for (var it = 0; it < 10; it++) {
      this.poseCam(mode, tx, tz, fov);
      var bb = this.projBounds(pts);
      var need = Math.max((bb.r - bb.l) / (S.r - S.l), (bb.t - bb.b) / (S.t - S.b));
      if (need > 1 && fov < maxFov) {
        fov = Math.min(maxFov, 2 * Math.atan(Math.tan(fov * D2R / 2) * need * 1.04) / D2R);
        this.poseCam(mode, tx, tz, fov);
        bb = this.projBounds(pts);
        need = Math.max((bb.r - bb.l) / (S.r - S.l), (bb.t - bb.b) / (S.t - S.b));
      }
      var dx, dy;
      if (need > 1) { dx = (bb.l + bb.r) / 2 - (S.l + S.r) / 2; dy = (bb.b + bb.t) / 2 - (S.b + S.t) / 2; }
      else {
        dx = bb.l < S.l ? bb.l - S.l : (bb.r > S.r ? bb.r - S.r : 0);
        dy = bb.b < S.b ? bb.b - S.b : (bb.t > S.t ? bb.t - S.t : 0);
      }
      if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.004) break;
      // hedef kaydırmanın ekrandaki etkisi (sayısal Jakobiyen, noktaların ağırlık merkezinde)
      _cv.set(cx, 0, cz).project(this.cam); var x0 = _cv.x, y0 = _cv.y;
      this.poseCam(mode, tx + 1, tz, fov); _cv.set(cx, 0, cz).project(this.cam); var a = _cv.x - x0, c2 = _cv.y - y0;
      this.poseCam(mode, tx, tz + 1, fov); _cv.set(cx, 0, cz).project(this.cam); var b2 = _cv.x - x0, d = _cv.y - y0;
      var det = a * d - b2 * c2;
      if (Math.abs(det) < 1e-7) break;
      var ux = -dx * 1.03, uy = -dy * 1.03;
      tx += clamp((d * ux - b2 * uy) / det, -30, 30);
      tz += clamp((-c2 * ux + a * uy) / det, -30, 30);
      tz = clamp(tz, -70, 70); tx = clamp(tx, -60, 60);
    }
    return { tx: tx, tz: tz, fov: fov };
  };
  R.updateCamera = function (dt, m, snap) {
    var mode = this.cameraMode;
    var sit = this.camSituation(m);
    var cs = this.cs || (this.cs = { tx: 0, tz: 0, fov: 22, v: { tx: 0, tz: 0, fov: 0 }, ax: 0, az: 0, fovT: 22, inT: 0, sit: 'play', sitT: 0, init: false });
    if (sit !== cs.sit) { cs.prev = cs.sit; cs.sit = sit; cs.sitT = 0; }
    cs.sitT += dt > 0 ? dt : 0;
    this.camSit = sit;
    var a = this.cw / this.ch, narrow = a < 1.45 ? Math.sqrt(1.45 / a) : 1;
    var r = m.restart;
    if (mode === 'sabit') {
      if (r && SETPIECES[r.kind]) r.camReady = true;
      this.applyCamera();
      return;
    }
    var baseFov = (mode === 'genis' ? 31 : 22) * narrow, maxFov = (mode === 'genis' ? 46 : 38) * narrow;
    if (sit === 'goal') baseFov *= 0.84;
    var plan = this.camPlan(m, sit);
    // uzak kenarda hafif yakınlaşma: oyuncular okunabilir büyüklükte kalır (sığmazsa çözücü yine uzaklaştırır)
    var farK = clamp((-plan.tz - 8) / 16, 0, 1);
    baseFov *= 1 - (SETPIECES[sit] ? 0.2 : 0.1) * farK;
    // ölü bölge: normal oyunda hedef, topun küçük titreşimlerini kameraya aktarmaz
    if (plan.dead && cs.init && !(snap || this.snapCam)) {
      var DX = 3.2, DZ = 2.4;
      if (plan.tx > cs.ax + DX) cs.ax = plan.tx - DX; else if (plan.tx < cs.ax - DX) cs.ax = plan.tx + DX;
      if (plan.tz > cs.az + DZ) cs.az = plan.tz - DZ; else if (plan.tz < cs.az - DZ) cs.az = plan.tz + DZ;
    } else { cs.ax = plan.tx; cs.az = plan.tz; }
    var fit = this.fitFrame(mode, cs.ax, cs.az, baseFov, plan.pts, maxFov);
    // yakınlaşma histerezisi: uzaklaşma hemen, yakınlaşma ancak istenen açı 0,7 sn boyunca belirgin küçükse
    if (fit.fov >= cs.fovT - 0.05) { cs.fovT = fit.fov; cs.inT = 0; }
    else if (fit.fov < cs.fovT * 0.94) { cs.inT += dt > 0 ? dt : 0; if (cs.inT > 0.7 || !SETPIECES[sit] && sit !== 'play') { cs.fovT = fit.fov; cs.inT = 0; } }
    else cs.inT = 0;
    if (snap || this.snapCam || !(dt > 0) && !cs.init) {
      cs.tx = fit.tx; cs.tz = fit.tz; cs.fov = cs.fovT = fit.fov; cs.v.tx = cs.v.tz = cs.v.fov = 0; this.snapCam = false; cs.init = true;
    } else if (dt > 0) {
      var setp = !!SETPIECES[sit];
      var stX = setp ? 0.42 : (sit === 'goal' ? 0.6 : 0.5), stZ = setp ? 0.42 : (sit === 'goal' ? 0.6 : 0.62);
      // duran toptan oyuna dönüşte kısa bir süre daha yumuşak geçiş (sıçrama olmasın)
      if (sit === 'play' && SETPIECES[cs.prev] && cs.sitT < 1.2) { stX = 0.7; stZ = 0.75; }
      // sert top (kontra, şut, uzun pas): takip hızlanır ki aksiyon kadrajdan çıkmasın
      if (sit === 'play') { var bsp = Math.hypot(m.ball.vx, m.ball.vy), fk = clamp((bsp - 10) / 16, 0, 1); stX *= 1 - 0.5 * fk; stZ *= 1 - 0.4 * fk; }
      var stF = cs.fovT > cs.fov ? 0.32 : 0.9;
      cs.tx = sdamp(cs.tx, fit.tx, cs.v, 'tx', stX, dt, 60);
      cs.tz = sdamp(cs.tz, fit.tz, cs.v, 'tz', stZ, dt, 60);
      cs.fov = sdamp(cs.fov, cs.fovT, cs.v, 'fov', stF, dt, 40);
    }
    // duran top: kadraj yerleşince kullanım süresi başlayabilir
    this.applyCamera();
    // hazır: kadrajda kalması gereken bütün noktalar şu anki görüntüde güvenli alanda ve kamera yavaşlamış
    if (r && SETPIECES[r.kind] && m.phase === 'setpiece' && r.ready && !r.camReady) {
      var S = this.safeArea(), bb = this.projBounds(plan.pts);
      var inside = !bb.behind && bb.l >= S.l - 0.005 && bb.r <= S.r + 0.005 && bb.b >= S.b - 0.005 && bb.t <= S.t + 0.005;
      if (inside && Math.abs(cs.v.tx) + Math.abs(cs.v.tz) < 4 && Math.abs(cs.v.fov) < 4) r.camReady = true;
    }
  };
  R.applyCamera = function () {
    var c = this.cam, a = this.cw / this.ch, mode = this.cameraMode, cs = this.cs;
    if (this.debugCam) {   // yalnızca görsel inceleme araçları kullanır
      var d = this.debugCam;
      c.fov = d.fov || 30; c.position.set(d.pos[0], d.pos[1], d.pos[2]); c.updateProjectionMatrix(); c.lookAt(d.look[0], d.look[1], d.look[2]);
      return;
    }
    if (mode === 'sabit') {
      var S0 = this.safeArea(), key = a.toFixed(3) + ':' + S0.t.toFixed(3) + ':' + S0.b.toFixed(3);
      if (this.fitKey !== key) { this.fitKey = key; this.fitD = this.fitFixed(a); }
      c.fov = 30; c.position.set(0, this.fitD * 0.62, this.fitD * 0.79 + 4); c.updateProjectionMatrix(); c.lookAt(0, 0, 2.5);
      return;
    }
    if (!cs) { var narrow = a < 1.45 ? Math.sqrt(1.45 / a) : 1; this.poseCam(mode, 0, 0, (mode === 'genis' ? 31 : 22) * narrow); return; }
    this.poseCam(mode, cs.tx, cs.tz, cs.fov);
  };
  /* Tahta için sabit kamera: bütün saha (köşeler, taç çizgisi dışındaki oyuncu ve kaleler) güvenli alanda görünür */
  R.fitFixed = function (a) {
    var c = this.cam, v = new T.Vector3(), S = this.safeArea();
    c.aspect = a; c.fov = 30; c.updateProjectionMatrix();
    var pts = [[-F.cx - 2.5, -F.cy - 1.5, 0], [F.cx + 2.5, -F.cy - 1.5, 0], [-F.cx - 2.5, F.cy + 1.5, 0], [F.cx + 2.5, F.cy + 1.5, 0],
      [0, -F.cy - 0.6, 2.4], [-F.cx, -F.cy - 0.6, 2.4], [F.cx, -F.cy - 0.6, 2.4], [0, -F.cy, 2.5]];
    for (var d = 40; d < 260; d += 1) {
      c.position.set(0, d * 0.62, d * 0.79 + 4); c.lookAt(0, 0, 2.5); c.updateMatrixWorld(true);
      var ok = true;
      for (var i = 0; i < pts.length && ok; i++) {
        v.set(pts[i][0], pts[i][2], pts[i][1]).project(c);
        if (v.x < S.l || v.x > S.r || v.y > S.t || v.y < S.b) ok = false;
      }
      if (ok) return d;
    }
    return 200;
  };

  /* Ekran (CSS pikseli) ↔ saha noktası: dokunmatik hedefler kameranın aynı dönüşümünü kullanır */
  R.screenToWorld = function (cssX, cssY) {
    var rect = this.ov.getBoundingClientRect ? this.ov.getBoundingClientRect() : { left: 0, top: 0, width: this.cw, height: this.ch };
    var nx = ((cssX - rect.left) / (rect.width || this.cw)) * 2 - 1, ny = -(((cssY - rect.top) / (rect.height || this.ch)) * 2 - 1);
    this.cam.updateMatrixWorld(true);
    this.raycaster.setFromCamera({ x: nx, y: ny }, this.cam);
    var o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
    if (d.y > -1e-4) return null;
    var t = -o.y / d.y;
    return { x: o.x + d.x * t + F.cx, y: o.z + d.z * t + F.cy };
  };
  var _pv = new T.Vector3();
  R.worldToScreen = function (x, y, z) {
    this.cam.updateMatrixWorld(true);
    W(x, y, z || 0, _pv).project(this.cam);
    return { x: (_pv.x + 1) / 2 * this.cw, y: (1 - _pv.y) / 2 * this.ch, behind: _pv.z > 1 };
  };

  var _sb = new T.Vector3();
  /* kaçan pozisyon (direk, kurtarış, az farkla dışarı): seyirci kısa tepki verir */
  R.crowdReact = function (kind, team) { this.stadium.crowdEvent(kind, team); };
  R.goalCelebration = function (team, ball) {
    this.crowdJump = 2.4;
    this.stadium.crowdEvent('gol', team);
    if (ball) this.stadium.goals[ball.x < F.cx ? 0 : 1].bulge(clamp(ball.y, F.cy - F.goalHalf + 0.3, F.cy + F.goalHalf - 0.3), clamp(ball.z + F.ballR, 0.3, F.goalH - 0.2));
    if (this.q() === 0) return;
    var cols = [this.teamColors[team], '#ffffff', '#ffd166'];
    for (var i = 0; i < 60; i++) {
      this.confetti.push({ x: Math.random() * this.cw, y: -Math.random() * this.ch * 0.3, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 150,
        r: Math.random() * 3, vr: (Math.random() - 0.5) * 10, s: 4 + Math.random() * 5, c: cols[i % 3], life: 1.4 + Math.random() * 0.5 });
    }
  };

  /* ---------------- formalar ---------------- */
  R.applyKits = function (view, m) {
    var sig = JSON.stringify([view.kits, view.gkKits]);
    if (sig === this.kitSig || !this.rigs) return;
    this.kitSig = sig;
    var S = DK.SKINS3D, H = DK.HAIRS3D;
    for (var t = 0; t < 2; t++) {
      for (var i = 0; i < this.rigs.players[t].length; i++) {
        var p = m && m.teams[t].players[i], gk = p ? p.role === 'GK' : i === 0;
        var k = gk ? view.gkKits[t] : view.kits[t];
        var kit = { shirt: k.shirt, shorts: k.shorts, socks: k.socks, trim: k.trim, numColor: k.numColor, boot: i % 3 === 0 ? '#111317' : (i % 3 === 1 ? '#f2f2f2' : '#1d3557'), bootAccent: i % 2 ? '#ff7b00' : '#e0e0e0',
          skin: S[(t * 5 + i * 3) % S.length], hair: H[(t * 3 + i * 5) % H.length], glove: '#f4f4f4' };
        if (gk) { kit.shorts = '#1d1f24'; kit.socks = k.shirt; }
        var rig = this.rigs.players[t][i];
        rig.setKit(kit, p ? p.num : (gk ? 1 : i + 2), gk);
        rig.scale = 0.96 + ((t * 7 + i * 13) % 9) / 100;
      }
    }
    // kulübedeki yedekler
    var self = this;
    this.rigs.bench.forEach(function (r, j) {
      var kk = view.kits[r.seat.team];
      r.setKit({ shirt: kk.trim, shorts: kk.shorts, socks: kk.socks, trim: kk.shirt, numColor: '#fff', skin: S[(j * 3 + 1) % S.length], hair: H[(j * 5) % H.length] }, 12 + j, false);
      void self;
    });
  };

  /* ---------------- futbolcu güncelleme ---------------- */
  var _bw = new T.Vector3(), _bl = new T.Vector3(), _hp = new T.Vector3();
  R.updatePlayerRig = function (rig, p, m, dt) {
    var b = m.ball, frozen = !(dt > 0);
    var X = p.x - F.cx, Z = p.y - F.cy;
    var targetYaw = Math.PI / 2 - p.face;
    if (frozen) dt = 0;
    var spd = Math.hypot(p.vx, p.vy);
    // Işınlanma (santra, duran top dizilişi): bir karede 1,5 m'den fazla yer değiştirme koşuyla olamaz. Yumuşatılmış
    // koşu hızı ve yön eski değerde kalınca oyuncu yeni yerinde birkaç kare koşu duruşunda kalıyordu (ölçülen:
    // gol sonrası santrada duran oyuncuda iskelet hızı 2,4–4,4 m/sn, omuz düzeltici 40°). Hız ve yön hemen eşitlenir.
    if (rig.lastPX != null && Math.hypot(p.x - rig.lastPX, p.y - rig.lastPY) > 1.5) { rig.spd = spd; rig.yaw = targetYaw; }
    rig.lastPX = p.x; rig.lastPY = p.y;
    var prev = rig.yaw;
    rig.yaw += angDiff(rig.yaw, targetYaw) * Math.min(1, dt * 14);
    var sprint = p.sprint && spd > 6;
    var gk = p.role === 'GK';
    var wl = rig.locomotion(dt, spd, sprint);
    // kaleci yerden kalkarken bacaklar koşu döngüsüne kalkış ilerledikçe geçer (yatarken adım atmasın)
    if (gk && rig.rise) { var su0 = sstep(0, 0.85, rig.rise.t); wl = [wl[0] * su0 + (1 - su0), wl[1] * su0, wl[2] * su0, wl[3] * su0]; }
    var extra = {};
    // faul sonrası düşme ve kalkma
    if (p.down > 0 && !gk) { rig.fallW = Math.min(1, rig.fallW + dt * 8); rig.fallT = (rig.fallT || 0) + dt; }
    else { rig.fallW = Math.max(0, rig.fallW - dt * 1.8); if (rig.fallW === 0) rig.fallT = 0; }
    if (rig.fallW > 0) { extra.fall = rig.fallW; extra.fallT = Math.min(1.25, (rig.fallT || 0) * 1.4); }
    rig.applyMix(wl, extra);
    if (rig.fallW < 0.05) rig.hipsSmooth(dt, wl); else rig.hsY = null;

    // kaleci uzanması: gövde grubu yana yatar
    var rollT = 0, liftT = 0;
    if (gk) {
      if (p.dive > 0) {
        var tau = 1 - p.dive / 0.7;
        if (rig.diveStart !== p.dived + ':' + Math.round((m.time - (0.7 - p.dive)) * 10)) {
          rig.diveStart = p.dived + ':' + Math.round((m.time - (0.7 - p.dive)) * 10);
          rig.diveSide = (-Math.cos(p.face) * (p.diveDir || 1)) >= 0 ? 1 : -1;
        }
        rollT = -rig.diveSide * 1.4 * sstep(0.02, 0.4, tau);
        liftT = 0.3 * Math.sin(Math.PI * Math.min(1, tau * 1.25)) - 0.62 * sstep(0.35, 1, tau);
      } else if (p.down > 0) { rollT = -(rig.diveSide || 1) * 1.45; liftT = -0.64; }
    }
    var kRoll = Math.abs(rollT) > Math.abs(rig.roll) ? 16 : 6;
    // kaleci yerden kalkışı: üstel dönüş ilk anda kalçayı ~4 m/sn ile fırlatıyordu; 0,85 sn'lik yumuşak geçiş
    var downNow = gk && (p.dive > 0 || p.down > 0);
    if (gk && rig.wasDown && !downNow && !rig.rise) rig.rise = { t: 0, r0: rig.roll, l0: rig.lift };
    rig.wasDown = downNow;
    if (rig.rise && (downNow || !gk)) rig.rise = null;
    if (rig.rise) {
      rig.rise.t += dt; var su = sstep(0, 0.85, rig.rise.t);
      rig.roll = rig.rise.r0 * (1 - su); rig.lift = rig.rise.l0 * (1 - su);
      if (rig.rise.t >= 0.85) rig.rise = null;
    } else {
      rig.roll += (rollT - rig.roll) * Math.min(1, dt * kRoll);
      rig.lift += (liftT - rig.lift) * Math.min(1, dt * kRoll);
    }
    // koşarken dönüşe doğru hafif yatma
    var yawRate = dt > 0 ? angDiff(prev, rig.yaw) / dt : 0;
    rig.lean += (clamp(-yawRate * spd * 0.012, -0.2, 0.2) - rig.lean) * Math.min(1, dt * 8);
    rig.place(X, Z, rig.yaw, rig.roll + (gk && Math.abs(rig.roll) > 0.05 ? 0 : rig.lean), rig.lift);
    // ağırlık aktarımı: dönüşte gövde dönüş yönüne burulur; frenlerken geriye, hızlanırken öne eğilir
    var acc = dt > 0 ? (spd - (rig.prevSpd == null ? spd : rig.prevSpd)) / dt : 0;
    rig.prevSpd = spd;
    rig.twist = (rig.twist || 0) + (clamp(yawRate * 0.07, -0.38, 0.38) * Math.min(1, spd / 3 + 0.3) - (rig.twist || 0)) * Math.min(1, dt * 10);
    // öne/arkaya eğilme omurgadan değil bütün vücuttan (ayak noktası çevresinde): hızlanma +, frenleme −, sprintte +
    var leanT = clamp(acc * 0.012, -0.07, 0.05) + (sprint ? 0.05 : 0);
    rig.pitchA = (rig.pitchA || 0) + (leanT - (rig.pitchA || 0)) * Math.min(1, dt * 6);
    var layerFree = !(p.kickContact != null && m.time <= p.kickContact + 0.35) && rig.fallW < 0.1 && !(gk && Math.abs(rig.roll) > 0.1);
    if (layerFree) { rig.twistSpine(rig.twist); if (!gk) rig.leanBody(rig.pitchA * Math.min(1, spd / 4)); }

    // ---- katmanlar ----
    W(b.x, b.y, b.z + F.ballR, _bw);
    var kicking = false;
    if (p.kickContact != null && p.kickKind !== 'touch') {
      var follow = p.kickKind === 'shot' ? 0.34 : 0.26;
      var t0 = p.kickStart, tc = p.kickContact, now = m.time;
      if (now >= t0 - 0.001 && now <= tc + follow) {
        var TC = DK.KICK_TC;
        var tau2 = now < tc ? (tc > t0 ? TC * (now - t0) / (tc - t0) : TC) : TC + (1 - TC) * (now - tc) / follow;
        if (rig.lastKick !== t0) {
          rig.lastKick = t0;
          var bl0 = rig.inner.worldToLocal(_bl.copy(_bw));
          rig.kickSide = bl0.x > 0.06 ? 1 : -1;
          rig.ballAtKick.copy(bl0);
          if (rig.ballAtKick.z < 0.2 || rig.ballAtKick.lengthSq() > 2.5) rig.ballAtKick.set(rig.kickSide * 0.05, 0.13, 0.42);
        }
        if (now < tc) { var bl1 = rig.inner.worldToLocal(_bl.copy(_bw)); if (bl1.lengthSq() < 2.5 && bl1.z > 0.15) rig.ballAtKick.copy(bl1); }
        // hazırlıksız vuruşta (temas anından başlayan; ör. kalecinin elden vuruşu) katman bir anda 1 olmasın: 80 ms giriş
        var w = sstep(0, 0.1, tau2) * (1 - sstep(0.88, 1, tau2)) * sstep(0, 0.08, now - t0);
        if (p.kickKind === 'throw') {
          if (gk) rig.armsUp(w * 0.9, 0.2); else rig.throwIn(tau2, w);
        } else {
          rig.kickLayer(tau2, rig.kickSide, rig.ballAtKick, p.kickKind === 'shot' ? 'shot' : (b.vz > 1 && now > tc ? 'lob' : 'pass'), w);
        }
        kicking = w > 0.05;
      }
    }
    if (!kicking) {
      if (gk) {
        var ar = Math.abs(rig.roll), dvw = sstep(0.05, 0.55, ar);
        if (b.owner === p) rig.holdBall(_bw, 1);
        else if (p.pose === 'throw' && dvw < 0.001) rig.armsUp(0.9, 0.25);
        else {
          // uzanma kolları ile hazır duruş yatma açısına göre birbirini tamamlayarak karışır (önceden 0,2 rad eşiğinde
          // bir karede geçiş yapılıyor, kalça tek karede ~11 cm iniyordu)
          if (dvw > 0.001) rig.diveLimbs(Math.min(1, ar / 1.2) * dvw, 1);
          var near = Math.hypot(b.x - p.x, b.y - p.y) < 32 && m.phase === 'play';
          rig.gkReadyW = (rig.gkReadyW || 0) + ((near ? 1 - sstep(1.5, 3.5, spd) : 0) - (rig.gkReadyW || 0)) * Math.min(1, dt * 5);
          rig.keeperReady(rig.gkReadyW * (1 - dvw));
        }
      } else if (p.pose === 'throw' && m.phase === 'setpiece') {
        rig.throwIn(0.08, 1);
      } else if (p.celebrate > 0 && m.phase === 'goal') {
        rig.armsUp(0.95, spd > 2 ? 0.55 : 0.4);
      } else if (p.sad > 0 && m.phase === 'goal') {
        rig.bendSpine(0.28, 0);
      }
    }
    if (rig.fallW < 0.2 && Math.abs(rig.roll) < 0.3 && !(p.celebrate > 0 && m.phase === 'goal')) {
      // top sürerken ara ara (yaklaşık 2 sn'de bir, 0,6 sn) topa bakar; diğer zamanlarda ileriye/topa doğru ölçülü bakar
      var glance = b.owner === p ? (((m.time + p.idx * 0.37 + p.team * 0.9) % 2.0) < 0.6 ? 1 : 0) : (kicking ? 1 : 0.45);
      rig.lookAt(_bw, kicking ? 0.5 : 0.85, { glance: glance, dt: dt });
    }
    // destek ayağı sabitleme (saha oyuncuları; vuruş, düşme, taç, sevinç dışında)
    rig.footLock(dt, kicking ? -1 : !gk && rig.fallW < 0.05 && p.pose !== 'throw' && !(p.celebrate > 0 && m.phase === 'goal') && m.phase !== 'kickoff' ? 1 : 0);
  };

  /* hakem: topu biraz geriden ve yandan izler (2D çizimciyle aynı kural) */
  R.updateRef = function (m, dt) {
    var r = this.ref, b = m.ball;
    if (m.phase === 'kickoff' && m.phaseT < 0.05) { r.x = F.cx - 5; r.y = F.cy + 9; r.vx = r.vy = 0; }
    if (!(dt > 0)) return;
    var tx = clamp(b.x - 4.2 * (b.x > F.cx ? 1 : -1), 4, F.W - 4), ty = clamp(b.y + 7, 4, F.H - 4);
    var dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
    var sp = Math.min(6.5, d * 1.2);
    var vx = d > 0.3 ? dx / d * sp : 0, vy = d > 0.3 ? dy / d * sp : 0;
    var k = Math.min(1, dt * 4);
    r.vx += (vx - r.vx) * k; r.vy += (vy - r.vy) * k;
    r.x += r.vx * dt; r.y += r.vy * dt;
    var s = Math.hypot(r.vx, r.vy);
    var want = s > 0.6 ? Math.atan2(r.vy, r.vx) : Math.atan2(b.y - r.y, b.x - r.x);
    r.face += clamp(angDiff(r.face, want), -8 * dt, 8 * dt);
  };
  R.updateSimpleRig = function (rig, x, y, face, spd, dt, extra) {
    rig.yaw += angDiff(rig.yaw, Math.PI / 2 - face) * Math.min(1, dt * 10);
    var wl = rig.locomotion(dt, spd, false);
    rig.applyMix(wl, extra);
    rig.place(x - F.cx, y - F.cy, rig.yaw, 0, 0);
  };

  var _q = new T.Quaternion(), _ax = new T.Vector3();
  R.updateBall = function (b, dt, extraZ) {
    var bm = this.ballMesh;
    bm.position.set(b.x - F.cx, Math.max(0, b.z) + F.ballR + (extraZ || 0), b.y - F.cy);
    var s = Math.hypot(b.vx, b.vy);
    if (s > 0.05 && dt > 0) {
      _ax.set(b.vy, 0, -b.vx).normalize();
      _q.setFromAxisAngle(_ax, s * dt / F.ballR);
      bm.quaternion.premultiply(_q);
    }
    this.ballShadow.position.set(bm.position.x, 0.02, bm.position.z);
    var hgt = Math.max(0, b.z);
    this.ballShadow.material.opacity = 0.32 / (1 + hgt * 0.7);
    this.ballShadow.scale.setScalar(1 + hgt * 0.15);
  };

  /* ---------------- ana çizim ---------------- */
  R.render = function (m, dt, view) {
    var t0 = root.performance ? performance.now() : 0;
    view = view || {};
    this.time += dt;
    if (this.crowdJump > 0) this.crowdJump = Math.max(0, this.crowdJump - dt);
    var frozen = !(dt > 0);
    if (this.rigs) {
      this.applyKits(view, m);
      var rp = this.rigs.players;
      for (var t = 0; t < 2; t++) for (var i = 0; i < rp[t].length; i++) {
        var p = m.teams[t].players[i];
        rp[t][i].setVisible(!!p);
        if (p) this.updatePlayerRig(rp[t][i], p, m, dt);
      }
      // hakem
      this.updateRef(m, dt);
      var ref = this.rigs.ref, showRef = m.phase !== 'halfover' && m.phase !== 'fullover';
      ref.setVisible(showRef);
      if (showRef) this.updateSimpleRig(ref, this.ref.x, this.ref.y, this.ref.face, frozen ? 0 : Math.hypot(this.ref.vx, this.ref.vy), dt, null);
      // teknik direktörler ve yedekler
      var self = this;
      this.rigs.coaches.forEach(function (r, ci) {
        r.setVisible(true);
        var cx = F.cx + (ci === 0 ? -10 : 10) + clamp((m.ball.x - F.cx) * 0.08, -3.5, 3.5), cy = -2.2;
        self.updateSimpleRig(r, cx, cy, Math.atan2(F.cy - cy, m.ball.x - cx), 0, dt, { talk: 1 });
      });
      if (this.q() >= 1) this.rigs.bench.forEach(function (r) {
        r.setVisible(true);
        r.idleT += dt; r.applyMix([0, 0, 0, 0], { sit: 1 });
        r.place(r.seat.x, r.seat.z + 0.12, 0, 0, 0);
      });
      this.rigs.pen.forEach(function (r) { r.setVisible(false); });
    }
    // top
    this.ballMesh.visible = true;
    this.updateBall(m.ball, dt);
    var rs = m.restart;
    if (this.rigs && rs && rs.kind === 'throw' && m.phase === 'setpiece' && (rs.held || rs.throwing) && rs.taker) {
      // taç: top iki elin arasında (başın üzerinde, atışta öne gelir)
      var trig = this.rigs.players[rs.taker.team][rs.taker.idx];
      if (trig && trig.b && trig.b.hdL && trig.b.hdR) {
        trig.obj.updateMatrixWorld(true);
        trig.b.hdL.getWorldPosition(_hp); trig.b.hdR.getWorldPosition(_bl);
        _hp.add(_bl).multiplyScalar(0.5); _hp.y += 0.06;
        this.ballMesh.position.copy(_hp);
        this.ballShadow.position.set(_hp.x, 0.02, _hp.z);
      }
    }
    // kontrol halkaları
    for (var ti = 0; ti < 2; ti++) {
      var ring = this.rings[ti], tm = m.teams[ti];
      var show = tm.human && m.phase !== 'goal' && m.phase !== 'halfover' && m.phase !== 'fullover';
      ring.visible = show;
      if (show) {
        var cp = tm.players[tm.controlled];
        ring.position.set(cp.x - F.cx, 0.03, cp.y - F.cy);
        ring.material.color.set(view.ringColors ? view.ringColors[ti] : '#ffe14d');
        ring.material.opacity = tm.auto ? 0.4 : 0.95;
        ring.rotation.z = -cp.face;   // ok: bakış yönü
      }
    }
    // serbest vuruş / taç nişan oku
    var r0 = m.restart, humanSp = m.phase === 'setpiece' && r0 && r0.ready && m.teams[r0.team].human && !m.teams[r0.team].auto;
    this.targetRing.visible = false; this.aimArrow.visible = false;
    if (humanSp && r0.preview) {
      // hedef: atışın gideceği takım arkadaşı (halka) ve yerde ok
      var q = r0.preview, bx0 = r0.x, by0 = r0.y, ddx = q.x - bx0, ddy = q.y - by0, dl = Math.hypot(ddx, ddy) || 1;
      var pulse = 1 + 0.08 * Math.sin(this.time * 7);
      this.targetRing.visible = true;
      this.targetRing.position.set(q.x - F.cx, 0.035, q.y - F.cy);
      this.targetRing.scale.set(pulse, pulse, 1);
      this.targetRing.material.color.set(view.ringColors ? view.ringColors[r0.team] : '#ffe14d');
      var al = Math.max(1, dl - 1.6);
      this.aimArrow.visible = true;
      this.aimArrow.position.set(bx0 + ddx / dl * (0.6 + al / 2) - F.cx, 0.04, by0 + ddy / dl * (0.6 + al / 2) - F.cy);
      this.aimArrow.scale.set(al, 1, 1);
      this.aimArrow.rotation.z = -Math.atan2(ddy, ddx);
    } else if (humanSp && r0.aim) {
      var a = r0.aim;
      this.aimArrow.visible = true;
      this.aimArrow.position.set(m.ball.x - F.cx + a.x * 2.6, 0.04, m.ball.y - F.cy + a.y * 2.6);
      this.aimArrow.scale.set(4.4, 1, 1);
      this.aimArrow.rotation.z = -Math.atan2(a.y, a.x);
    }

    this.stadium.update(frozen ? 0 : dt, this.time, sstep(0, 0.6, this.crowdJump), this.cam, W(m.ball.x, m.ball.y, 0, _sb));
    this.applyCamera();
    if (this.q() === 1) this.gl.shadowMap.needsUpdate = (this.stats.frames & 1) === 0;
    this.gl.render(this.scene, this.cam);
    this.drawOverlay(m, view, dt);
    if (root.performance) { this.stats.frames++; this.stats.ms += performance.now() - t0; }
  };

  /* ---------------- 2D katman: isim, şut gücü, dayanıklılık, konfeti ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  R.clearOverlay = function () {
    var ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.ov.width, this.ov.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return ctx;
  };
  R.drawOverlay = function (m, view, dt) {
    var ctx = this.clearOverlay();
    this.lastLabels = [];   // çizilen isim etiketleri (CSS piksel; testler üst üste binmeyi ölçer)
    if (m.phase !== 'goal' && m.phase !== 'halfover' && m.phase !== 'fullover') {
      for (var ti = 0; ti < 2; ti++) {
        var t = m.teams[ti];
        if (!t.human) continue;
        var p = t.players[t.controlled];
        var hp = this.worldToScreen(p.x, p.y, 2.15);
        if (hp.behind) continue;
        var lb = this.lbl[ti];
        if (lb.idx !== p.idx) { lb.idx = p.idx; lb.t = 0; }
        lb.t += dt || 0;
        var full = lb.t < 2.5 || p.charging || t.auto;
        var nm = full && view.names && view.names[ti] ? view.names[ti][p.idx] + ' ' + p.num : String(p.num);
        if (view.labels && view.labels[ti]) nm = view.labels[ti] + ' · ' + nm;
        if (t.auto) nm += ' · otomatik';
        var fs = 13;
        ctx.font = '700 ' + fs + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var tw = ctx.measureText(nm).width, bx = hp.x - tw / 2 - 9, by = hp.y - 22;
        // iki kişilik modda yan yana oyuncular: etiket öncekinin üstüne kayar (üst üste binmesin)
        for (var li = 0; li < this.lastLabels.length; li++) { var L0 = this.lastLabels[li]; if (bx < L0.x + L0.w && L0.x < bx + tw + 18 && by < L0.y + L0.h + 3 && L0.y < by + 22) by = L0.y - 22; }
        this.lastLabels.push({ x: Math.round(bx), y: Math.round(by), w: Math.round(tw + 18), h: 19 });
        ctx.fillStyle = 'rgba(10,16,28,0.72)'; roundRect(ctx, bx, by, tw + 18, 19, 6); ctx.fill();
        ctx.fillStyle = view.ringColors ? view.ringColors[ti] : '#ffe14d'; roundRect(ctx, bx, by, 4, 19, 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(nm, hp.x + 2, by + 10);
        if (p.charging) {
          var bw = Math.max(54, tw), bxx = hp.x - bw / 2, byy = by + 22;
          ctx.fillStyle = 'rgba(10,16,28,0.75)'; ctx.fillRect(bxx - 1, byy - 1, bw + 2, 7);
          var g = ctx.createLinearGradient(bxx, 0, bxx + bw, 0);
          g.addColorStop(0, '#57cc99'); g.addColorStop(0.65, '#ffd166'); g.addColorStop(1, '#ef476f');
          ctx.fillStyle = g; ctx.fillRect(bxx, byy, bw * p.charge, 5);
        } else if (p.stamina < 0.98) {
          var sw = 40, sx = hp.x - sw / 2, sy = by + 22;
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx, sy, sw, 4);
          ctx.fillStyle = p.tired ? '#e63946' : '#80ed99'; ctx.fillRect(sx, sy, sw * p.stamina, 4);
        }
      }
    }
    this.drawSetpieceHint(ctx, m, view);
    if (view.radar) this.drawRadar(ctx, m, view);
    this.drawConfetti(ctx, dt);
  };

  /* Saha radarı: sağ üstte (duraklatma düğmesinin altında) küçük saha; dokunmatik kontrollerle çakışmaz.
     Oyuncular takım renginde, top beyaz, kontrol edilen oyuncu sarı halkalı. */
  R.drawRadar = function (ctx, m, view) {
    if (m.phase === 'halfover' || m.phase === 'fullover') return;
    var W = this.cw, H = this.ch, rw = Math.round(clamp(W * 0.15, 110, 190)), rh = Math.round(rw * F.H / F.W);
    var x0 = W - rw - 12, y0 = Math.round(clamp(H * 0.1, 52, 84));
    var sx = rw / F.W, sy = rh / F.H;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(10,40,22,0.78)'; roundRect(ctx, x0 - 3, y0 - 3, rw + 6, rh + 6, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, rw - 1, rh - 1);
    ctx.beginPath(); ctx.moveTo(x0 + rw / 2, y0); ctx.lineTo(x0 + rw / 2, y0 + rh); ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + rw / 2, y0 + rh / 2, rh * 0.16, 0, Math.PI * 2); ctx.stroke();
    var gh = F.goalHalf * sy;
    ctx.strokeRect(x0 + 0.5, y0 + rh / 2 - gh * 2.6, rw * 0.13, gh * 5.2); ctx.strokeRect(x0 + rw - rw * 0.13 - 0.5, y0 + rh / 2 - gh * 2.6, rw * 0.13, gh * 5.2);
    ctx.globalAlpha = 1;
    var cols = this.teamColors || ['#d62828', '#1e5bd8'];
    for (var ti = 0; ti < 2; ti++) {
      var t = m.teams[ti];
      for (var i = 0; i < t.players.length; i++) {
        var p = t.players[i], px = x0 + p.x * sx, py = y0 + p.y * sy;
        ctx.fillStyle = cols[ti]; ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.stroke();
        if (t.human && i === t.controlled) { ctx.strokeStyle = view.ringColors ? view.ringColors[ti] : '#ffe14d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
    var b = m.ball, bx = x0 + clamp(b.x, -1, F.W + 1) * sx, by = y0 + clamp(b.y, -1, F.H + 1) * sy;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(bx, by, 2.6 + Math.min(2, (b.z || 0) * 0.5), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  /* Duran topta kısa kontrol ipucu (yalnızca öğrenci kullanırken) */
  R.drawSetpieceHint = function (ctx, m, view) {
    var r = m.restart;
    if (m.phase !== 'setpiece' || !r || !r.ready || r.throwing || !r.taker || r.taker.role === 'GK') return;
    var t = m.teams[r.team];
    if (!t.human || t.auto) return;
    var touch = false;
    try { touch = !!root.document.querySelector('#touch .tbtn'); } catch (e) { touch = false; }
    var k = (!touch && view.keys && view.keys[r.team]) || { pass: 'PAS', shoot: 'ŞUT' };
    var txt = r.kind === 'throw' ? 'TAÇ · Yön: arkadaşını seç · ' + k.pass + ': at'
      : r.kind === 'corner' ? 'KORNER · Yön: hedef · ' + k.pass + ': orta · ' + k.shoot + ': sert orta'
      : (r.kind === 'freekick' || r.kind === 'offside') ? 'SERBEST VURUŞ · Yön: nişan · ' + k.pass + ': pas · ' + k.shoot + ': şut'
      : r.kind === 'penalty' ? 'PENALTI · Yön: köşe · ' + k.shoot + ': şut' : '';
    if (!txt) return;
    var S = this.safeArea(), y = (1 - S.b) / 2 * this.ch - 6;
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(txt).width + 22, x = this.cw / 2;
    ctx.fillStyle = 'rgba(10,16,28,0.78)'; roundRect(ctx, x - w / 2, y - 13, w, 26, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y);
  };
  R.drawConfetti = function (ctx, dt) {
    if (!this.confetti.length) return;
    var alive = [];
    for (var i = 0; i < this.confetti.length; i++) {
      var c = this.confetti[i];
      c.life -= dt; if (c.life <= 0 || c.y > this.ch + 20) continue;
      c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.globalAlpha = Math.min(1, c.life * 2);
      ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
      alive.push(c);
    }
    this.confetti = alive;
  };

  /* ---------------- 3D penaltı sahnesi ----------------
     Kale x = W (sağdaki kale) kullanılır; kamera atıcının arkasından bakar. Mantık DK.PenaltyScene'dedir. */
  R.renderPenalty = function (pen, dt, view, info) {
    var t0 = root.performance ? performance.now() : 0;
    this.time += dt;
    if (this.crowdJump > 0) this.crowdJump = Math.max(0, this.crowdJump - dt);
    var o = pen.o || {}, gx = F.W, spotX = F.W - F.spot, cy = F.cy, GH = F.goalHalf, GZ = F.goalH;
    if (this.rigs) {
      var rp = this.rigs.players;
      for (var t = 0; t < 2; t++) for (var i = 0; i < rp[t].length; i++) rp[t][i].setVisible(false);
      this.rigs.ref.setVisible(true);
      this.updateSimpleRig(this.rigs.ref, spotX - 4, cy + 8, Math.atan2(-8, 4), 0, dt, null);
      this.rigs.coaches.forEach(function (r) { r.setVisible(false); });
      var sh = this.rigs.pen[0], kp = this.rigs.pen[1];
      sh.setVisible(true); kp.setVisible(true);
      var sig = JSON.stringify([o.shooterKit, o.keeperKit]);
      if (sig !== this.penSig) {
        this.penSig = sig;
        var sk = o.shooterKit || { shirt: '#d62828', shorts: '#fff', socks: '#d62828', trim: '#900', numColor: '#fff' };
        var kk = o.keeperKit || { shirt: '#f59e0b', shorts: '#222', socks: '#f59e0b', trim: '#8a5a06', numColor: '#111' };
        sh.setKit({ shirt: sk.shirt, shorts: sk.shorts, socks: sk.socks, trim: sk.trim, numColor: sk.numColor, skin: DK.SKINS3D[2], hair: DK.HAIRS3D[1], boot: '#111317', bootAccent: '#ff7b00' }, 10, false);
        kp.setKit({ shirt: kk.shirt, shorts: '#1d1f24', socks: kk.shirt, trim: kk.trim, numColor: kk.numColor, skin: DK.SKINS3D[1], hair: DK.HAIRS3D[0], glove: '#f4f4f4' }, 1, true);
      }
      var st = pen.stage;
      // atıcı: geriden koşu, temas koşunun sonunda
      var runP = st === 'run' ? Math.min(1, pen.t / 0.55) : (st === 'flight' || st === 'result' ? 1 : 0);
      var startX = spotX - 3.2, startY = cy - 1.6, endX = spotX - 0.55, endY = cy - 0.28;
      var e = sstep(0, 1, runP);
      var sx = lerp(startX, endX, e), sy = lerp(startY, endY, e);
      var face = Math.atan2(endY - startY, endX - startX) * (1 - e) + 0.12 * e;
      var spd = st === 'run' ? 5.6 * Math.sin(Math.PI * Math.min(1, runP * 1.05)) + 1.5 : 0;
      sh.yaw = Math.PI / 2 - face;
      var wl = sh.locomotion(dt, spd, false);
      sh.applyMix(wl, null);
      sh.place(sx - F.cx, sy - cy, sh.yaw, 0, 0);
      var TC = DK.KICK_TC, tau = -1;
      if (st === 'run' && pen.t > 0.3) tau = TC * (pen.t - 0.3) / 0.25;
      else if (st === 'flight') tau = TC + (1 - TC) * Math.min(1, pen.t / 0.34);
      else if (st === 'result' && pen.t < 0.2) tau = 1;
      if (tau >= 0) {
        var ballL = sh.inner.worldToLocal(W(spotX, cy, F.ballR, new T.Vector3()));
        if (st !== 'run') ballL.set(0.05, F.ballR, 0.55);
        sh.kickLayer(Math.min(1, tau), -1, ballL, 'shot', sstep(0, 0.1, tau) * (1 - sstep(0.9, 1, tau)));
      }
      // kaleci
      if (!pen.gk) {
        var kSide = pen.keeperTarget > 0 ? 1 : (pen.keeperTarget < 0 ? -1 : 0);
        var kx = gx - 0.35, ky = cy + pen.keeperX * GH;
        kp.yaw = Math.PI / 2 - Math.PI;   // −X yönüne (atıcıya) bakar
        var kwl = kp.locomotion(dt, 0, false);
        kp.applyMix(kwl, null);
        var rollT = 0, liftT = 0, divW = 0;
        // kalecinin sağı/solu: motor +y yönü modelin +X'i mi? Kaleci −X'e bakarken modelin +X'i motor −y yönüdür
        var sideModel = -kSide;
        if (kSide && (st === 'flight' || st === 'result')) {
          var tt = st === 'flight' ? Math.min(1, pen.t / 0.42) : 1;
          rollT = -sideModel * 1.35 * sstep(0.05, 0.6, tt);
          liftT = 0.25 * Math.sin(Math.PI * Math.min(1, tt)) - (st === 'result' ? 0.62 * sstep(0, 0.4, pen.t) : 0);
          divW = sstep(0.05, 0.5, tt);
        } else if (!kSide && (st === 'flight' || st === 'result')) {
          liftT = 0.25 * Math.sin(Math.PI * Math.min(1, (st === 'flight' ? pen.t : 0.42) / 0.42));
        }
        kp.roll += (rollT - kp.roll) * Math.min(1, dt * 14); kp.lift += (liftT - kp.lift) * Math.min(1, dt * 14);
        if (st === 'intro' || st === 'aimX') { kp.roll = 0; kp.lift = 0; }
        kp.place(kx - F.cx, ky - cy, kp.yaw, kp.roll, kp.lift);
        if (divW > 0.05) kp.diveLimbs(divW, 1);
        else if (!kSide && (st === 'flight' || st === 'result')) kp.armsUp(0.8, 0.35);
        else kp.keeperReady(1);
      }
    }
    // top yolu
    var b = { x: spotX, y: cy, z: 0, vx: 0, vy: 0 };
    if (pen.gk) {
      b = DK.penKeeper.draw(pen.gk);
      if (!pen.result) this.penBulge = false;
      if (pen.result === "goal" && !this.penBulge) { this.penBulge = true; this.stadium.goals[1].bulge(b.y, b.z + F.ballR); }
      this.updateBall(b, dt);
    } else {
      var ax = pen.aimX || 0, ay = pen.aimY || 0;
      var tx = gx + 0.05, ty = cy + ax * GH, tz = Math.max(0, ay * GZ - F.ballR);
      var pp = pen.stage === 'flight' ? pen.ballP : (pen.stage === 'result' ? 1 : 0);
      var eb = 1 - Math.pow(1 - pp, 2);
      b.x = lerp(spotX, tx, eb); b.y = lerp(cy, ty, eb); b.z = lerp(0, tz, eb) + Math.sin(pp * Math.PI) * 0.35;
      var vel = pen.stage === 'flight' ? 24 : 0;
      if (pen.stage === 'result') {
        var rt = Math.min(1, pen.t / 0.6);
        if (pen.result === 'goal') { b.x = gx + 0.1 + 1.5 * sstep(0, 0.5, rt); b.z = Math.max(0, tz * (1 - rt)); if (!this.penBulge) { this.penBulge = true; this.stadium.goals[1].bulge(ty, Math.max(0.3, tz + F.ballR)); } }
        else if (pen.result === 'save') { var ks = pen.keeperTarget >= 0 ? 1 : -1; b.x = gx - 0.8 - 5 * rt; b.y = cy + pen.keeperX * GH + ks * 2.5 * rt; b.z = Math.max(0, 1.0 * (1 - rt) + Math.sin(rt * Math.PI) * 0.8); }
        else if (pen.result === 'post') { b.x = gx - 0.3 - 6 * rt; b.y = ty + (ty > cy ? 1 : -1) * 3 * rt; b.z = Math.max(0, tz * (1 - rt) + Math.sin(rt * Math.PI) * 0.6); }
        else { b.x = gx + 0.5 + 5 * rt; b.z = Math.max(0, tz + 0.5 * rt); }
        vel = 6 * (1 - rt);
      } else this.penBulge = false;
      b.vx = vel; this.updateBall(b, dt);
    }
    // kamera: atıcının arkası
    var c = this.cam, a = this.cw / this.ch, narrow = a < 1.45 ? Math.sqrt(1.45 / a) : 1;
    c.fov = 32 * narrow; c.position.set(spotX - 9.5 - F.cx, 2.3, 0); c.updateProjectionMatrix(); c.lookAt(gx - F.cx, 1.0, 0);
    for (var ri = 0; ri < 2; ri++) this.rings[ri].visible = false;
    this.aimArrow.visible = false;
    this.stadium.update(dt, this.time, sstep(0, 0.6, this.crowdJump), this.cam, null);
    if (this.q() === 1) this.gl.shadowMap.needsUpdate = (this.stats.frames & 1) === 0;
    this.gl.render(this.scene, this.cam);
    // nişan göstergeleri ve yazılar
    var ctx = this.clearOverlay(), self = this;
    pen.drawAim(ctx, function (u, v) { var s = self.worldToScreen(gx, cy + u * GH, v * GZ); return [s.x, s.y]; },
      Math.abs(this.worldToScreen(gx, cy + GH, 0).x - this.worldToScreen(gx, cy, 0).x));
    pen.drawTexts(ctx, this.cw, this.ch);
    this.drawConfetti(ctx, dt);
    if (root.performance) { this.stats.frames++; this.stats.ms += performance.now() - t0; }
    void info;
  };

  /* Yeniden başlatmada bellek: sahne kalıcıdır; maç başına yeni GPU nesnesi oluşturulmaz. Bu işlev sayfa kapanırken çağrılabilir. */
  R.dispose = function () {
    this.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { for (var k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); });
    });
    this.gl.dispose();
  };
  R.gpuInfo = function () { var i = this.gl.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs ? i.programs.length : 0, calls: i.render.calls, triangles: i.render.triangles }; };

  DK.Renderer3D = Renderer3D;
})(window);
