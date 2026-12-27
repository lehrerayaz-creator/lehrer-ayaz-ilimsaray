/*
 * DKAB360 Bilgi Futbolu — Futbol motoru
 * Fizik, kurallar (gol, taç, korner, kale vuruşu, santra, devreler) ve yapay zekâ.
 * Bu dosya DOM kullanmaz; çizim render.js içindedir. Birimler metre ve saniyedir.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var F = {
    W: 90, H: 56, cx: 45, cy: 28,
    goalHalf: 3.8, goalH: 2.5, goalDepth: 2.0, postR: 0.07,
    // 105×68 m sahanın 90×56 m ölçeğindeki karşılıkları (ceza sahası, kale alanı, penaltı noktası, orta yuvarlak)
    boxDepth: 14, boxHalf: 17, smallDepth: 4.7, smallHalf: 7.9,
    // top yarıçapı 0,13 m (gerçek top 0,11 m; yayın görüntüsünde seçilebilsin diye hafif büyük)
    spot: 9.4, circle: 7.8, ballR: 0.13
  };
  DK.FIELD = F;

  var G = 9.81;
  var BASE = 7.0;      // normal koşu hızı (m/sn)
  var SPRINT = 1.38;   // sprint çarpanı

  var LEVELS = {
    // Zorluk; karar hızı, konumlanma ve isabetle ayarlanır. Rakibe insan oyuncudan yüksek hız/top kapma verilmez.
    kolay: { speed: 0.8, react: 0.65, steal: 1.0, pressers: 1, pressSpeed: 0.62, shootErr: 0.18, shootRange: 14, passSkill: 0.5, gkReact: 0.34, gkDive: 5.2, gkSave: 0.7 },
    orta: { speed: 0.93, react: 0.3, steal: 1.8, pressers: 1, pressSpeed: 0.88, shootErr: 0.11, shootRange: 18, passSkill: 0.8, gkReact: 0.25, gkDive: 6.2, gkSave: 0.86 },
    zor: { speed: 0.96, react: 0.17, steal: 2.2, pressers: 2, pressSpeed: 0.92, shootErr: 0.07, shootRange: 21, passSkill: 0.95, gkReact: 0.25, gkDive: 6.2, gkSave: 0.86 }
  };
  DK.LEVELS = LEVELS;

  /* 7'ye 7 (kaleci + 2-3-1). Dizin 3 santrayı kullanan forvet, 4 onun yanındaki orta saha oyuncusudur. */
  var HOMES = [
    { u: 0.03, v: 0.5, role: 'GK', num: 1 },
    { u: 0.2, v: 0.3, role: 'DEF', num: 4 },
    { u: 0.2, v: 0.7, role: 'DEF', num: 5 },
    { u: 0.64, v: 0.5, role: 'FWD', num: 9 },
    { u: 0.4, v: 0.5, role: 'MID', num: 8 },
    { u: 0.47, v: 0.17, role: 'MID', num: 7 },
    { u: 0.47, v: 0.83, role: 'MID', num: 11 }
  ];
  var NP = HOMES.length;
  DK.TEAM_SIZE = NP;

  var EMPTY_INPUT = { x: 0, y: 0, sprint: false, pass: false, shootDown: false, shootUp: false, shootHeld: false };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function dist(a, b) { return hyp(a.x - b.x, a.y - b.y); }
  function angDiff(a, b) {
    var d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }
  function rnd() { return DK.random ? DK.random() : Math.random(); }

  function newPlayer(t, k, h) {
    return {
      team: t.idx, idx: k, role: h.role, num: h.num, home: { u: h.u, v: h.v },
      x: 0, y: 0, vx: 0, vy: 0, face: t.dir > 0 ? 0 : Math.PI, tx: 0, ty: 0,
      ctrl: 'target', dvx: 0, dvy: 0, sprint: false, speedF: 1, gkSpeed: 5,
      stamina: 1, tired: false, runPhase: k * 1.3,
      kick: 0, lunge: 0, recover: 0, stun: 0, cool: 0, protect: 0,
      dive: 0, diveDir: 0, hold: 0, celebrate: 0, sad: 0, pose: '', poseT: 0,
      receiving: 0, supT: 0, sTx: 0, sTy: 0, decideT: 0, aiAct: false,
      charge: 0, charging: false, saveCD: 0, job: 'form', down: 0, dived: false, touchCD: 0, kickKind: '', kickPow: 0
    };
  }

  /* ------------------------------------------------------------------ */
  function Match(opts) {
    opts = opts || {};
    this.opts = opts;
    this.events = [];
    this.time = 0;
    this.half = 1;
    this.halfLen = opts.halfLen || (opts.durationMin || 4) * 30;
    this.clock = 0;
    this.teams = [];
    this.players = [];
    this.lastGoal = null;
    for (var i = 0; i < 2; i++) {
      var td = (opts.teams && opts.teams[i]) || { name: i ? 'B' : 'A' };
      var t = {
        idx: i, name: td.name, dir: i === 0 ? 1 : -1,
        human: !!(opts.humans && opts.humans[i]),
        assist: !!(opts.assist && opts.assist[i]),   // kolay seviye: pas ve nişan yardımı (yalnızca öğrenci takımı)
        fouls: 0,
        level: (opts.levels && opts.levels[i]) || 'orta',
        controlled: 3, score: 0, players: [], aiT: i * 0.06, idleT: 0, auto: false,
        control: opts.control === 'manuel' ? 'manuel' : 'yardimli',   // Kontrol yardımı ayarı
        stats: { shots: 0, passes: 0, saves: 0 }
      };
      for (var k = 0; k < NP; k++) {
        var p = newPlayer(t, k, HOMES[k]);
        t.players.push(p);
        this.players.push(p);
      }
      this.teams.push(t);
    }
    this.ball = { x: F.cx, y: F.cy, z: 0, vx: 0, vy: 0, vz: 0, px: F.cx, py: F.cy, pz: 0,
      owner: null, lastTouch: -1, lastPlayer: null, shot: null, pass: null, roll: 0 };
    this.restart = null;
    this.firstKick = opts.firstKick || 0;
    this.setupKickoff(this.firstKick);
  }

  var M = Match.prototype;

  /* ---------- yardımcılar ---------- */
  M.emit = function (type, data) { var e = data || {}; e.type = type; this.events.push(e); };
  M.L = function (t) { return LEVELS[t.level] || LEVELS.orta; };
  /* Kaleciler: iki takımda aynı yetenek; yalnızca "kolay" bilgisayar kalecisi daha zayıftır. */
  M.GL = function (t) { return (!t.human && t.level === 'kolay') ? LEVELS.kolay : LEVELS.orta; };
  M.toWorld = function (t, u, v) {
    return t.dir > 0 ? { x: u * F.W, y: v * F.H } : { x: F.W - u * F.W, y: F.H - v * F.H };
  };
  M.uOf = function (t, x) { return t.dir > 0 ? x / F.W : 1 - x / F.W; };
  M.vOf = function (t, y) { return t.dir > 0 ? y / F.H : 1 - y / F.H; };
  M.goalX = function (t) { return t.dir > 0 ? F.W : 0; };
  M.ownGoalX = function (t) { return t.dir > 0 ? 0 : F.W; };
  M.isHC = function (p) {
    var t = this.teams[p.team];
    return t.human && !t.auto && t.controlled === p.idx && p.role !== 'GK';
  };
  M.controlledPlayer = function (ti) {
    var t = this.teams[ti];
    return t.human ? t.players[t.controlled] : null;
  };
  M.inBox = function (t, x, y) {
    var gx = this.ownGoalX(t);
    var dx = (x - gx) * t.dir;
    return dx > -1.5 && dx < F.boxDepth && Math.abs(y - F.cy) < F.boxHalf;
  };
  M.minOppDist = function (t, x, y) {
    var o = this.teams[1 - t.idx].players, m = 1e9;
    for (var i = 0; i < o.length; i++) { var d = hyp(o[i].x - x, o[i].y - y); if (d < m) m = d; }
    return m;
  };
  M.laneClear = function (t, x1, y1, x2, y2, ignoreGK) {
    var o = this.teams[1 - t.idx].players;
    var dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
    for (var i = 0; i < o.length; i++) {
      var q = o[i];
      if (ignoreGK && q.role === 'GK') continue;
      var s = ((q.x - x1) * dx + (q.y - y1) * dy) / L2;
      if (s < 0.05 || s > 0.95) continue;
      var px = x1 + dx * s, py = y1 + dy * s;
      if (hyp(q.x - px, q.y - py) < 1.6) return false;
    }
    return true;
  };
  M.possessionTeam = function () {
    var b = this.ball;
    if (b.owner) return b.owner.team;
    if (this.phase === 'setpiece' && this.restart) return this.restart.team;
    if (this.phase === 'kickoff') return this.kickoffTeam;
    return b.lastTouch < 0 ? this.kickoffTeam : b.lastTouch;
  };
  M.remaining = function () { return Math.max(0, this.halfLen - this.clock); };

  /* ---------- santra ---------- */
  M.resetPlayerFlags = function (p) {
    p.vx = p.vy = 0; p.kick = p.lunge = p.recover = p.stun = p.cool = p.protect = 0;
    p.dive = p.hold = p.celebrate = p.sad = p.receiving = p.supT = p.poseT = 0; p.down = 0; p.touchCD = 0;
    p.pose = ''; p.charging = false; p.charge = 0; p.saveCD = 0; p.aiAct = false;
    p.sprint = false; p.speedF = 1; p.ctrl = 'target'; p.dvx = p.dvy = 0; p.trap = false;
  };

  M.setupKickoff = function (kt) {
    this.phase = 'kickoff'; this.phaseT = 0; this.kickoffTeam = kt; this.restart = null;
    var b = this.ball;
    b.x = b.px = F.cx; b.y = b.py = F.cy; b.z = b.pz = 0; b.vx = b.vy = b.vz = 0;
    b.owner = null; b.shot = null; b.pass = null; b.lastTouch = kt; b.lastPlayer = null;
    for (var i = 0; i < 2; i++) {
      var t = this.teams[i];
      for (var k = 0; k < NP; k++) {
        var p = t.players[k], u, v = p.home.v;
        if (p.role === 'GK') u = 0.02;
        else if (p.role === 'DEF') u = 0.2;
        else if (k === 4) u = 0.32;
        else if (p.role === 'MID') u = 0.4;
        else u = 0.405;
        if (i === kt && k === 3) { u = 0.494; v = 0.5; }
        if (i === kt && k === 4) { u = 0.45; v = 0.62; }
        var w = this.toWorld(t, u, v);
        p.x = p.tx = w.x; p.y = p.ty = w.y;
        this.resetPlayerFlags(p);
        p.face = t.dir > 0 ? 0 : Math.PI;
      }
      t.controlled = 3;
    }
    this.kickTaker = this.teams[kt].players[3];
  };

  M.startPlayFromKickoff = function () {
    var p = this.kickTaker;
    this.phase = 'play'; this.phaseT = 0;
    this.giveBall(p, true);
    p.protect = 0.8;
    this.emit('whistle', { len: 'short' });
    this.emit('kickoff', { team: p.team });
  };

  /* İkinci yarı: takımlar kale değiştirir. Bütün konum, hücum yönü, kaleci ve kural hesapları t.dir'e bağlıdır. */
  M.swapSides = function () {
    for (var i = 0; i < 2; i++) this.teams[i].dir = -this.teams[i].dir;
    this.emit('sidesSwapped', { dirs: [this.teams[0].dir, this.teams[1].dir] });
  };

  M.startSecondHalf = function () {
    this.half = 2; this.clock = 0;
    this.swapSides();
    this.setupKickoff(1 - this.firstKick);
  };

  /* ---------- ana güncelleme ---------- */
  M.update = function (dt, inputs) {
    inputs = inputs || [];
    this.time += dt; this.phaseT += dt;
    var ph = this.phase;
    if (ph === 'kickoff') {
      this.tickAll(dt);
      this.moveTargets(dt, 1);
      if (this.phaseT > 1.2) this.startPlayFromKickoff();
      return;
    }
    if (ph === 'play') {
      this.clock += dt;
      this.stepPlay(dt, inputs);
      if (this.phase === 'play') this.checkHalfEnd();
      return;
    }
    if (ph === 'out') {
      this.clock += dt;
      this.stepOut(dt);
      if (this.phaseT > 0.9) this.beginSetpiece();
      return;
    }
    if (ph === 'setpiece') {
      this.clock += dt;
      this.stepSetpiece(dt, inputs);
      if (this.phase === 'setpiece' && this.clock >= this.halfLen) this.endHalf();
      return;
    }
    if (ph === 'goal') {
      this.stepGoal(dt);
      if (this.phaseT > 1.9 || (this.skipGoal && this.phaseT > 0.6)) { this.skipGoal = false; this.setupKickoff(1 - this.goalTeam); this.emit('reset'); }
      return;
    }
    // halfover / fullover
    this.tickAll(dt);
    this.stepFreeBall(dt);
    for (var i = 0; i < this.players.length; i++) { var p = this.players[i]; p.tx = p.x; p.ty = p.y; }
    this.movePlayers(dt);
  };

  M.tickAll = function (dt) {
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.kick > 0) p.kick -= dt;
      if (p.lunge > 0) { p.lunge -= dt; if (p.lunge <= 0) { p.lunge = 0; p.recover = 0.45; } }
      if (p.recover > 0) p.recover -= dt;
      if (p.stun > 0) p.stun -= dt;
      if (p.cool > 0) p.cool -= dt;
      if (p.protect > 0) p.protect -= dt;
      if (p.dive > 0) { p.dive -= dt; if (p.dive <= 0 && p.role === 'GK') p.down = 0.55; }
      if (p.down > 0) p.down -= dt;
      if (p.touchCD > 0) p.touchCD -= dt;
      if (p.receiving > 0) p.receiving -= dt;
      if (p.supT > 0) p.supT -= dt;
      if (p.saveCD > 0) p.saveCD -= dt;
      if (p.poseT > 0) { p.poseT -= dt; if (p.poseT <= 0) p.pose = ''; }
      var pk = p.pendingKick;
      if (pk) {
        if (this.ball.owner !== p || this.phase !== 'play') { p.pendingKick = null; p.kick = 0; }   // top kaptırıldı
        else if ((pk.t -= dt) <= 0) { this.releaseKick(p, pk.vx, pk.vy, pk.vz, pk.kind); if (pk.post) pk.post(); }
      }
    }
    var b = this.ball;
    if (b.shot) {
      b.shot.t += dt;
      if (!b.owner && (hyp(b.vx, b.vy) < 6 || b.shot.t > 3)) b.shot = null;
    }
  };

  M.stepPlay = function (dt, inputs) {
    this.tickAll(dt);
    for (var i = 0; i < 2; i++) {
      var t = this.teams[i];
      t.aiT -= dt;
      if (t.aiT <= 0) { t.aiT = 0.12; this.teamThink(t); }
    }
    for (i = 0; i < 2; i++) {
      if (this.teams[i].human) this.humanControl(this.teams[i], inputs[i] || EMPTY_INPUT, dt);
    }
    var b = this.ball;
    for (i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (this.isHC(p)) continue;
      if (p.role === 'GK') this.keeperAI(p, dt);
      else if (b.owner === p) this.carrierAI(p, dt);
    }
    this.movePlayers(dt);
    this.stepBall(dt);
    if (this.phase !== 'play') return;
    this.checkPossession(dt);
    this.checkRules();
  };

  M.AUTO_AFTER = 3.0;   // Yardımlı kipte seçili oyuncunun kendiliğinden oynamaya başlaması için gereken boşta kalma süresi (sn)
  /* ---------- insan kontrolü ---------- */
  M.humanControl = function (t, inp, dt) {
    var active = Math.abs(inp.x || 0) + Math.abs(inp.y || 0) > 0.15 || inp.pass || inp.shootDown || inp.shootHeld || inp.sprint;
    if (active) { t.idleT = 0; if (t.auto) { t.auto = false; this.emit('autoOff', { team: t.idx }); } }
    else {
      t.idleT += dt;
      // Yardımlı: 3 sn komut gelmezse seçili oyuncu takım arkadaşları gibi oynar (şut çekmez).
      // Tam Manuel: seçili oyuncu hiçbir zaman kendiliğinden oynamaz.
      if (!t.auto && t.control !== 'manuel' && t.idleT > M.AUTO_AFTER) { t.auto = true; var cp = t.players[t.controlled]; cp.charging = false; cp.ctrl = 'target'; cp.aiAct = false; this.emit('autoOn', { team: t.idx }); }
    }
    if (t.auto) return;
    var p = t.players[t.controlled];
    var b = this.ball;
    var has = b.owner === p;
    var mx = inp.x || 0, my = inp.y || 0, m = hyp(mx, my);
    if (m > 1) { mx /= m; my /= m; m = 1; }
    if (m < 0.15) { mx = 0; my = 0; m = 0; }

    var bd = hyp(b.x - p.x, b.y - p.y);
    p.trap = has && m === 0 && bd > 0.7;
    if (m === 0 && p.receiving > 0 && !b.owner) {
      var it = this.interceptPoint(p);
      p.ctrl = 'target'; p.tx = it.x; p.ty = it.y;
    } else if (p.trap) {
      // Yön bırakıldı ama son dokunuşla top önde yuvarlanıyor: oyuncu topa yetişip tabanıyla durdurur.
      // Önceden oyuncu yerinde durup top 4–7 m uzaklaşıyor, top kaybediliyordu (testler/gelistirme-testi.js).
      p.ctrl = 'target'; p.tx = b.x + b.vx * 0.12; p.ty = b.y + b.vy * 0.12;
    } else {
      p.ctrl = 'vel'; p.dvx = mx; p.dvy = my;
    }
    p.sprint = !!inp.sprint && m > 0 && !p.tired;
    p.speedF = 1;

    var dx = m > 0 ? mx : Math.cos(p.face), dy = m > 0 ? my : Math.sin(p.face);
    if (has && p.pendingKick) return;   // vuruş hazırlığı sürerken yeni vuruş komutu alınmaz

    if (inp.pass) {
      if (has) { this.humanPass(p, dx, dy); return; }
      this.switchPlayer(t);
      p = t.players[t.controlled];
      has = b.owner === p;
    }
    if (inp.shootDown) {
      if (has) { p.charging = true; p.charge = 0; }
      else if (p.recover <= 0 && p.lunge <= 0 && p.stun <= 0) this.startLunge(p);
    }
    if (p.charging) {
      if (!has) { p.charging = false; p.charge = 0; }
      else {
        // Şut gücü gerçek basılı tutma süresine göre (0,8 sn'de dolar). Girdi süreyi vermiyorsa (yapay zekâ, eski çağrı)
        // oyun saatiyle birikir. Oyun saati yavaş karelerde 0,05 sn ile kırpıldığı için yalnızca ona dayanmak,
        // aynı basışın düşük kare hızında daha zayıf şut üretmesine yol açıyordu.
        if (inp.shootHold != null) p.charge = Math.min(1, Math.max(p.charge, inp.shootHold / 0.8));
        else p.charge = Math.min(1, p.charge + dt / 0.8);
        if (inp.shootUp || !inp.shootHeld) {
          this.humanShoot(p, Math.max(0.2, p.charge), dx, dy, m > 0 ? my : 0);
          p.charging = false;
        }
      }
    }
  };

  M.humanPass = function (p, dx, dy) {
    var t = this.teams[p.team], best = null, bestS = 1e9;
    var dl = hyp(dx, dy) || 1; dx /= dl; dy /= dl;
    for (var i = 0; i < t.players.length; i++) {
      var q = t.players[i];
      if (q === p) continue;
      var ex = q.x - p.x, ey = q.y - p.y, d = hyp(ex, ey);
      if (d < 2) continue;
      var ang = Math.acos(clamp((ex * dx + ey * dy) / d, -1, 1));
      if (ang > (t.assist ? 1.45 : 1.2)) continue;
      var s = ang * 2.4 + d / 22 + (q.role === 'GK' ? 1.5 : 0);
      // pas yolu rakiple kapalıysa açık yoldaki arkadaş tercih edilir (kolay seviyede daha güçlü)
      if (!this.laneClear(t, p.x, p.y, q.x, q.y)) s += t.assist ? 0.6 : 0.45;
      if (s < bestS) { bestS = s; best = q; }
    }
    if (best) {
      // hücuma koşan arkadaşa ara pas (önüne, biraz daha sert)
      var run = (best.vx * t.dir) > 3.5 && this.uOf(t, best.x) > this.uOf(t, p.x);
      // yerden pas yolu rakiple kapalıysa ve arkadaş yakın değilse top havadan aşırtılır
      var kapali = dist(p, best) > 9 && !this.laneClear(t, p.x, p.y, best.x, best.y);
      this.passTo(p, best, { through: run && !kapali, lob: kapali });
    } else this.kick(p, dx * 15, dy * 15, 0.5, 'pass');
  };

  /* Dokunmatik hedef: öğrencinin dokunduğu takım arkadaşına pas */
  M.requestPass = function (ti, idx) {
    var t = this.teams[ti], b = this.ball;
    if (this.phase !== 'play' || !t.human || t.auto) return false;
    var p = t.players[t.controlled], q = t.players[idx];
    if (b.owner !== p || !q || q === p) return false;
    t.idleT = 0;
    this.passTo(p, q);
    return true;
  };

  M.humanShoot = function (p, power, dx, dy, aimY) {
    var t = this.teams[p.team];
    var gx = this.goalX(t);
    var tox = gx - p.x, toy = F.cy - p.y, td = hyp(tox, toy) || 1;
    var dl = hyp(dx, dy) || 1;
    var towards = (dx * tox + dy * toy) / (dl * td);
    var tx, ty;
    if (towards > 0.2 && td < 50) {
      var aim;
      if (Math.abs(aimY) > 0.15) aim = clamp(aimY * 1.3, -1, 1);
      else if (t.assist) { var gk = this.teams[1 - t.idx].players[0]; aim = (gk.y < F.cy ? 1 : -1) * (0.55 + rnd() * 0.3); }   // kolay: kalecinin uzak köşesi
      else aim = (rnd() - 0.5) * 0.7;
      tx = gx; ty = F.cy + aim * (F.goalHalf - 0.45);
    } else {
      tx = p.x + dx / dl * 20; ty = p.y + dy / dl * 20;
    }
    // güçlü şut ve koşarken vuruş daha az isabetlidir; kolay seviyede sapma yarıya iner
    var run = hyp(p.vx, p.vy) / 9;
    var err = (0.02 + 0.06 * power * power + 0.035 * run * run) * (rnd() * 2 - 1) * (t.assist ? 0.5 : 1);
    this.shootAt(p, power, tx, ty, err);
  };

  M.shootAt = function (p, power, tx, ty, err) {
    var dx = tx - p.x, dy = ty - p.y, dl = hyp(dx, dy) || 1;
    dx /= dl; dy /= dl;
    var c = Math.cos(err), s = Math.sin(err);
    var rx = dx * c - dy * s, ry = dx * s + dy * c;
    var spd = 14 + 14 * power;
    var vz = 1 + power * 3 + rnd() * power * 3.5;
    this.kick(p, rx * spd, ry * spd, vz, 'shot');
    this.teams[p.team].stats.shots++;
  };

  M.startLunge = function (p) {
    p.lunge = 0.3;
    p.vx = Math.cos(p.face) * 10.5; p.vy = Math.sin(p.face) * 10.5;
    p.kick = 0.3;
    this.emit('lunge', { team: p.team });
  };

  M.switchPlayer = function (t, quiet) {
    var b = this.ball, best = null, bd = 1e9;
    var fx = b.x + b.vx * 0.3, fy = b.y + b.vy * 0.3;
    var oppHas = b.owner && b.owner.team !== t.idx;
    for (var i = 0; i < t.players.length; i++) {
      var q = t.players[i];
      if (q.role === 'GK' || q.idx === t.controlled) continue;
      var d = hyp(q.x - fx, q.y - fy);
      // savunmada topla kale arasında kalan oyuncu tercih edilir
      if (oppHas && this.uOf(t, q.x) > this.uOf(t, b.x)) d += 4;
      if (d < bd) { bd = d; best = q; }
    }
    if (best) {
      var old = t.players[t.controlled];
      old.charging = false; old.ctrl = 'target'; old.sprint = false;
      t.controlled = best.idx;
      if (!quiet) this.emit('switch', { team: t.idx });
    }
  };

  /* ---------- top vuruşları ---------- */
  /* Vuruş hazırlığı: top ayaktayken vuruş hemen değil, kısa bir hazırlık (geri salınım) sonunda çıkar.
     Böylece çizimdeki vuruş animasyonunun temas anı ile topun ayaktan çıkışı aynı ana denk gelir.
     post: top çıktıktan sonra yapılacak işler (pas hedefi, kontrol değişimi). */
  var WIND = { shot: 0.17, pass: 0.1, lob: 0.13 };
  M.kick = function (p, vx, vy, vz, kind, post) {
    var b = this.ball;
    var wk = kind === 'pass' && vz > 1 ? 'lob' : kind;
    var wind = (this.phase === 'play' && b.owner === p && p.role !== 'GK' && !p.pendingKick) ? (WIND[wk] || 0) : 0;
    if (wind > 0) {
      p.pendingKick = { vx: vx, vy: vy, vz: vz, kind: kind, t: wind, post: post || null };
      p.kickStart = this.time; p.kickContact = this.time + wind; p.kickKind = kind;
      p.kickPow = clamp(hyp(vx, vy) / 30, 0, 1); p.kick = wind + (kind === 'shot' ? 0.34 : 0.26);
      p.charging = false; p.charge = 0; p.protect = Math.max(p.protect, wind + 0.05);
      return;
    }
    this.releaseKick(p, vx, vy, vz, kind);
    if (post) post();
  };

  M.releaseKick = function (p, vx, vy, vz, kind) {
    var b = this.ball;
    var sp = hyp(vx, vy) || 1;
    p.pendingKick = null;
    if (!(p.kickContact > this.time - 0.02)) { p.kickStart = this.time; p.kickContact = this.time; }
    if (b.owner === p && p.role !== 'GK') {
      b.x = p.x + vx / sp * 0.5; b.y = p.y + vy / sp * 0.5;
    }
    b.owner = null;
    b.vx = vx; b.vy = vy; b.vz = vz;
    b.lastTouch = p.team; b.lastPlayer = p;
    p.cool = 0.3; p.kick = kind === 'shot' ? 0.34 : 0.28; p.kickKind = kind; p.kickPow = clamp(hyp(vx, vy) / 30, 0, 1); p.face = Math.atan2(vy, vx);
    p.charging = false; p.charge = 0;
    b.shot = kind === 'shot' ? { team: p.team, t: 0 } : null;
    b.pass = null;
    if (kind === 'pass') this.teams[p.team].stats.passes++;
    this.emit('kick', { power: clamp(hyp(vx, vy) / 30, 0.2, 1), kind: kind, team: p.team });
  };

  M.passTo = function (p, q, opt) {
    opt = opt || {};
    var t = this.teams[p.team];
    var d0 = dist(p, q);
    var spd0 = clamp(9 + d0 * 0.55, 11, 23);
    var tt = d0 / spd0 * 1.25;
    var tx = q.x + q.vx * tt * 0.7, ty = q.y + q.vy * tt * 0.7;
    if (q.role === 'FWD') tx += t.dir * 0.8;
    // ara pas: koşan arkadaşın önündeki boş alana (ayağına değil)
    if (opt.through) { tx = q.x + q.vx * tt * 0.95 + t.dir * 2.2; ty = q.y + q.vy * tt * 0.95; }
    tx = clamp(tx, 1, F.W - 1); ty = clamp(ty, 1, F.H - 1);
    var dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy) || 1;
    var b = this.ball;
    var lob = opt.lob || d > 24;
    var kind = opt.kind || 'pass';
    var offside = this.offsideAt(p, q);
    var post = function () {
      b.pass = { team: p.team, target: q, offside: offside };
      q.receiving = 1.5;
      if (t.human && q.role !== 'GK') {
        var old = t.players[t.controlled];
        old.ctrl = 'target'; old.sprint = false;
        t.controlled = q.idx;
      }
    };
    if (lob) {
      var vz = clamp(3 + d * 0.12, 4, 9);
      var startZ = p.role === 'GK' && b.owner === p ? 1 : 0;
      var tf = (vz + Math.sqrt(vz * vz + 2 * G * startZ)) / G;
      var h = d / tf * 0.9;
      this.kick(p, dx / d * h, dy / d * h, vz, kind, post);
    } else {
      // kısa pas yerden ve yumuşak; ara pas (koşan oyuncunun önüne) daha sert
      var sp = clamp(8 + d * 0.62, 10, 24);
      if (opt.through) sp = clamp(sp * 1.12, 12, 26);
      if (kind === 'throw') sp *= 0.85;
      this.kick(p, dx / d * sp, dy / d * sp, kind === 'throw' && p.role === 'GK' ? 0.5 : 0, kind, post);
    }
  };

  /* Ofsayt (isteğe bağlı gelişmiş ayar): pas anında alıcı rakip yarı sahada, toptan ve sondan ikinci
     rakip oyuncudan rakip kaleye daha yakınsa ofsayttır; karar alıcı topa dokunduğunda verilir. */
  M.offsideAt = function (p, q) {
    if (!this.opts.offside || q.team !== p.team || q.role === 'GK') return false;
    var t = this.teams[p.team], opp = this.teams[1 - p.team];
    var qu = this.uOf(t, q.x);
    if (qu <= 0.5) return false;
    if (qu <= this.uOf(t, this.ball.x)) return false;
    var us = opp.players.map(function (o) { return this.uOf(t, o.x); }, this).sort(function (a, c) { return c - a; });
    return qu > us[1] + 0.004;
  };

  /* ---------- takım yapay zekâsı ---------- */
  M.formTarget = function (t, p, attacking, bx, by) {
    var b = this.ball;
    if (bx == null) { bx = b.x; by = b.y; }
    var bu = this.uOf(t, bx), bv = this.vOf(t, by);
    var u = p.home.u + (bu - 0.45) * 0.62 + (attacking ? 0.08 : -0.05);
    var v = p.home.v * 0.62 + bv * 0.38;
    if (p.role === 'DEF') {
      u = clamp(u, 0.08, 0.62);
      if (!attacking) u = Math.min(u, bu - 0.04);
      u = Math.max(u, 0.06);
    } else {
      u = clamp(u, 0.25, attacking ? 0.9 : 0.7);
    }
    v = clamp(v, 0.08, 0.92);
    return this.toWorld(t, u, v);
  };

  M.interceptPoint = function (p) {
    var b = this.ball, x = b.x, y = b.y, vx = b.vx, vy = b.vy, z = b.z, vz = b.vz;
    var sp = BASE * 0.95, h = 0.1;
    for (var tt = 0; tt <= 2.0; tt += h) {
      var d = hyp(x - p.x, y - p.y);
      if (d / sp <= tt + 0.1 && z < 1.4) break;
      x += vx * h; y += vy * h;
      if (z > 0 || vz > 0) { vz -= G * h; z += vz * h; if (z < 0) { z = 0; vz = 0; } }
      else {
        var s = hyp(vx, vy);
        if (s > 0) { var ns = Math.max(0, s - (1.6 + 0.55 * s) * h); vx *= ns / s; vy *= ns / s; }
      }
    }
    return { x: clamp(x, -1, F.W + 1), y: clamp(y, -1, F.H + 1) };
  };

  M.teamThink = function (t) {
    var b = this.ball, o = b.owner, opp = this.teams[1 - t.idx];
    var L = this.L(t);
    var has = o && o.team === t.idx, oppHas = o && o.team !== t.idx;
    var hc = (t.human && !t.auto) ? t.players[t.controlled] : null;
    var outs = [], i, p;
    for (i = 1; i < NP; i++) outs.push(t.players[i]);
    for (i = 0; i < outs.length; i++) {
      p = outs[i];
      if (p === hc || p === o) continue;
      p.speedF = 1; p.sprint = false; p.job = 'form';
    }

    if (has) {
      for (i = 0; i < outs.length; i++) {
        p = outs[i];
        if (p === hc || p === o) continue;
        p.job = 'support';
        this.supportTarget(t, p, o);
      }
    } else if (oppHas && o.role !== 'GK') {
      var gx = this.ownGoalX(t), self2 = this;
      var cand = outs.filter(function (q) { return q !== hc; });
      // baskı için en uygun oyuncu: topa yakın ve mümkünse kale tarafında olan
      var pressScore = function (q) { return dist(q, o) + (self2.uOf(t, q.x) < self2.uOf(t, o.x) ? 0 : 4); };
      cand.sort(function (a, c) { return pressScore(a) - pressScore(c); });
      var pressers = (t.human && !t.auto) ? 1 : L.pressers;
      if (hc && dist(hc, o) < 5) pressers = 0;   // öğrencinin oyuncusu baskıda; diğerleri alanı korur
      var marked = [];
      for (i = 0; i < cand.length; i++) {
        p = cand[i];
        if (i < pressers) {
          var contain = i === 1;                 // ikinci oyuncu yalnızca yolu kapatır
          var pp = this.pressPoint(t, p, o, contain ? 3.5 : 0);
          p.tx = pp.x; p.ty = pp.y; p.job = contain ? 'contain' : 'press';
          p.speedF = t.human ? 0.92 : L.pressSpeed;
          p.sprint = dist(p, o) > 6 && p.stamina > 0.5 && (t.human || L.pressers > 1);
          continue;
        }
        // en tehlikeli işaretlenmemiş rakip: kaleye yakınlık ve oyuncuya uzaklık
        var tgt = null, bs = 1e9;
        for (var j = 1; j < NP; j++) {
          var q = opp.players[j];
          if (q === o || marked.indexOf(q) >= 0) continue;
          var sc = dist(p, q) * 0.6 + hyp(q.x - gx, q.y - F.cy) * 0.4;
          if (sc < bs) { bs = sc; tgt = q; }
        }
        var f = this.formTarget(t, p, false);
        if (tgt) {
          marked.push(tgt);
          var dx = gx - tgt.x, dy = F.cy - tgt.y, dl = hyp(dx, dy) || 1;
          var gsx = tgt.x + dx / dl * 1.8, gsy = tgt.y + dy / dl * 1.8;          // kale tarafı
          var lnx = o.x + (tgt.x - o.x) * 0.62, lny = o.y + (tgt.y - o.y) * 0.62; // pas yolu
          var mx = gsx * 0.55 + lnx * 0.45, my = gsy * 0.55 + lny * 0.45;
          p.tx = mx * 0.8 + f.x * 0.2; p.ty = my * 0.8 + f.y * 0.2; p.job = 'mark';
        } else {
          p.tx = o.x + (gx - o.x) * 0.4; p.ty = o.y + (F.cy - o.y) * 0.4; p.job = 'cover';
        }
        // topun önünde kalan oyuncu koşarak kalesine döner
        if (this.uOf(t, p.x) - this.uOf(t, o.x) > 0.03) { p.sprint = p.stamina > 0.4 && dist(p, o) > 8; p.job += '-geri'; }
        if (this.uOf(t, p.tx) < 0.04) { var w4 = this.toWorld(t, 0.04, this.vOf(t, p.ty)); p.tx = w4.x; }
      }
    } else if (oppHas) {
      for (i = 0; i < outs.length; i++) {
        p = outs[i];
        if (p === hc) continue;
        var ft = this.formTarget(t, p, false);
        p.tx = ft.x; p.ty = ft.y;
      }
    } else {
      var bfx = b.x + b.vx * 0.35, bfy = b.y + b.vy * 0.35;
      var nearest = null, nd = 1e9;
      for (i = 0; i < outs.length; i++) {
        p = outs[i];
        if (p === hc) continue;
        var d = hyp(p.x - bfx, p.y - bfy);
        if (d < nd) { nd = d; nearest = p; }
      }
      var hd = hc ? hyp(hc.x - bfx, hc.y - bfy) : 1e9;
      for (i = 0; i < outs.length; i++) {
        p = outs[i];
        if (p === hc) continue;
        if (p === nearest && (!hc || nd < hd - 1)) {
          var it = this.interceptPoint(p);
          p.tx = it.x; p.ty = it.y; p.job = 'chase';
          p.sprint = nd > 5 && p.stamina > 0.35;
          if (!t.human) p.speedF = Math.max(0.85, L.pressSpeed);
        } else {
          var fm = this.formTarget(t, p, b.lastTouch === t.idx);
          p.tx = fm.x; p.ty = fm.y;
        }
      }
    }
    if (!o) {
      for (i = 0; i < outs.length; i++) {
        p = outs[i];
        if (p !== hc && p.receiving > 0 && b.pass && b.pass.target === p) {
          var ip = this.interceptPoint(p);
          p.tx = ip.x; p.ty = ip.y; p.job = 'receive'; p.speedF = 1;
        }
      }
    }
  };

  M.pressPoint = function (t, p, o, stand) {
    var gx = this.ownGoalX(t);
    var dx = gx - o.x, dy = F.cy - o.y, dl = hyp(dx, dy) || 1;
    if (stand) return { x: o.x + dx / dl * stand, y: o.y + dy / dl * stand };
    if (dist(p, o) > 3) return { x: o.x + dx / dl * 1.2 + o.vx * 0.25, y: o.y + dy / dl * 1.2 + o.vy * 0.25 };
    return { x: this.ball.x, y: this.ball.y };
  };

  M.supportTarget = function (t, p, o) {
    if (p.supT > 0) { p.tx = p.sTx; p.ty = p.sTy; return; }
    p.supT = 0.5 + rnd() * 0.5;
    var base = this.formTarget(t, p, true);
    if (p.role === 'FWD') {
      var ou = this.uOf(t, o.x);
      var bu = Math.min(0.9, Math.max(this.uOf(t, base.x), ou + 0.1));
      base = this.toWorld(t, bu, this.vOf(t, base.y));
    }
    var best = base, bestS = -1e9;
    for (var k = 0; k < 9; k++) {
      var c = k === 0 ? base : { x: base.x + Math.cos(k * 0.785) * 5, y: base.y + Math.sin(k * 0.785) * 5 };
      if (c.x < 2 || c.x > F.W - 2 || c.y < 2 || c.y > F.H - 2) continue;
      var open = Math.min(this.minOppDist(t, c.x, c.y), 8);
      var lane = this.laneClear(t, o.x, o.y, c.x, c.y) ? 1 : 0;
      var d = hyp(c.x - o.x, c.y - o.y);
      var crowd = 0;
      for (var mi = 1; mi < NP; mi++) {
        var mt = t.players[mi];
        if (mt === p || mt === o) continue;
        var md = hyp(c.x - (mt.supT > 0 ? mt.sTx : mt.x), c.y - (mt.supT > 0 ? mt.sTy : mt.y));
        if (md < 8) crowd += (8 - md) * 0.9;
      }
      var s = open + lane * 3 + this.uOf(t, c.x) * 6 - (d < 6 ? 6 - d : 0) - (d > 30 ? (d - 30) * 0.3 : 0) -
        hyp(c.x - base.x, c.y - base.y) * 0.15 - crowd;
      if (s > bestS) { bestS = s; best = c; }
    }
    p.sTx = best.x; p.sTy = best.y; p.tx = best.x; p.ty = best.y;
  };

  M.bestPass = function (t, p) {
    var best = null, bs = -1e9;
    for (var i = 0; i < t.players.length; i++) {
      var q = t.players[i];
      if (q === p) continue;
      var d = dist(p, q);
      if (d < 4 || d > 38) continue;
      var open = Math.min(this.minOppDist(t, q.x, q.y), 8);
      var lane = this.laneClear(t, p.x, p.y, q.x, q.y) ? 1 : 0;
      var prog = this.uOf(t, q.x) - this.uOf(t, p.x);
      var s = open * 0.8 + lane * 4 + prog * 14 - (q.role === 'GK' ? 8 : 0) - d * 0.05;
      if (s > bs) { bs = s; best = q; }
    }
    return bs > 3 ? best : null;
  };

  M.carrierAI = function (p, dt) {
    var t = this.teams[p.team], L = this.L(t);
    if (p.pendingKick) { p.tx = p.x + p.vx * 0.2; p.ty = p.y + p.vy * 0.2; return; }
    p.decideT -= dt;
    if (p.decideT > 0 && p.aiAct) return;
    p.decideT = L.react + rnd() * 0.15;
    var gx = this.goalX(t), gy = F.cy, d = hyp(gx - p.x, gy - p.y);
    var press = this.minOppDist(t, p.x, p.y);
    var angOK = Math.abs(p.y - gy) < d * 0.95 + 3;
    var clear = this.laneClear(t, p.x, p.y, gx, gy, true);
    // öğrencinin seçili oyuncusu yardım kipinde kendiliğinden şut çekmez (şut kararı öğrencinindir)
    var helper = t.human && t.auto && t.players[t.controlled] === p;
    if (!helper && p.protect <= 0.2 && d < L.shootRange && angOK && (d < 11 || clear || rnd() < 0.12)) {
      var gk = this.teams[1 - t.idx].players[0];
      var side = gk.y < F.cy ? 1 : -1;
      if (rnd() < 0.3) side = -side;
      var ty = F.cy + side * (F.goalHalf - 0.5 - rnd() * 0.9);
      var power = clamp(0.4 + d / 45 + rnd() * 0.25, 0.4, 1);
      this.shootAt(p, power, gx, ty, (rnd() * 2 - 1) * L.shootErr);
      p.aiAct = false;
      return;
    }
    var wantPass = (press < 2.6 && rnd() < 0.3 + 0.5 * L.passSkill) || rnd() < 0.07;
    if (wantPass && p.protect <= 0) {
      var q = this.bestPass(t, p);
      if (q) { this.passTo(p, q); p.aiAct = false; return; }
    }
    var dx = gx - p.x, dy = (gy - p.y) * 0.7, dl = hyp(dx, dy) || 1;
    dx /= dl; dy /= dl;
    var opp = this.teams[1 - t.idx].players;
    for (var i = 0; i < opp.length; i++) {
      var q2 = opp[i];
      var ex = p.x - q2.x, ey = p.y - q2.y, dd = hyp(ex, ey);
      if (dd < 6 && dd > 0.01 && (q2.x - p.x) * t.dir > -1) {
        var w = (6 - dd) / 6 * 1.4;
        dx += ex / dd * w; dy += ey / dd * w * 1.3;
      }
    }
    if (p.y < 6) dy += 0.8;
    if (p.y > F.H - 6) dy -= 0.8;
    dl = hyp(dx, dy) || 1;
    p.tx = p.x + dx / dl * 6; p.ty = p.y + dy / dl * 6; p.aiAct = true;
    p.sprint = press > 3.5 && p.stamina > 0.45 && rnd() < 0.6;
    p.speedF = 1;
  };

  /* ---------- kaleci ---------- */
  M.keeperAI = function (p, dt) {
    var t = this.teams[p.team], L = this.GL(t), b = this.ball;
    var gx = this.ownGoalX(t), dir = t.dir;
    p.sprint = false;
    if (p.down > 0) { p.tx = p.x; p.ty = p.y; return; }
    if (b.owner === p) {
      p.hold -= dt; p.tx = p.x; p.ty = p.y;
      if (p.hold <= 0) this.keeperDistribute(p, t);
      return;
    }
    var sh = b.shot;
    if (sh && sh.team !== t.idx && b.vx * dir < -3 && !b.owner) {
      if (sh.t >= L.gkReact) {
        var tt = (p.x - b.x) / b.vx;
        if (tt < 0) tt = 0;
        var py = b.y + b.vy * tt;
        var ty = clamp(py, F.cy - F.goalHalf - 1, F.cy + F.goalHalf + 1);
        p.tx = p.x; p.ty = ty; p.gkSpeed = L.gkDive;
        if (p.dive <= 0 && Math.abs(ty - p.y) > 1.0 && tt < 0.75) {
          p.dive = 0.7; p.diveDir = ty > p.y ? 1 : -1; p.dived = true;
          this.emit('dive', { team: t.idx });
        }
      } else { p.tx = p.x; p.ty = p.y; }
      return;
    }
    if (!b.owner && this.inBox(t, b.x, b.y) && hyp(b.vx, b.vy) < 16) {
      var it = this.interceptPoint(p);
      if (this.inBox(t, it.x, it.y)) { p.tx = it.x; p.ty = it.y; p.gkSpeed = 6.5; return; }
    }
    var dx = b.x - gx, dy = b.y - F.cy, d = hyp(dx, dy) || 1;
    var off = clamp(d * 0.09, 0.7, 3.2);
    var tx = gx + dx / d * off, ty2 = F.cy + dy / d * off;
    ty2 = clamp(ty2, F.cy - F.goalHalf + 0.3, F.cy + F.goalHalf - 0.3);
    if ((tx - gx) * dir < 0.5) tx = gx + dir * 0.5;
    p.tx = tx; p.ty = ty2; p.gkSpeed = 5.2;
  };

  M.keeperDistribute = function (p, t) {
    var best = null, bs = -1e9;
    for (var i = 1; i < NP; i++) {
      var q = t.players[i];
      var open = Math.min(this.minOppDist(t, q.x, q.y), 10);
      var d = dist(p, q);
      var s = open + (q.role === 'DEF' ? 2 : 0) - Math.abs(d - 22) * 0.1 + rnd() * 2;
      if (s > bs) { bs = s; best = q; }
    }
    var dd = dist(p, best);
    if (dd < 26) { p.pose = 'throw'; p.poseT = 0.4; this.passTo(p, best, { kind: 'throw' }); }
    else this.passTo(p, best, { lob: true });
    p.cool = 0.6;
  };

  M.catchBall = function (gk) {
    var b = this.ball;
    var prev = b.owner ? b.owner.team : b.lastTouch;
    b.owner = gk; b.vx = b.vy = b.vz = 0; b.shot = null; b.pass = null;
    b.lastTouch = gk.team; b.lastPlayer = gk;
    gk.hold = 1.1; gk.dive = 0;
    var other = this.teams[1 - gk.team];
    if (prev !== gk.team && other.human) this.switchPlayer(other, true);
  };

  M.keeperCheck = function (gk) {
    var t = this.teams[gk.team], b = this.ball;
    if (gk.saveCD > 0 || gk.cool > 0 || b.owner) return;
    if (!this.inBox(t, b.x, b.y)) return;
    var diving = gk.dive > 0;
    var reachH = diving ? 1.9 : 1.25, reachZ = diving ? 2.3 : 2.7;
    var d = hyp(b.x - gk.x, b.y - gk.y);
    if (d > reachH || b.z > reachZ) return;
    var L = this.GL(t), sp = hyp(b.vx, b.vy);
    if (b.shot && b.shot.team !== t.idx) {
      var chance = Math.min(0.97, L.gkSave * (d < 0.9 ? 1.12 : 1) * (diving ? 0.93 : 1) * (sp > 26 ? 0.9 : 1) * (d > 1.5 ? 0.9 : 1));
      if (rnd() > chance) { gk.saveCD = 0.8; return; }
      t.stats.saves++;
      if (sp < 19 && !diving) {
        this.catchBall(gk);
        this.emit('save', { kind: 'catch', team: t.idx });
      } else {
        var dir = t.dir;
        b.vx = dir * (Math.abs(b.vx) * 0.3 + 2);
        b.vy = b.vy * 0.3 + (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 5);
        b.vz = 2 + rnd() * 3;
        b.shot = null; b.lastTouch = t.idx; b.lastPlayer = gk;
        gk.saveCD = 0.5; gk.cool = 0.4;
        this.emit('save', { kind: 'parry', team: t.idx });
      }
      return;
    }
    if (sp < 24 && b.z < 2.4) this.catchBall(gk);
  };

  /* ---------- top sahipliği ---------- */
  M.giveBall = function (p, quiet) {
    var b = this.ball;
    var pz = b.pass;
    if (pz && pz.offside && pz.target === p && this.phase === 'play') {
      b.owner = null; b.vx *= 0.2; b.vy *= 0.2;
      this.emit('offside', { team: p.team, num: p.num });
      this.startOut('offside', 1 - p.team, p.x, p.y);
      return;
    }
    var prev = b.owner ? b.owner.team : b.lastTouch;
    b.owner = p; b.shot = null; b.pass = null;
    b.lastTouch = p.team; b.lastPlayer = p;
    b.z = 0; b.vz = 0;
    p.protect = Math.max(p.protect, 0.35);
    p.receiving = 0; p.aiAct = false; p.decideT = 0.1;
    var t = this.teams[p.team];
    if (t.human && p.role !== 'GK' && t.controlled !== p.idx) {
      var old = t.players[t.controlled];
      old.ctrl = 'target'; old.charging = false; old.sprint = false;
      t.controlled = p.idx;
    }
    var other = this.teams[1 - p.team];
    if (prev !== p.team && other.human) this.switchPlayer(other, true);
    if (!quiet) this.emit('control', { team: p.team });
  };

  M.checkPossession = function (dt) {
    var b = this.ball, i, q, d;
    if (b.owner) {
      var o = b.owner;
      if (o.role === 'GK') return;
      if (hyp(b.x - o.x, b.y - o.y) > 3.0) { b.owner = null; return; }
      if (o.protect > 0) return;
      var opp = this.teams[1 - o.team].players;
      for (i = 0; i < opp.length; i++) {
        q = opp[i];
        if (q.cool > 0 || q.stun > 0) continue;
        d = hyp(q.x - b.x, q.y - b.y);
        var reach = q.lunge > 0 ? 1.4 : 1.1;
        if (d >= reach) {
          // topu ıskalayıp oyuncuya çarpan müdahale
          if (q.lunge > 0 && hyp(q.x - o.x, q.y - o.y) < 0.95 && rnd() < 0.5) { this.callFoul(q, o); return; }
          continue;
        }
        var rate;
        if (this.isHC(q)) rate = q.lunge > 0 ? 14 : 2.2;
        else if (q.role === 'GK') rate = 3;
        else rate = this.teams[q.team].human ? 1.8 : this.L(this.teams[q.team]).steal;
        if (o.charging) rate *= 1.3;
        if (rnd() < rate * dt) {
          if (this.isFoul(q, o)) { this.callFoul(q, o); return; }
          o.stun = 0.6;
          this.giveBall(q);
          q.protect = 0.5;
          b.x += (q.x - b.x) * 0.3; b.y += (q.y - b.y) * 0.3;
          this.emit('tackle', { team: q.team });
          return;
        }
      }
      return;
    }
    for (i = 0; i < 2; i++) this.keeperCheck(this.teams[i].players[0]);
    if (b.owner) return;
    if (b.z > 1.3) return;
    var sp = hyp(b.vx, b.vy);
    var best = null, bd = 1e9;
    for (i = 0; i < this.players.length; i++) {
      q = this.players[i];
      if (q.cool > 0 || q.stun > 0 || q.role === 'GK') continue;
      d = hyp(q.x - b.x, q.y - b.y);
      var rr = q.lunge > 0 ? 1.3 : 0.9;
      if (d < rr && d < bd) {
        if (b.shot && sp > 18 && b.shot.team === q.team) continue;
        bd = d; best = q;
      }
    }
    if (!best) return;
    if (b.shot && sp > 21) {
      b.vx = b.vx * -0.25 + (rnd() - 0.5) * 4;
      b.vy = b.vy * 0.4 + (rnd() - 0.5) * 8;
      b.vz = 1 + rnd() * 3;
      b.shot = null; b.lastTouch = best.team; b.lastPlayer = best;
      best.cool = 0.25;
      this.emit('kick', { power: 0.4, kind: 'block', team: best.team });
      return;
    }
    this.giveBall(best);
  };

  /* ---------- hareket ---------- */
  M.movePlayers = function (dt) {
    var b = this.ball, i, p;
    for (i = 0; i < this.players.length; i++) {
      p = this.players[i];
      var t = this.teams[p.team];
      var hc = this.isHC(p);
      var maxS = BASE * (hc ? 1 : (t.human ? 0.96 : this.L(t).speed));
      var gk = p.role === 'GK';
      if (gk) maxS = p.gkSpeed || 5;
      var spr = p.sprint && !p.tired && !gk;
      if (spr) maxS *= SPRINT;
      if (b.owner === p) maxS *= 0.92;
      if (p.recover > 0) maxS *= 0.5;
      if (p.down > 0) maxS = 0;
      if (p.stun > 0) maxS *= 0.45;
      if (p.pendingKick) maxS *= 0.55;   // vuruş öncesi destek ayağına basarken yavaşlar
      if (!hc) maxS *= p.speedF || 1;
      var dvx, dvy;
      if (p.lunge > 0) { dvx = p.vx; dvy = p.vy; }
      else if (hc && p.ctrl === 'vel') { dvx = p.dvx * maxS; dvy = p.dvy * maxS; }
      else {
        var dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy);
        if (d > 0.15) { var s = Math.min(maxS, d * 3.2); dvx = dx / d * s; dvy = dy / d * s; }
        else { dvx = 0; dvy = 0; }
        if (!gk && b.owner !== p && this.phase === 'play') {
          for (var mi = 1; mi < t.players.length; mi++) {
            var mq = t.players[mi];
            if (mq === p) continue;
            var ax = p.x - mq.x, ay = p.y - mq.y, ad = hyp(ax, ay);
            if (ad < 1.8 && ad > 0.01) { dvx += ax / ad * (1.8 - ad) * 2.4; dvy += ay / ad * (1.8 - ad) * 2.4; }
          }
        }
      }
      // ivmelenme: hızlanma yumuşak, frenleme ve yön değiştirme biraz daha güçlü; ters yöne ani dönüş yok
      var cs = hyp(p.vx, p.vy), ds = hyp(dvx, dvy);
      var along2 = cs > 0.3 && ds > 0.3 ? (p.vx * dvx + p.vy * dvy) / (cs * ds) : 1;
      var acc = gk && p.dive > 0 ? 60 : (along2 > 0.7 && ds >= cs ? 17 : 23);
      if (p.lunge > 0) acc = 40;
      var ex = dvx - p.vx, ey = dvy - p.vy, el = hyp(ex, ey), mx = acc * dt;
      if (el > mx) { ex *= mx / el; ey *= mx / el; }
      p.vx += ex; p.vy += ey;
      p.x += p.vx * dt; p.y += p.vy * dt;

      var sp = hyp(p.vx, p.vy);
      var want;
      if (hc && p.ctrl === 'vel' && (p.dvx || p.dvy)) want = Math.atan2(p.dvy, p.dvx);
      else if (gk || sp < 0.6) want = Math.atan2(b.y - p.y, b.x - p.x);
      else want = Math.atan2(p.vy, p.vx);
      if (p.celebrate > 0 && sp < 0.6) want = Math.PI / 2;
      var turn = (b.owner === p ? 7 : 9) * (sp > 6 ? 0.8 : 1) * dt;
      p.face += clamp(angDiff(p.face, want), -turn, turn);

      if (spr && sp > 3) {
        p.stamina -= 0.3 * dt;
        if (p.stamina <= 0) { p.stamina = 0; p.tired = true; }
      } else {
        p.stamina = Math.min(1, p.stamina + 0.16 * dt);
        if (p.tired && p.stamina > 0.35) p.tired = false;
      }
      p.runPhase += sp * dt * 1.9;

      if (gk) {
        var g0 = this.ownGoalX(t);
        var lo = t.dir > 0 ? g0 + 0.3 : g0 - F.boxDepth;
        var hi = t.dir > 0 ? g0 + F.boxDepth : g0 - 0.3;
        p.x = clamp(p.x, lo, hi);
        p.y = clamp(p.y, F.cy - F.boxHalf, F.cy + F.boxHalf);
      } else {
        p.x = clamp(p.x, -2, F.W + 2);
        p.y = clamp(p.y, -2, F.H + 2);
      }
    }
    for (i = 0; i < this.players.length; i++) {
      for (var j = i + 1; j < this.players.length; j++) {
        var a = this.players[i], c = this.players[j];
        var ddx = c.x - a.x, ddy = c.y - a.y, dd = hyp(ddx, ddy);
        if (dd < 0.9 && dd > 0.0001) {
          // iç içe geçme yok: konumlar ayrılır ve birbirine doğru hız bileşeni sönümlenir (titreme olmaz)
          var push = (0.9 - dd) * 0.5;
          ddx /= dd; ddy /= dd;
          a.x -= ddx * push; a.y -= ddy * push;
          c.x += ddx * push; c.y += ddy * push;
          var rv = (c.vx - a.vx) * ddx + (c.vy - a.vy) * ddy;
          if (rv < 0) { a.vx += ddx * rv * 0.5; a.vy += ddy * rv * 0.5; c.vx -= ddx * rv * 0.5; c.vy -= ddy * rv * 0.5; }
        }
      }
    }
  };

  M.moveTargets = function (dt, speedF) {
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      p.sprint = false; p.speedF = speedF; p.ctrl = 'target';
      if (p.role === 'GK') p.gkSpeed = 5 * speedF;
    }
    var save = [];
    for (var k = 0; k < 2; k++) { save.push(this.teams[k].human); this.teams[k].human = false; }
    this.movePlayers(dt);
    for (k = 0; k < 2; k++) this.teams[k].human = save[k];
  };

  /* ---------- top fiziği ---------- */
  M.stepBall = function (dt) {
    var b = this.ball;
    b.px = b.x; b.py = b.y; b.pz = b.z;
    var o = b.owner;
    if (o) {
      if (o.role === 'GK') {
        var t = this.teams[o.team];
        b.x = o.x + t.dir * 0.35; b.y = o.y + 0.05; b.z = 1.0;
        b.vx = b.vy = b.vz = 0;
        return;
      }
      var fx = Math.cos(o.face), fy = Math.sin(o.face), sxv = -fy, syv = fx;
      var spd = hyp(o.vx, o.vy);
      // durdurma yalnızca o anda kullanıcının yönettiği oyuncuda geçerlidir (kontrol değişince eski bayrak etkisiz)
      var ot = this.teams[o.team], trap = !!o.trap && ot.human && !ot.auto && ot.players[ot.controlled] === o;
      var rx = b.x - o.x, ry = b.y - o.y, along = rx * fx + ry * fy, lat = rx * sxv + ry * syv, rd = hyp(rx, ry);
      if (spd > 1.6) {
        var bsp = hyp(b.vx, b.vy);
        var turned = bsp > 1 && Math.abs(angDiff(Math.atan2(b.vy, b.vx), o.face)) > 0.9;
        // küçük dokunuş: top öne itilir, yuvarlanıp yavaşlar, oyuncu yetişip yeniden dokunur
        if (!trap && (along < 0.5 || turned) && o.touchCD <= 0 && rd < 1.7) {
          var v = spd * 1.28 + 1.1;
          b.vx = fx * v - sxv * lat * 3; b.vy = fy * v - syv * lat * 3;
          o.touchCD = 0.22; o.touchAt = this.time;
          if (o.kick <= 0) { o.kick = 0.16; o.kickKind = 'touch'; }
        }
        b.vx -= sxv * lat * 5 * dt; b.vy -= syv * lat * 5 * dt;
        var s2 = hyp(b.vx, b.vy), tr = trap ? 3.2 : 1;   // durdurma: top daha çabuk yavaşlar
        if (s2 > 0) { var ns = Math.max(0, s2 - (1.6 + 0.55 * s2) * tr * dt); b.vx *= ns / s2; b.vy *= ns / s2; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (along < 0.28) { b.x += fx * (0.28 - along); b.y += fy * (0.28 - along); }
      } else if (rd < 0.95) {
        var tx = o.x + fx * 0.55, ty = o.y + fy * 0.55;
        var ax = (tx - b.x) * 40 + (o.vx - b.vx) * 12;
        var ay = (ty - b.y) * 40 + (o.vy - b.vy) * 12;
        b.vx += ax * dt; b.vy += ay * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
      } else {
        var s3 = hyp(b.vx, b.vy), tr3 = trap ? 3.2 : 1;
        if (s3 > 0) { var ns3 = Math.max(0, s3 - (1.6 + 0.55 * s3) * tr3 * dt); b.vx *= ns3 / s3; b.vy *= ns3 / s3; }
        b.x += b.vx * dt; b.y += b.vy * dt;
      }
      b.z = 0; b.vz = 0;
      b.roll += hyp(b.vx, b.vy) * dt / F.ballR;
      return;
    }
    this.stepFreeBall(dt);
  };

  M.stepFreeBall = function (dt) {
    var b = this.ball;
    // sürekli çarpışma: adım başına top en çok 6 cm ilerler; hızlı top direği/çizgiyi atlayamaz
    var steps = Math.max(2, Math.ceil(Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) * dt / 0.06));
    var h = dt / steps;
    for (var n = 0; n < steps; n++) {
      b.sx = b.x; b.sy = b.y; b.sz = b.z;
      b.x += b.vx * h; b.y += b.vy * h;
      if (b.z > 0 || b.vz > 0) {
        b.vz -= G * h; b.z += b.vz * h;
        b.vx *= (1 - 0.12 * h); b.vy *= (1 - 0.12 * h);
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -1.5) { b.vz = -b.vz * 0.48; b.vx *= 0.86; b.vy *= 0.86; }
          else b.vz = 0;
        }
      } else {
        var s = hyp(b.vx, b.vy);
        if (s > 0) { var ns = Math.max(0, s - (1.6 + 0.55 * s) * h); b.vx *= ns / s; b.vy *= ns / s; }
      }
      this.collideGoal(b);
    }
    b.roll += hyp(b.vx, b.vy) * dt / F.ballR;
    if (this.phase !== 'play') {
      // oyun dışındayken top tribünlere kaçmasın
      if (b.x < -6 || b.x > F.W + 6) { b.vx *= -0.3; b.x = clamp(b.x, -6, F.W + 6); }
      if (b.y < -4 || b.y > F.H + 4) { b.vy *= -0.3; b.y = clamp(b.y, -4, F.H + 4); }
    }
  };

  M.collideGoal = function (b) {
    var r = F.ballR, pr = F.postR;
    var posts = [0, F.W];
    for (var gi = 0; gi < 2; gi++) {
      var X = posts[gi];
      if (b.z < F.goalH) {
        for (var s = -1; s <= 1; s += 2) {
          var py = F.cy + s * F.goalHalf;
          var dx = b.x - X, dy = b.y - py, d = hyp(dx, dy);
          if (d < r + pr && d > 0.0001) {
            var nx = dx / d, ny = dy / d;
            var vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny;
              if (vn < -3) this.emit('post', {});
            }
            b.x = X + nx * (r + pr); b.y = py + ny * (r + pr);
          }
        }
      }
      if (Math.abs(b.y - F.cy) < F.goalHalf) {
        var dxz = b.x - X, dz = b.z - F.goalH, dd = hyp(dxz, dz);
        if (dd < r + pr && dd > 0.0001) {
          var nx2 = dxz / dd, nz = dz / dd;
          var vn2 = b.vx * nx2 + b.vz * nz;
          if (vn2 < 0) {
            b.vx -= 1.6 * vn2 * nx2; b.vz -= 1.6 * vn2 * nz;
            if (vn2 < -3) this.emit('post', { bar: true });
          }
          b.x = X + nx2 * (r + pr); b.z = F.goalH + nz * (r + pr);
        }
      }
      // ağ: dışarıdan gelen top yan ağdan, üst ağdan ve arka ağdan seker; içeri giren top ağdan çıkamaz
      var behind = gi === 0 ? b.x < 0 : b.x > F.W;
      var backX = gi === 0 ? -F.goalDepth : F.W + F.goalDepth;
      var inDepth = gi === 0 ? b.x > backX - r : b.x < backX + r;
      if (behind && inDepth && b.z < F.goalH + r) {
        var wasInY = Math.abs((b.sy == null ? b.y : b.sy) - F.cy) < F.goalHalf;
        var wasBelow = (b.sz == null ? b.z : b.sz) < F.goalH;
        var wasFront = gi === 0 ? (b.sx == null ? b.x : b.sx) > backX : (b.sx == null ? b.x : b.sx) < backX;
        if (!wasInY && wasBelow && Math.abs(b.y - F.cy) < F.goalHalf + r) {
          var sd = b.y > F.cy ? 1 : -1;
          b.y = F.cy + sd * (F.goalHalf + r); b.vy = sd * Math.abs(b.vy) * 0.2; b.vx *= 0.4;
        } else if (wasInY && !wasBelow && b.z < F.goalH + r) {
          b.z = F.goalH + r; b.vz = Math.abs(b.vz) * 0.2; b.vx *= 0.5; b.vy *= 0.5;
        } else if (!wasFront && Math.abs(b.y - F.cy) < F.goalHalf) {
          b.x = gi === 0 ? backX - r : backX + r; b.vx = -b.vx * 0.2;
        }
      }
      {
        var inside = gi === 0 ? b.x < 0 : b.x > F.W;
        if (inside && Math.abs(b.y - F.cy) < F.goalHalf + 0.3 && Math.abs((b.sy == null ? b.y : b.sy) - F.cy) < F.goalHalf && b.z < F.goalH + 0.1) {
          var back = gi === 0 ? -F.goalDepth + r : F.W + F.goalDepth - r;
          if ((gi === 0 && b.x < back) || (gi === 1 && b.x > back)) { b.x = back; b.vx *= -0.15; b.vy *= 0.6; b.vz *= 0.5; }
          var lim = F.goalHalf - r;
          if (b.y < F.cy - lim) { b.y = F.cy - lim; b.vy = Math.abs(b.vy) * 0.2; }
          if (b.y > F.cy + lim) { b.y = F.cy + lim; b.vy = -Math.abs(b.vy) * 0.2; }
          if (b.z > F.goalH - r) { b.z = F.goalH - r; b.vz = -Math.abs(b.vz) * 0.2; }
        }
      }
    }
  };

  /* ---------- faul ---------- */
  /* Basit ve öngörülebilir karar: arkadan yapılan müdahale çoğunlukla, önden müdahale nadiren fauldür.
     İki takım için aynı kural uygulanır (bilgisayara ayrıcalık yok). */
  M.isFoul = function (q, o) {
    if (this.opts.fouls === false) return false;
    var fx = Math.cos(o.face), fy = Math.sin(o.face);
    var ex = q.x - o.x, ey = q.y - o.y, el = hyp(ex, ey) || 1;
    var behind = (ex * fx + ey * fy) / el < -0.35;
    var p = q.lunge > 0 ? (behind ? 0.55 : 0.08) : (behind ? 0.18 : 0.015);
    return rnd() < p;
  };

  M.callFoul = function (q, o) {
    if (this.opts.fouls === false) return;
    var b = this.ball, ft = this.teams[q.team], vt = this.teams[o.team];
    var x = clamp(o.x, 1, F.W - 1), y = clamp(o.y, 1, F.H - 1);
    var pen = this.inBox(ft, x, y) && Math.abs(x - this.ownGoalX(ft)) > 0.2;
    ft.fouls++;
    q.fouls = (q.fouls || 0) + 1;
    o.down = 1.0; o.fall = 1.0; o.vx *= 0.3; o.vy *= 0.3;
    q.stun = 0.4; q.lunge = 0;
    b.owner = null; b.vx *= 0.2; b.vy *= 0.2;
    this.lastFoul = { team: q.team, num: q.num, victim: o.team, penalty: pen, x: x, y: y, time: this.time };
    this.emit('foul', { team: q.team, victim: o.team, num: q.num, penalty: pen });
    this.startOut(pen ? 'penalty' : 'freekick', vt.idx, x, y, o);
  };

  /* ---------- kurallar ---------- */
  M.defendingTeamOfSide = function (side) {
    // side 0: x=0 tarafındaki kale, side 1: x=W tarafındaki kale
    var t0 = this.teams[0];
    var t0side = t0.dir > 0 ? 0 : 1;
    return side === t0side ? 0 : 1;
  };

  M.checkRules = function () {
    var b = this.ball, r = F.ballR;
    if (b.x + r < 0) { this.lineCross(0); return; }
    if (b.x - r > F.W) { this.lineCross(1); return; }
    if (b.y + r < 0 || b.y - r > F.H) {
      var lt = b.lastTouch < 0 ? 0 : b.lastTouch;
      this.startOut('throw', 1 - lt, b.x, b.y < 0 ? 0 : F.H);
    }
  };

  M.lineCross = function (side) {
    var b = this.ball, r = F.ballR;
    var lineX = side === 0 ? -r : F.W + r;
    var fr = 1;
    var crossed = side === 0 ? (b.px + r >= 0) : (b.px - r <= F.W);
    if (crossed && b.x !== b.px) fr = clamp((lineX - b.px) / (b.x - b.px), 0, 1);
    var yc = b.py + (b.y - b.py) * fr, zc = b.pz + (b.z - b.pz) * fr;
    var def = this.defendingTeamOfSide(side);
    if (crossed && Math.abs(yc - F.cy) < F.goalHalf - r && zc < F.goalH - r) {
      this.scoreGoal(1 - def);
      return;
    }
    if (b.lastTouch === def) this.startOut('corner', 1 - def, side, yc);
    else this.startOut('goalkick', def, side, yc);
  };

  M.scoreGoal = function (team) {
    var t = this.teams[team], b = this.ball;
    t.score++;
    this.phase = 'goal'; this.phaseT = 0; this.goalTeam = team;
    var scorer = b.lastPlayer && b.lastPlayer.team === team ? b.lastPlayer : null;
    if (b.owner) b.owner = null;
    b.shot = null; b.pass = null;
    this.scorer = scorer || t.players[3];
    this.lastGoal = { team: team, own: !scorer, num: scorer ? scorer.num : null, half: this.half, clock: this.clock };
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      p.charging = false; p.sprint = false; p.receiving = 0;
      if (p.team === team) p.celebrate = 1; else p.sad = 1;
    }
    this.emit('goal', { team: team, own: !scorer });
  };

  M.stepGoal = function (dt) {
    this.tickAll(dt);
    this.stepFreeBall(dt);
    var s = this.scorer;
    var ty = s.y < F.cy ? 3 : F.H - 3;
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      var t = this.teams[p.team];
      p.ctrl = 'target';
      if (p.role === 'GK') { var w0 = this.toWorld(t, 0.03, 0.5); p.tx = w0.x; p.ty = w0.y; p.gkSpeed = 3; continue; }
      if (p.celebrate) {
        if (p === s) { p.tx = clamp(s.x, 8, F.W - 8); p.ty = ty; p.speedF = 1.1; }
        else { p.tx = s.x - t.dir * 1.5 + (p.idx - 2) * 0.9; p.ty = s.y + (p.idx % 2 ? 1 : -1); p.speedF = 1; }
      } else {
        var w = this.toWorld(t, p.home.u * 0.8, p.home.v);
        p.tx = w.x; p.ty = w.y; p.speedF = 0.4;
      }
    }
    var save = [this.teams[0].human, this.teams[1].human];
    this.teams[0].human = this.teams[1].human = false;
    this.movePlayers(dt);
    this.teams[0].human = save[0]; this.teams[1].human = save[1];
  };

  /* kind: throw | corner | goalkick | freekick | penalty | offside (dolaylı serbest vuruş). who: tercih edilen kullanıcı */
  M.startOut = function (kind, team, a, yc, who) {
    this.phase = 'out'; this.phaseT = 0;
    var b = this.ball;
    b.owner = null; b.shot = null; b.pass = null;
    var r = { kind: kind, team: team };
    var t = this.teams[team];
    if (kind === 'throw') { r.x = clamp(a, 1, F.W - 1); r.y = yc; }
    else if (kind === 'corner') { r.x = a === 0 ? 0.6 : F.W - 0.6; r.y = yc < F.cy ? 0.6 : F.H - 0.6; }
    else if (kind === 'freekick' || kind === 'offside') { r.x = clamp(a, 1, F.W - 1); r.y = clamp(yc, 1, F.H - 1); r.who = who && who.role !== 'GK' ? who : null; }
    else if (kind === 'penalty') { r.x = this.goalX(t) - t.dir * F.spot; r.y = F.cy; }
    else { var gx = this.ownGoalX(t); r.x = gx + t.dir * F.smallDepth; r.y = F.cy + (yc < F.cy ? -3 : 3); }
    this.restart = r;
    for (var i = 0; i < this.players.length; i++) { var p = this.players[i]; p.charging = false; p.receiving = 0; p.dive = 0; }
    this.computeSetpieceTargets(r);
    this.emit('whistle', { len: 'short' });
    this.emit('out', { kind: kind, team: team });
  };

  M.computeSetpieceTargets = function (r) {
    var i, k, p, w;
    var att = this.teams[r.team], def = this.teams[1 - r.team];
    // alıcı oyuncu
    var taker = null;
    if (r.kind === 'goalkick') taker = att.players[0];
    else if (r.who) taker = r.who;
    else if (r.kind === 'penalty') taker = att.players[3];
    else {
      var bd = 1e9;
      for (k = 1; k < NP; k++) { var d = hyp(att.players[k].x - r.x, att.players[k].y - r.y); if (d < bd) { bd = d; taker = att.players[k]; } }
    }
    r.taker = taker;
    for (i = 0; i < 2; i++) {
      var t = this.teams[i];
      var attacking = t === att;
      for (k = 0; k < NP; k++) {
        p = t.players[k];
        if (p.role === 'GK') { w = this.toWorld(t, 0.03, 0.5); p.tx = w.x; p.ty = w.y; continue; }
        if (r.kind === 'corner') {
          if (attacking) w = p.role === 'FWD' ? this.toWorld(t, 0.88, 0.44) : (k === 4 ? this.toWorld(t, 0.85, 0.58) : (p.role === 'MID' ? this.toWorld(t, 0.7, p.home.v) : this.toWorld(t, 0.55, p.home.v)));
          else w = p.role === 'DEF' ? this.toWorld(t, 0.06, k === 1 ? 0.43 : 0.57) : this.toWorld(t, k === 4 ? 0.11 : 0.17, k === 4 ? 0.5 : p.home.v);
        } else if (r.kind === 'penalty') {
          // ceza sahası ve yayın dışında, topun gerisinde
          var pv = 0.18 + (k - 1) / (NP - 2) * 0.64 + (attacking ? 0.03 : -0.03);
          w = this.toWorld(att, 0.79, pv);
        } else if (r.kind === 'goalkick') {
          if (attacking) w = p.role === 'DEF' ? this.toWorld(t, 0.2, k === 1 ? 0.18 : 0.82) : this.toWorld(t, 0.48, p.home.v);
          else w = this.toWorld(t, p.role === 'DEF' ? 0.45 : 0.68, p.home.v);
        } else {
          w = this.formTarget(t, p, attacking, r.x, r.y);
        }
        p.tx = w.x; p.ty = w.y;
        if (!attacking && r.kind !== 'penalty') {
          // serbest vuruşta rakipler topa 7,8 m (ölçekli 9,15 m) yaklaşamaz
          var keep = (r.kind === 'freekick' || r.kind === 'offside') ? F.circle : 5;
          var ddx = p.tx - r.x, ddy = p.ty - r.y, dd = hyp(ddx, ddy);
          if (dd < keep) { if (dd < 0.01) { ddx = 0; ddy = 1; dd = 1; } p.tx = r.x + ddx / dd * keep; p.ty = r.y + ddy / dd * keep; }
        }
        p.tx = clamp(p.tx, 1, F.W - 1); p.ty = clamp(p.ty, 1, F.H - 1);
      }
    }
    // kaleye yakın serbest vuruşta savunma barajı: top ile kale ortası arasındaki çizgide
    var tgx = this.goalX(att), gdx = tgx - r.x, gdy = F.cy - r.y, gd = hyp(gdx, gdy) || 1;
    r.wall = [];
    if (r.kind === 'freekick' && gd < 30) {
      var ux = gdx / gd, uy = gdy / gd;
      var wallers = def.players.filter(function (q) { return q.role !== 'GK'; })
        .sort(function (a, c) { return hyp(a.x - r.x, a.y - r.y) - hyp(c.x - r.x, c.y - r.y); }).slice(0, gd < 20 ? 3 : 2);
      var wd = Math.min(F.circle, gd - 1.5);
      for (k = 0; k < wallers.length; k++) {
        var off = (k - (wallers.length - 1) / 2) * 0.75;
        wallers[k].tx = r.x + ux * wd - uy * off; wallers[k].ty = r.y + uy * wd + ux * off;
        r.wall.push(wallers[k]);
      }
    }
    // alıcı topun arkasında durur
    if (r.kind === 'throw') {
      // taç atan oyuncu çizginin dışında; en yakın üç takım arkadaşı farklı pas seçenekleri oluşturur
      taker.tx = r.x; taker.ty = r.y < 1 ? -0.4 : F.H + 0.4;
      var inw = r.y < F.cy ? 1 : -1, ad = att.dir;
      var spots = [[ad * 5, 5.5], [-ad * 6, 8.5], [ad * 12, 3.5]];
      var cands = att.players.filter(function (q) { return q !== taker && q.role !== 'GK'; })
        .sort(function (a, c) { return hyp(a.x - r.x, a.y - r.y) - hyp(c.x - r.x, c.y - r.y); }).slice(0, 3);
      r.offers = [];
      for (k = 0; k < cands.length; k++) {
        var ox = clamp(r.x + spots[k][0], 2, F.W - 2), oy = clamp(r.y + inw * spots[k][1], 2, F.H - 2);
        cands[k].tx = ox; cands[k].ty = oy;
        r.offers.push({ p: cands[k], x: ox, y: oy });
      }
    }
    else if (r.kind === 'corner') { taker.tx = r.x + (r.x < 1 ? -0.7 : 0.7); taker.ty = r.y + (r.y < 1 ? -0.5 : 0.5); }
    else if (r.kind === 'freekick' || r.kind === 'penalty') { taker.tx = r.x - gdx / gd * 1.6; taker.ty = r.y - gdy / gd * 1.6; }
    else { taker.tx = r.x - att.dir * 1.2; taker.ty = r.y; }
  };

  M.stepOut = function (dt) {
    this.tickAll(dt);
    var b = this.ball;
    this.stepFreeBall(dt);
    b.vx *= (1 - 2.5 * dt); b.vy *= (1 - 2.5 * dt);
    this.moveTargets(dt, 0.75);
  };

  M.beginSetpiece = function () {
    var r = this.restart;
    this.phase = 'setpiece'; this.phaseT = 0;
    r.ready = false; r.readyT = 0;
    var b = this.ball;
    b.x = b.px = r.x; b.y = b.py = r.y; b.z = b.pz = 0; b.vx = b.vy = b.vz = 0;
    b.owner = null; b.shot = null;
    var t = this.teams[r.team];
    if (t.human && r.taker.role !== 'GK') {
      t.players[t.controlled].ctrl = 'target';
      t.controlled = r.taker.idx;
      // öğrencinin duran topu: otomatik oyun kapanır, kullanma hakkı öğrencidedir (6 sn sonra kendiliğinden)
      t.idleT = 0;
      if (t.auto) { t.auto = false; this.emit('autoOff', { team: t.idx }); }
    }
    this.emit('setpiece', { kind: r.kind, team: r.team });
  };

  M.stepSetpiece = function (dt, inputs) {
    var r = this.restart, tk = r.taker, b = this.ball;
    this.tickAll(dt);
    var att = this.teams[r.team];
    // taç atışı sürüyor: top ellerden temas anında çıkar (çizimdeki atış hareketiyle aynı an)
    if (r.throwing) {
      var f0 = tk.face;
      this.moveTargets(dt, 1);
      tk.face = f0; tk.x = tk.tx; tk.y = tk.ty; tk.vx = tk.vy = 0;
      tk.pose = 'throw'; tk.poseT = 0.35;
      if (this.time >= r.throwing.at - 1e-6) this.releaseThrow(r);
      return;
    }
    if (!r.ready) {
      this.moveTargets(dt, 1.35);
      // kullanan oyuncu yerine varınca hazır; diğerleri ışınlanmadan yürümeyi sürdürür (baraj yerine oturur)
      var dTk = hyp(tk.tx - tk.x, tk.ty - tk.y), bad = this.setpieceViolators(r);
      if ((this.phaseT > 0.6 && dTk < 0.35 && !bad.length) || this.phaseT > 1.0) {
        tk.x = tk.tx; tk.y = tk.ty; tk.vx = tk.vy = 0;
        // süre dolduysa kural mesafesine uymayanlar yerine konur
        for (var bi = 0; bi < bad.length; bi++) { bad[bi].x = bad[bi].tx; bad[bi].y = bad[bi].ty; bad[bi].vx = bad[bi].vy = 0; }
        for (var wi = 0; wi < (r.wall || []).length; wi++) { var wq = r.wall[wi]; wq.x = wq.tx; wq.y = wq.ty; wq.vx = wq.vy = 0; }
        r.ready = true; r.readyT = 0; r.camWait = 0;
        this.emit('setpieceReady', { kind: r.kind, team: r.team });
      }
    } else {
      // pas seçenekleri yerinde durmaz: kısa hareketlerle boşa çıkar
      if (r.offers) for (var k = 0; k < r.offers.length; k++) {
        var o = r.offers[k];
        o.p.tx = clamp(o.x + Math.sin(this.time * 1.25 + k * 2.1) * 1.4 * att.dir, 1, F.W - 1);
        o.p.ty = clamp(o.y + Math.cos(this.time * 0.95 + k * 1.3) * 0.8, 1, F.H - 1);
      }
      this.moveTargets(dt, 0.9);
      tk.x = tk.tx; tk.y = tk.ty; tk.vx = tk.vy = 0;
      // kamera kadrajı hazır olmadan kullanım süresi başlamaz (3D görünüm; en çok 1,6 sn beklenir)
      if (!this.waitCam || r.camReady || r.camWait > 1.6) r.readyT += dt; else r.camWait += dt;
    }
    if (r.kind === 'freekick' || r.kind === 'penalty') tk.face = Math.atan2(F.cy - tk.y, this.goalX(att) - tk.x);
    else tk.face = Math.atan2(F.cy - tk.y, F.cx - tk.x);
    if (r.kind === 'throw') {
      // top yerine varan oyuncunun ellerinde, başının üzerinde; o zamana kadar taç noktasında durur
      r.held = r.ready || hyp(tk.x - tk.tx, tk.y - tk.ty) < 1.0;
      if (r.held) { tk.pose = 'throw'; tk.poseT = 0.2; b.x = tk.x; b.y = r.y < F.cy ? 0.02 : F.H - 0.02; b.z = 2.05; }
      else { b.x = r.x; b.y = r.y; b.z = 0; }
      b.vx = b.vy = b.vz = 0;
    }
    if (!r.ready) return;
    var t = att;
    var humanTaker = t.human && !t.auto && tk.role !== 'GK';
    var inp = inputs[r.team];
    if (humanTaker && inp) {
      var m = hyp(inp.x || 0, inp.y || 0);
      if (m > 0.3) {
        r.aim = { x: inp.x / m, y: inp.y / m };
        if (r.kind !== 'penalty' && r.kind !== 'freekick') tk.face = Math.atan2(r.aim.y, r.aim.x);
      }
      // hedef göstergesi: atışın gideceği takım arkadaşı
      r.preview = (r.kind === 'throw' || r.kind === 'corner' || r.kind === 'goalkick') ? this.setpieceTarget(r) : null;
      if (r.readyT <= 0) return;
      if (inp.pass || inp.shootDown) { this.executeSetpiece(r, !!inp.shootDown); return; }
      // Yardımlı kipte 6 sn sonra duran top kendiliğinden kullanılır; Tam Manuel kipte öğrenci kullanana kadar beklenir
      if (r.readyT > 6 && t.control !== 'manuel') this.executeSetpiece(r, false);
    } else if (r.readyT > (r.kind === 'penalty' ? 1.3 : 0.8)) this.executeSetpiece(r, false);
  };

  /* Duran topta kurala henüz uymayan oyuncular: topa çok yakın rakipler, penaltıda ceza sahasındakiler */
  M.setpieceViolators = function (r) {
    var out = [], def = this.teams[1 - r.team];
    var keep = (r.kind === 'freekick' || r.kind === 'offside') ? F.circle : 5;
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.role === 'GK' || p === r.taker) continue;
      if (r.kind === 'penalty') { if (this.inBox(def, p.x, p.y) && !this.inBox(def, p.tx, p.ty)) out.push(p); continue; }
      if (p.team !== r.team && hyp(p.x - r.x, p.y - r.y) < keep - 0.3 && hyp(p.tx - r.x, p.ty - r.y) >= keep - 0.3) out.push(p);
    }
    return out;
  };

  /* Duran topta seçilecek alıcı (gösterge ve atış aynı kuralı kullanır) */
  M.setpieceTarget = function (r) {
    var t = this.teams[r.team], tk = r.taker;
    if (r.kind === 'throw') return this.pickTarget(t, tk, r.aim, 16);
    if (r.kind === 'corner') { var gx = this.goalX(t); return this.pickTarget(t, tk, r.aim, 40, function (c) { return Math.abs(c.x - gx) > 16 ? 5 : 0; }); }
    return this.pickTarget(t, tk, null, 30, function (c) { return c.role === 'DEF' ? -1 : 0; });
  };

  /* Taç: hazırlık süresi (atış hareketinin temas anına kadar) */
  var THROW_WIND = 0.42;
  M.releaseThrow = function (r) {
    var tk = r.taker, t = this.teams[r.team], b = this.ball, q = r.throwing.q;
    this.phase = 'play'; this.phaseT = 0; this.restart = null;
    b.owner = null; b.shot = null;
    // top çizginin hemen içinde, baş hizasında ellerden çıkar
    b.x = b.px = tk.x; b.y = b.py = r.y < F.cy ? 0.05 : F.H - 0.05; b.z = b.pz = 2.0;
    var inw = r.y < F.cy ? 1 : -1;
    var dx = q.x + q.vx * 0.3 - b.x, dy = q.y + q.vy * 0.3 - b.y, l = hyp(dx, dy) || 1;
    // top hiçbir zaman çizgiye paralel ya da dışarı atılmaz (yeniden taç döngüsü olmasın)
    if (dy * inw < 0.35 * l) { dy = 0.35 * l * inw; l = hyp(dx, dy); }
    var d = Math.min(l, 17), h = d / 1.01 * 0.9;
    tk.pose = 'throw'; tk.poseT = 0.35;
    this.kick(tk, dx / l * h, dy / l * h, 3, 'throw');
    tk.cool = 0.5; tk.kick = 0;
    q.receiving = 1.5;
    b.pass = { team: t.idx, target: q };
    if (t.human) { t.players[t.controlled].ctrl = 'target'; t.controlled = q.idx; }
  };

  M.pickTarget = function (t, from, aim, maxD, pref) {
    var best = null, bs = 1e9;
    for (var k = 1; k < NP; k++) {
      var q = t.players[k];
      if (q === from) continue;
      var dx = q.x - from.x, dy = q.y - from.y, d = hyp(dx, dy);
      if (d < 2) continue;
      var s = d / 10 - Math.min(this.minOppDist(t, q.x, q.y), 6) * 0.3;
      if (aim) { var ang = Math.acos(clamp((dx * aim.x + dy * aim.y) / d, -1, 1)); s += ang * 3; }
      if (pref) s += pref(q);
      if (d > maxD) s += (d - maxD) * 0.3;
      if (s < bs) { bs = s; best = q; }
    }
    return best;
  };

  M.executeSetpiece = function (r, strong) {
    var tk = r.taker, t = this.teams[r.team], b = this.ball;
    var self = this;
    var q, dx, dy, d, h;
    if (r.kind === 'throw') {
      // atış hareketi başlar; top THROW_WIND sonra ellerden çıkar (releaseThrow)
      if (r.throwing) return;
      q = this.setpieceTarget(r);
      r.throwing = { q: q, at: this.time + THROW_WIND };
      r.preview = q;
      tk.kickStart = this.time; tk.kickContact = this.time + THROW_WIND; tk.kickKind = 'throw';
      tk.face = Math.atan2(q.y - tk.y, q.x - tk.x);
      tk.pose = 'throw'; tk.poseT = 0.35;
      return;
    }
    this.phase = 'play'; this.phaseT = 0; this.restart = null;
    b.owner = null;
    if (r.kind === 'corner') {
      q = this.setpieceTarget(r);
      var tx = q.x + (rnd() - 0.5) * 2, ty = q.y + (rnd() - 0.5) * 2;
      dx = tx - b.x; dy = ty - b.y; d = hyp(dx, dy) || 1;
      var vz = strong ? 8.5 : 7.5;
      h = d / (2 * vz / G) * 0.95;
      this.kick(tk, dx / d * h, dy / d * h, vz, 'pass');
      q.receiving = 1.8;
      b.pass = { team: t.idx, target: q };
      if (t.human) { t.players[t.controlled].ctrl = 'target'; t.controlled = q.idx; }
    } else if (r.kind === 'penalty' || r.kind === 'freekick') {
      var human = t.human && !t.auto;
      var gx2 = this.goalX(t), gd2 = hyp(gx2 - b.x, F.cy - b.y);
      var shoot = r.kind === 'penalty' || (human ? strong : gd2 < 26 && rnd() < 0.75);
      if (shoot) {
        // yön: öğrencinin yukarı/aşağı nişanı, yoksa rastgele köşe
        var side = human && r.aim && Math.abs(r.aim.y) > 0.25 ? (r.aim.y > 0 ? 1 : -1) : (rnd() < 0.5 ? -1 : 1);
        var depth = r.kind === 'penalty' ? 0.45 + rnd() * 0.9 : 0.5 + rnd() * 0.6;
        var tyy = F.cy + side * (F.goalHalf - depth);
        var pw = r.kind === 'penalty' ? 0.78 + rnd() * 0.12 : 0.72 + rnd() * 0.2;
        var er = (r.kind === 'penalty' ? 0.025 : 0.05) * (rnd() * 2 - 1) * (t.assist ? 0.5 : 1);
        tk.x = b.x - Math.cos(tk.face) * 0.6; tk.y = b.y - Math.sin(tk.face) * 0.6;
        this.shootAt(tk, pw, gx2, tyy, er);
        if (r.kind === 'freekick' && this.ball.vz < 3.2) this.ball.vz = 3.2 + rnd() * 1.2;   // barajın üstünden
      } else {
        q = this.pickTarget(t, tk, r.aim, 30);
        b.z = 0;
        this.passTo(tk, q, { lob: dist(tk, q) > 20 });
      }
    } else {
      q = this.pickTarget(t, tk, r.kind === 'offside' ? r.aim : null, 30, function (c) { return c.role === 'DEF' ? -1 : 0; });
      b.z = 0;
      this.passTo(tk, q, { lob: dist(tk, q) > 18 });
    }
    void self;
  };

  M.checkHalfEnd = function () {
    if (this.clock < this.halfLen) return;
    if (this.ball.shot && this.clock < this.halfLen + 3) return;
    this.endHalf();
  };

  M.endHalf = function () {
    var b = this.ball;
    b.owner = null; b.shot = null;
    for (var i = 0; i < this.players.length; i++) { this.players[i].charging = false; this.players[i].sprint = false; }
    this.restart = null;
    if (this.half === 1) {
      this.phase = 'halfover'; this.phaseT = 0;
      this.emit('whistle', { len: 'long' });
      this.emit('halftime');
    } else {
      this.phase = 'fullover'; this.phaseT = 0;
      this.emit('whistle', { len: 'final' });
      this.emit('fulltime');
    }
  };

  /* ---------- bilgi penaltısı sonucu ---------- */
  M.applyPenaltyResult = function (team, scored) {
    if (scored) {
      this.teams[team].score++;
      this.lastGoal = { team: team, penalty: true, half: this.half, clock: this.clock };
      this.setupKickoff(1 - team);
      return;
    }
    var d = 1 - team, td = this.teams[d];
    var r = { kind: 'goalkick', team: d, x: this.ownGoalX(td) + td.dir * F.smallDepth, y: F.cy };
    this.restart = r;
    for (var i = 0; i < this.players.length; i++) this.resetPlayerFlags(this.players[i]);
    this.computeSetpieceTargets(r);
    for (i = 0; i < this.players.length; i++) { var p = this.players[i]; p.x = p.tx; p.y = p.ty; }
    this.beginSetpiece();
  };

  /* ---------- bilgi molası için güvenli an ---------- */
  M.isStoppage = function () {
    return (this.phase === 'setpiece' && this.restart && this.restart.ready) || this.phase === 'kickoff';
  };

  M.isSafeForQuiz = function () {
    if (this.isStoppage()) return true;
    if (this.phase !== 'play') return false;
    var b = this.ball;
    if (b.shot) return false;
    if (!b.owner && hyp(b.vx, b.vy) > 12) return false;
    if (b.z > 0.5) return false;
    if (this.inBox(this.teams[0], b.x, b.y) || this.inBox(this.teams[1], b.x, b.y)) return false;
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.kick > 0 || p.lunge > 0 || p.dive > 0 || p.charging) return false;
    }
    return true;
  };

  /* Uzun süre güvenli an çıkmazsa soru yine açılır: maç olduğu anda dondurulur ve cevaptan sonra aynı yerden sürer. */
  M.canFreezeForQuiz = function () {
    var ph = this.phase;
    return (ph === 'play' || ph === 'setpiece' || ph === 'kickoff') && !this.ball.shot;
  };

  /* Bütün olay ve basılı durumları temizler (soru sonrası temiz dönüş için). */
  M.clearTransient = function () {
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      p.charging = false; p.charge = 0; p.sprint = false;
      if (this.isHC(p)) { p.dvx = 0; p.dvy = 0; }
    }
  };

  M.snapshot = function () {
    var b = this.ball;
    return {
      phase: this.phase, half: this.half, clock: this.clock, score: [this.teams[0].score, this.teams[1].score],
      ball: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, owner: b.owner ? b.owner.team + ':' + b.owner.idx : null },
      players: this.players.map(function (p) { return { t: p.team, i: p.idx, x: +p.x.toFixed(2), y: +p.y.toFixed(2) }; })
    };
  };

  DK.Match = Match;
  DK.clamp = clamp;
})(typeof window !== 'undefined' ? window : globalThis);
