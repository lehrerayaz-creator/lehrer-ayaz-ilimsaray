/*
 * Penaltı sahnesi (Bilgi Penaltısı, penaltı serisi ve Bilgi Penaltıları modu)
 * Atıcının arkasından görünüm. Önce yön, sonra yükseklik kilitlenir.
 * speedFactor < 1: nişan göstergesi yavaş (doğru cevap), > 1: hızlı (yanlış cevap).
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var KEEPER_READ = { kolay: 0.22, orta: 0.3, zor: 0.38 };

  function PenaltyScene() {
    this.active = false;
    this.stage = 'idle';
    this.t = 0;
    // sahne başlamadan (ör. ilk soru açıkken) çizilebilsin diye varsayılanlar
    this.o = {}; this.mx = 0; this.my = 0; this.aimX = null; this.aimY = null;
    this.keeperX = 0; this.keeperTarget = 0; this.keeperLift = 0; this.ballP = 0; this.result = null;
  }
  var P = PenaltyScene.prototype;

  /* opts: { shooterKit, keeperKit, shooterName, keeperLevel, speedFactor, auto, label, hint, onDone(scored) } */
  P.start = function (opts) {
    this.o = opts;
    this.gk = opts.keeperRig && DK.penKeeper ? DK.penKeeper.create(opts.keeperRig, opts.keeperLevel) : null;
    this.active = true;
    this.stage = 'intro'; this.t = 0;
    this.mx = -1.3 + Math.random() * 2.6; this.mxDir = Math.random() < 0.5 ? -1 : 1;
    this.my = 0; this.myDir = 1;
    this.aimX = null; this.aimY = null;
    this.keeperX = 0; this.keeperTarget = 0; this.keeperLift = 0;
    this.ballP = 0; this.result = null; this.resultText = '';
    this.autoX = (Math.random() * 2 - 1) * 0.85;
    this.autoY = 0.15 + Math.random() * 0.7;
    this.doneCalled = false;
  };

  P.stop = function () { this.active = false; this.stage = 'idle'; };

  P.speeds = function () {
    var f = this.o.speedFactor || 1;
    return { x: 1.55 * f, y: 1.15 * f };
  };

  P.update = function (dt, action) {
    if (!this.active) return null;
    this.t += dt;
    var ev = null, sp = this.speeds();
    if (this.stage === 'intro') {
      if (this.t > 0.9) { this.stage = 'aimX'; this.t = 0; }
      return null;
    }
    if (this.stage === 'aimX') {
      this.mx += this.mxDir * sp.x * dt;
      if (this.mx > 1.3) { this.mx = 1.3; this.mxDir = -1; }
      if (this.mx < -1.3) { this.mx = -1.3; this.mxDir = 1; }
      var lockX = this.o.auto ? (this.t > 0.6 && Math.abs(this.mx - this.autoX) < 0.06) || this.t > 4 : action;
      if (lockX) { this.aimX = this.mx; this.stage = 'aimY'; this.t = 0; this.my = 0; this.myDir = 1; ev = 'lock'; }
      return ev;
    }
    if (this.stage === 'aimY') {
      this.my += this.myDir * sp.y * dt;
      if (this.my > 1.3) { this.my = 1.3; this.myDir = -1; }
      if (this.my < 0) { this.my = 0; this.myDir = 1; }
      var lockY = this.o.auto ? (this.t > 0.5 && Math.abs(this.my - this.autoY) < 0.06) || this.t > 4 : (action && this.t > 0.12);
      if (lockY) { this.aimY = this.my; this.stage = 'run'; this.t = 0; if (!this.gk) this.decideKeeper(); ev = 'lock'; }
      return ev;
    }
    if (this.stage === 'run') {
      if (this.gk) this.gk.prep = Math.min(1, this.t / 0.55);
      if (this.t > 0.55) { this.stage = 'flight'; this.t = 0; if (this.gk) DK.penKeeper.kick(this); ev = 'kick'; }
      return ev;
    }
    if (this.stage === 'flight') {
      if (this.gk) return DK.penKeeper.update(this, dt);
      var dur = 0.5;
      this.ballP = Math.min(1, this.t / dur);
      var kp = Math.min(1, this.t / 0.42);
      this.keeperX = this.keeperTarget * kp;
      this.keeperLift = Math.sin(kp * Math.PI) * (this.keeperTarget === 0 ? 0.1 : 0.3);
      if (this.ballP >= 1) {
        this.stage = 'result'; this.t = 0;
        ev = this.result;
      }
      return ev;
    }
    if (this.stage === 'result') {
      if (this.gk) DK.penKeeper.update(this, dt);
      if (this.t > 1.7 && !this.doneCalled) {
        this.doneCalled = true;
        this.active = false; this.stage = 'idle';
        if (this.o.onDone) this.o.onDone(this.result === 'goal');
      }
    }
    return null;
  };

  P.decideKeeper = function () {
    var tx = this.aimX, ty = this.aimY;
    var zones = [-0.62, 0, 0.62];
    var correct = Math.abs(tx) < 0.3 ? 0 : (tx < 0 ? -0.62 : 0.62);
    var read = KEEPER_READ[this.o.keeperLevel || 'orta'] || 0.3;
    var k;
    if (Math.random() < read) k = correct;
    else k = zones[Math.floor(Math.random() * 3)];
    this.keeperTarget = k;
    if (Math.abs(tx) > 1.03 || ty > 1.03) { this.result = 'miss'; this.resultText = 'AUTA GİTTİ'; return; }
    if (Math.abs(tx) > 0.95 || ty > 0.95) { this.result = 'post'; this.resultText = ty > 0.95 && Math.abs(tx) <= 0.95 ? 'ÜST DİREK!' : 'DİREK!'; return; }
    var reach = k === 0 ? 0.3 : 0.36;
    if (ty > 0.72 && Math.abs(tx) > 0.62) reach = 0.2;
    if (k === 0 && ty > 0.8) reach = 0.2;
    if (Math.abs(tx - k) < reach) { this.result = 'save'; this.resultText = 'KURTARDI!'; return; }
    this.result = 'goal'; this.resultText = 'GOL!';
  };

  /* ---------------- çizim ---------------- */
  P.render = function (ctx, w, h, low, time) {
    var o = this.o || {};
    // gökyüzü / tribün
    var horizon = h * 0.36;
    ctx.fillStyle = '#1d2330'; ctx.fillRect(0, 0, w, h);
    if (!low) {
      var sg = ctx.createLinearGradient(0, 0, 0, horizon);
      sg.addColorStop(0, '#0f1724'); sg.addColorStop(1, '#2b3445');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, horizon);
      // seyirciler
      var rows = 9, rh = horizon * 0.8 / rows;
      for (var r = 0; r < rows; r++) {
        var y = horizon * 0.1 + r * rh;
        for (var x = (r % 2) * 9; x < w; x += 18) {
          var c = ((x * 13 + r * 7) % 5);
          ctx.fillStyle = ['#e9c46a', '#f4f4f4', '#457b9d', '#e76f51', '#8ecae6'][c];
          ctx.fillRect(x, y + rh * 0.45, 12, rh * 0.45);
          ctx.fillStyle = '#d9a066';
          ctx.beginPath(); ctx.arc(x + 6, y + rh * 0.32, rh * 0.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = '#2b3445'; ctx.fillRect(0, 0, w, horizon);
    }
    // saha kenarı panoları: maçtaki ayet/hadis seçiminin ilk iki içeriği (DK.Panolar)
    var bh = h * 0.07, pz = DK.Panolar, pi = pz ? (pz.secim.length ? pz.secim : pz.dagit([w / 2 / bh, w / 2 / bh], 0)) : [];
    ctx.fillStyle = '#1f242c'; ctx.fillRect(0, horizon - bh, w, bh);
    for (var bi = 0; bi < 2 && pi[bi]; bi++) pz.ciz(ctx, pi[bi], bi * w / 2, horizon - bh, w / 2 - 2, bh);
    // çim (perspektif şeritler)
    ctx.fillStyle = '#358c38'; ctx.fillRect(0, horizon, w, h - horizon);
    var stripes = 10;
    for (var i = 0; i < stripes; i++) {
      var y0 = horizon + (h - horizon) * Math.pow(i / stripes, 1.6);
      var y1 = horizon + (h - horizon) * Math.pow((i + 1) / stripes, 1.6);
      if (i % 2) { ctx.fillStyle = '#3c9a3f'; ctx.fillRect(0, y0, w, y1 - y0); }
    }
    // kale ölçüleri
    var cx = w / 2, gw = Math.min(w * 0.3, h * 0.62), groundY = horizon + (h - horizon) * 0.18;
    var gh = gw * 0.66;
    var left = cx - gw, right = cx + gw, top = groundY - gh;
    // çizgiler
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(2, h * 0.004);
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(w, groundY); ctx.stroke();
    var boxY = horizon + (h - horizon) * 0.55;
    ctx.beginPath(); ctx.moveTo(cx - gw * 2.3, groundY); ctx.lineTo(cx - gw * 3.2, boxY); ctx.lineTo(cx + gw * 3.2, boxY); ctx.lineTo(cx + gw * 2.3, groundY); ctx.stroke();
    // ağ
    var depth = gw * 0.18;
    ctx.fillStyle = 'rgba(230,236,242,0.18)';
    ctx.fillRect(left + depth, top + depth * 0.6, gw * 2 - depth * 2, gh - depth * 0.6);
    if (!low) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath();
      var st = Math.max(6, gw / 18);
      for (var nx = left + depth; nx <= right - depth; nx += st) { ctx.moveTo(nx, top + depth * 0.6); ctx.lineTo(nx, groundY); }
      for (var ny = top + depth * 0.6; ny <= groundY; ny += st) { ctx.moveTo(left + depth, ny); ctx.lineTo(right - depth, ny); }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, top); ctx.lineTo(left + depth, top + depth * 0.6); ctx.lineTo(left + depth, groundY);
    ctx.moveTo(right, top); ctx.lineTo(right - depth, top + depth * 0.6); ctx.lineTo(right - depth, groundY);
    ctx.stroke();
    // golde ağ esnemesi
    if (this.result === 'goal' && (this.stage === 'result')) {
      var gx = cx + (this.aimX || 0) * gw, gyy = groundY - (this.aimY || 0) * gh;
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.ellipse(gx, gyy, gw * 0.18, gh * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    }
    // kaleci
    var u = gh / 2.3;
    var kx = cx + this.keeperX * gw, ky = groundY - this.keeperLift * gh;
    var kk = o.keeperKit || { shirt: '#f59e0b', shorts: '#222', socks: '#f59e0b', skin: '#e0ac69', hair: '#2b1d14' };
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(kx, groundY + u * 0.05, u * (this.stage === 'result' && this.keeperTarget ? 1.0 : 0.5), u * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    var diveDir = this.keeperTarget > 0 ? 1 : (this.keeperTarget < 0 ? -1 : 0);
    var kState = 'gkReady', kPr = 0;
    if (this.stage === 'flight' && diveDir) { kState = 'dive'; kPr = Math.min(1, this.t / 0.5); }
    else if (this.stage === 'result' && diveDir) { kState = 'down'; kPr = 1; }
    DK.drawFootballer(ctx, { sx: kx, sy: groundY, kx: u, ky: u * 0.35, kz: u * 0.97 }, {
      face: Math.PI / 2, state: kState, pr: kPr, side: diveDir || 1, speed: 0, t: time || 0,
      kit: { shirt: kk.shirt, shorts: kk.shorts, socks: kk.socks, trim: kk.trim || '#333', numColor: kk.numColor, skin: '#e0ac69', hair: '#2b1d14', glove: '#fff', boot: '#111' },
      num: 1, gk: true, detail: low ? 0 : 2, V: 1
    });
    // kale direkleri (önde)
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(4, gw * 0.035); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(left, groundY); ctx.lineTo(left, top); ctx.lineTo(right, top); ctx.lineTo(right, groundY); ctx.stroke();

    // nişan göstergeleri
    var mxS = cx + this.mx * gw;
    if (this.stage === 'aimX' || this.stage === 'intro') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 1.3 * gw, groundY - gh * 0.45); ctx.lineTo(cx + 1.3 * gw, groundY - gh * 0.45); ctx.stroke();
      ctx.setLineDash([]);
      this.drawReticle(ctx, mxS, groundY - gh * 0.45, gw * 0.09);
    }
    if (this.stage === 'aimY') {
      var ax = cx + this.aimX * gw;
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ax, groundY); ctx.lineTo(ax, groundY - 1.3 * gh); ctx.stroke();
      ctx.setLineDash([]);
      this.drawReticle(ctx, ax, groundY - this.my * gh, gw * 0.09);
    }
    // top
    var spotY = h * 0.86, spotR = Math.min(w, h) * 0.035;
    var tx = cx + (this.aimX || 0) * gw, ty = groundY - (this.aimY || 0) * gh;
    var p = this.stage === 'flight' ? this.ballP : (this.stage === 'result' ? 1 : 0);
    var e = 1 - Math.pow(1 - p, 2);
    var bxp = cx + (tx - cx) * e, byp = spotY + (ty - spotY) * e - Math.sin(p * Math.PI) * h * 0.05;
    var br = spotR * (1 - 0.72 * e);
    if (this.stage === 'result' && this.result === 'save') { bxp = kx + (this.aimX > this.keeperX ? 1 : -1) * gw * 0.25; byp = ky - gh * 0.35; }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(bxp, spotY + (groundY + 4 - spotY) * e, br * 1.1, br * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    // atıcı (arkadan)
    var su = h * 0.17;
    var runP = this.stage === 'run' ? Math.min(1, this.t / 0.55) : (this.stage === 'flight' || this.stage === 'result' ? 1 : 0);
    var shx = cx - spotR * 5.2 + runP * spotR * 3.4, shy = h * 1.02 - runP * h * 0.12;
    var sk = o.shooterKit || { shirt: '#d62828', shorts: '#fff', socks: '#d62828', trim: '#900' };
    var sState = 'idle', sKp = 0;
    if (this.stage === 'run') { sState = this.t > 0.42 ? 'kick' : 'run'; sKp = Math.min(0.35, (this.t - 0.42) / 0.13 * 0.35); }
    else if (this.stage === 'flight') { sState = 'kick'; sKp = Math.min(1, 0.35 + this.t / 0.3 * 0.65); }
    else if (this.stage === 'result') { sState = 'kick'; sKp = 1; }
    DK.drawFootballer(ctx, { sx: shx, sy: shy, kx: su, ky: su * 0.35, kz: su * 0.97 }, {
      face: -Math.PI / 2 + 0.35, state: sState, kind: 'shot', kp: sKp, phase: this.t * 13, speed: sState === 'run' ? 6 : 0, t: time || 0,
      kit: { shirt: sk.shirt, shorts: sk.shorts, socks: sk.socks, skin: '#c68642', hair: '#2b1d14', trim: sk.trim || '#333', numColor: sk.numColor, boot: '#111', bootAccent: '#ff7b00' },
      num: 10, detail: low ? 0 : 2, V: 1
    });
    DK.drawBall(ctx, bxp, byp, br, (time || 0) * (p > 0 && p < 1 ? 20 : 0), low);
    if (this.stage === 'result' && this.result === 'post') {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(tx, ty, gw * 0.1, 0, Math.PI * 2); ctx.stroke();
    }

    // yazılar
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (this.stage === 'intro' || this.stage === 'aimX' || this.stage === 'aimY') {
      var big = Math.round(Math.max(18, Math.min(w, h * 1.6) * 0.03));
      ctx.font = 'bold ' + big + 'px "Segoe UI", Arial, sans-serif';
      var label = o.label || 'PENALTI';
      this.outlined(ctx, label, cx, h * 0.06, '#ffd166');
      var hint = this.stage === 'aimY' ? 'Yüksekliği seç' : 'Yönü seç';
      if (o.auto) hint = (o.shooterName || 'Bilgisayar') + ' nişan alıyor…';
      ctx.font = 'bold ' + Math.round(big * 0.8) + 'px "Segoe UI", Arial, sans-serif';
      this.outlined(ctx, hint + (o.auto ? '' : '  —  ' + (o.hint || 'ŞUT')), cx, h * 0.6, '#ffffff');
      if (o.speedFactor && o.speedFactor !== 1 && !o.auto) {
        ctx.font = 'bold ' + Math.round(big * 0.62) + 'px "Segoe UI", Arial, sans-serif';
        this.outlined(ctx, o.speedFactor < 1 ? 'Doğru cevap: nişan göstergesi yavaş!' : 'Yanlış cevap: nişan göstergesi daha hızlı', cx, h * 0.66, o.speedFactor < 1 ? '#80ed99' : '#ffb3b3');
      }
    }
    if (this.stage === 'result') {
      var fs2 = Math.round(Math.max(28, Math.min(w, h * 1.6) * 0.075));
      ctx.font = '900 ' + fs2 + 'px "Segoe UI", Arial, sans-serif';
      this.outlined(ctx, this.resultText, cx, h * 0.5, this.result === 'goal' ? '#ffd166' : '#ffffff');
    }
  };

  /* 3D görünüm için nişan göstergesi: proj(u, v) → ekran noktası; u kale yarı genişliği, v kale yüksekliği biriminde */
  P.drawAim = function (ctx, proj, gwPx) {
    var r = Math.max(10, gwPx * 0.09), a, b;
    ctx.save();
    if (this.stage === 'aimX' || this.stage === 'intro') {
      a = proj(-1.3, 0.45); b = proj(1.3, 0.45);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
      var m = proj(this.mx, 0.45); this.drawReticle(ctx, m[0], m[1], r);
    }
    if (this.stage === 'aimY') {
      a = proj(this.aimX, 0); b = proj(this.aimX, 1.3);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
      var n = proj(this.aimX, this.my); this.drawReticle(ctx, n[0], n[1], r);
    }
    if (this.stage === 'result' && this.result === 'post') {
      var pp = proj(this.aimX || 0, this.aimY || 0);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(pp[0], pp[1], r * 1.1, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  };

  /* Başlık, ipucu ve sonuç yazıları (2D ve 3D görünüm ortak) */
  P.drawTexts = function (ctx, w, h) {
    var o = this.o || {}, cx = w / 2;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (this.stage === 'intro' || this.stage === 'aimX' || this.stage === 'aimY') {
      var big = Math.round(Math.max(18, Math.min(w, h * 1.6) * 0.03));
      ctx.font = 'bold ' + big + 'px "Segoe UI", Arial, sans-serif';
      this.outlined(ctx, o.label || 'PENALTI', cx, h * 0.2, '#ffd166');
      var hint = this.stage === 'aimY' ? 'Yüksekliği seç' : 'Yönü seç';
      if (o.auto) hint = (o.shooterName || 'Bilgisayar') + ' nişan alıyor…';
      ctx.font = 'bold ' + Math.round(big * 0.8) + 'px "Segoe UI", Arial, sans-serif';
      this.outlined(ctx, hint + (o.auto ? '' : '  —  ' + (o.hint || 'ŞUT')), cx, h * 0.89, '#ffffff');
      if (o.speedFactor && o.speedFactor !== 1 && !o.auto) {
        ctx.font = 'bold ' + Math.round(big * 0.62) + 'px "Segoe UI", Arial, sans-serif';
        this.outlined(ctx, o.speedFactor < 1 ? 'Doğru cevap: nişan göstergesi yavaş!' : 'Yanlış cevap: nişan göstergesi daha hızlı', cx, h * 0.945, o.speedFactor < 1 ? '#80ed99' : '#ffb3b3');
      }
    }
    if (this.stage === 'result') {
      var fs2 = Math.round(Math.max(28, Math.min(w, h * 1.6) * 0.075));
      ctx.font = '900 ' + fs2 + 'px "Segoe UI", Arial, sans-serif';
      this.outlined(ctx, this.resultText, cx, h * 0.42, this.result === 'goal' ? '#ffd166' : '#ffffff');
    }
    ctx.restore();
  };

  P.outlined = function (ctx, text, x, y, color) {
    ctx.lineWidth = Math.max(3, parseInt(ctx.font.replace(/^\D*(\d+).*/, '$1'), 10) * 0.14);
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  };

  P.drawReticle = function (ctx, x, y, r) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 1.5, y); ctx.lineTo(x - r * 0.5, y); ctx.moveTo(x + r * 0.5, y); ctx.lineTo(x + r * 1.5, y);
    ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x, y - r * 0.5); ctx.moveTo(x, y + r * 0.5); ctx.lineTo(x, y + r * 1.5); ctx.stroke();
  };

  /* Penaltı serisi sayacı: 5'er atış, sonra eşit atışlı ani ölüm. */
  function Shootout(first) {
    this.k = [[], []];
    this.first = first || 0;
    this.turn = this.first;
  }
  Shootout.prototype.record = function (scored) {
    this.k[this.turn].push(!!scored);
    this.turn = 1 - this.turn;
  };
  Shootout.prototype.goals = function (i) { return this.k[i].filter(Boolean).length; };
  Shootout.prototype.winner = function () {
    var na = this.k[0].length, nb = this.k[1].length, ga = this.goals(0), gb = this.goals(1);
    if (na <= 5 && nb <= 5) {
      if (ga > gb + (5 - nb)) return 0;
      if (gb > ga + (5 - na)) return 1;
      return -1;
    }
    if (na === nb && ga !== gb) return ga > gb ? 0 : 1;
    return -1;
  };
  Shootout.prototype.round = function () { return Math.min(this.k[0].length, this.k[1].length) + 1; };

  DK.PenaltyScene = PenaltyScene;
  DK.Shootout = Shootout;
})(typeof window !== 'undefined' ? window : globalThis);
