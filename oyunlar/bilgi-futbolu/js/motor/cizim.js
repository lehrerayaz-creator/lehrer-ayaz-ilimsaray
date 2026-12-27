/*
 * DKAB360 Bilgi Futbolu — Çizim motoru (2.5D yayın kamerası)
 *
 * Tek bir perspektif kamera (Cam) dünya koordinatlarını (x: saha boyu, y: saha eni, z: yükseklik, metre)
 * ekrana dönüştürür. Saha, çizgiler, kaleler, tribünler, oyuncu eklemleri, top ve gölgeler aynı dönüşümü kullanır.
 * Kamera sapma (yaw) ve yuvarlanma (roll) içermez: aynı y'deki zemin noktaları ekranda yatay bir çizgiye düşer.
 * Bu sayede çim ve tribün dokuları şeritler hâlinde perspektife uygun çizilir.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var F = DK.FIELD;

  /* ------------------------------------------------------------------ renk */
  function rgb(hex) {
    var c = String(hex).replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) {
    var v = rgb(hex), r = v[0], g = v[1], b = v[2];
    if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function rgba(hex, a) { var v = rgb(hex); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function lum(hex) { var v = rgb(hex); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; }
  function RNG(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  DK.shade = shade; DK.lum = lum; DK.roundRect = roundRect; DK.rgba = rgba;

  var SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#f6d2a8', '#d9a066'];
  var HAIRS = ['#2b1d14', '#4a3222', '#1b1b1b', '#6b4423', '#a0522d', '#3a2a1a'];
  var SUN = [0.55, 0.32];   // gölge yönü: 1 m yükseklik başına zemindeki kayma

  /* ------------------------------------------------------------------ kamera */
  function Cam() { this.f = 1000; this.cx = 0; this.cy = 0; this.Cx = 0; this.Cy = 0; this.Cz = 0; this.c = 1; this.s = 0; }
  Cam.prototype.set = function (tx, ty, R, th, f, cx, cy) {
    this.tx = tx; this.ty = ty; this.R = R; this.th = th; this.f = f; this.cx = cx; this.cy = cy;
    this.c = Math.cos(th); this.s = Math.sin(th);
    this.Cx = tx; this.Cy = ty + R * this.c; this.Cz = R * this.s;
  };
  /* dünya → ekran: [sx, sy, piksel/metre, derinlik] */
  Cam.prototype.p = function (x, y, z) {
    var dy = y - this.Cy, dz = z - this.Cz;
    var d = -dy * this.c - dz * this.s;
    if (d < 0.5) d = 0.5;
    var k = this.f / d;
    return [this.cx + (x - this.Cx) * k, this.cy - (-dy * this.s + dz * this.c) * k, k, d];
  };
  /* ekran satırı → zemindeki y */
  Cam.prototype.groundY = function (sy) {
    var v = (this.cy - sy) / this.f, den = v * this.c - this.s;
    if (den > -1e-4) return NaN;
    return this.Cy + this.Cz * (v * this.s + this.c) / den;
  };
  Cam.prototype.kGround = function (y) { return this.f / Math.max(0.5, -(y - this.Cy) * this.c + this.Cz * this.s); };
  /* ekran → zemin (dokunmatik hedefler için) */
  Cam.prototype.toGround = function (sx, sy) {
    var y = this.groundY(sy);
    if (isNaN(y)) return null;
    return { x: this.Cx + (sx - this.cx) / this.kGround(y), y: y };
  };
  DK.Cam = Cam;

  /* ------------------------------------------------------------------ futbolcu iskeleti */
  var THIGH = 0.46, SHIN = 0.44, UPARM = 0.29, FOREARM = 0.27;

  function ik(hip, ank, bend, l1, l2) {
    var dx = ank[0] - hip[0], dy = ank[1] - hip[1], dz = ank[2] - hip[2];
    var d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001, mx = l1 + l2 - 0.002;
    if (d > mx) { var sc = mx / d; dx *= sc; dy *= sc; dz *= sc; d = mx; ank = [hip[0] + dx, hip[1] + dy, hip[2] + dz]; }
    var a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    var ux = dx / d, uy = dy / d, uz = dz / d, bd = bend[0] * ux + bend[1] * uy + bend[2] * uz;
    var bx = bend[0] - ux * bd, by = bend[1] - uy * bd, bz = bend[2] - uz * bd, bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
    return [[hip[0] + ux * a + bx / bl * h, hip[1] + uy * a + by / bl * h, hip[2] + uz * a + bz / bl * h], ank];
  }

  /* Gövde koordinatları: [ileri, sol, yukarı]. Durumlar: idle, run, kick, tackle, throw, gkReady, gkHold, dive, down, celebrate, plane, sad, sit */
  function pose(o) {
    var st = o.state || 'idle', t = o.t || 0, sp = o.speed || 0;
    var sf = Math.min(1, sp / 7), spr = o.sprint ? 1 : 0, ph = o.phase || 0;
    var hipZ = 0.95, lean = 0.02, headDown = 0, lift = 0, rot = 0;
    var fL = [0.02, 0.12, 0.08], fR = [0.02, -0.12, 0.08];
    var hL = null, hR = null, swing = 0, eb = 0.3, out = 0.07;
    var moving = sp > 0.7;
    if (st === 'idle' && moving) st = 'run';
    if (st === 'run' || st === 'celebrate' || st === 'plane' || st === 'sad') {
      if (moving) {
        var A = 0.12 + 0.34 * sf + 0.08 * spr, H = 0.07 + 0.2 * sf + 0.12 * spr;
        var cl = Math.cos(ph), cr = Math.cos(ph + Math.PI);
        fL = [A * Math.sin(ph), 0.11, 0.08 + H * Math.pow(Math.max(0, cl), 1.5)];
        fR = [A * Math.sin(ph + Math.PI), -0.11, 0.08 + H * Math.pow(Math.max(0, cr), 1.5)];
        hipZ = 0.95 - 0.05 * sf - 0.03 * spr + 0.03 * sf * Math.abs(Math.cos(ph));
        lean = 0.06 + 0.12 * sf + 0.1 * spr;
        swing = Math.sin(ph) * (0.3 + 0.55 * sf + 0.2 * spr);
        eb = 0.75 + 0.6 * sf;
      } else {
        hipZ = 0.95 + 0.006 * Math.sin(t * 2.2 + (o.seed || 0));
        swing = 0.05 * Math.sin(t * 1.3 + (o.seed || 0));
      }
    }
    if (st === 'celebrate') {
      lift = moving ? 0 : Math.abs(Math.sin(t * 7 + (o.seed || 0))) * 0.28;
      hL = [0.05, 0.32, 2.05]; hR = [0.05, -0.32, 2.05];
    } else if (st === 'plane') {
      hL = [0, 0.78, 1.42]; hR = [0, -0.78, 1.42]; lean = 0.15;
    } else if (st === 'sad') {
      lean = 0.16; headDown = 0.35; swing *= 0.4; eb = 0.15;
    } else if (st === 'kick') {
      var kp = o.kp, shot = o.kind === 'shot';
      if (o.kind === 'touch') {
        fL = [-0.05, 0.13, 0.08];
        var tp = Math.sin(Math.min(1, kp) * Math.PI);
        fR = [0.1 + 0.25 * tp, -0.08, 0.08 + 0.06 * tp];
        lean = 0.12 + 0.1 * sf; swing = 0.25; eb = 0.9;
      } else {
        fL = [0.08, 0.2, 0.08];                       // destek ayağı yerde
        if (kp < 0.35) { var u0 = kp / 0.35; fR = [-0.48 * u0, -0.1, 0.08 + 0.34 * u0]; }
        else if (kp < 0.55) { var u1 = (kp - 0.35) / 0.2; fR = [-0.48 + 0.98 * u1, -0.08, 0.42 - 0.3 * u1]; }
        else { var u2 = (kp - 0.55) / 0.45; fR = [0.5 + 0.15 * u2, -0.06, 0.12 + (shot ? 0.6 : 0.28) * u2]; }
        hL = [0.12, 0.6, 1.2]; hR = [-0.3, -0.32, 0.95];
        lean = shot ? (kp > 0.4 ? -0.08 : 0.05) : 0.04;
        hipZ = 0.9;
      }
    } else if (st === 'tackle') {
      hipZ = 0.6; fL = [-0.3, 0.14, 0.08]; fR = [0.85, -0.08, 0.12]; lean = -0.3;
      hL = [-0.25, 0.42, 0.45]; hR = [0.2, -0.38, 1.0];
    } else if (st === 'throw') {
      fL = [-0.05, 0.13, 0.08]; fR = [0.12, -0.13, 0.08]; lean = -0.1;
      hL = [-0.08, 0.13, 2.05]; hR = [-0.08, -0.13, 2.05];
    } else if (st === 'gkReady') {
      hipZ = 0.8 + 0.01 * Math.sin(t * 5); fL = [0.02, 0.25, 0.08]; fR = [0.02, -0.25, 0.08]; lean = 0.2;
      hL = [0.36, 0.27, 1.08]; hR = [0.36, -0.27, 1.08];
      if (moving) { var shf = Math.sin(ph) * 0.06; fL[0] += shf; fR[0] -= shf; }
    } else if (st === 'gkHold') {
      hL = [0.24, 0.09, 1.17]; hR = [0.24, -0.09, 1.17]; lean = 0.05;
    } else if (st === 'dive' || st === 'down') {
      var pr = o.pr || 0;
      fL = [0, 0.1, 0.06]; fR = [0, -0.1, 0.06];
      hL = [0.12, 0.13, 2.15]; hR = [0.12, -0.13, 2.15];
      lean = 0;
      if (st === 'dive') { rot = (o.side || 1) * Math.min(1, pr * 2.4) * 1.38; lift = 0.38 * Math.sin(Math.min(1, pr) * Math.PI); }
      else { rot = (o.side || 1) * 1.38 * Math.min(1, pr); }
      if (o.screenRot) { o.screenAngle = rot; rot = 0; }
    } else if (st === 'sit') {
      hipZ = 0.48; fL = [0.42, 0.12, 0.08]; fR = [0.42, -0.12, 0.08]; lean = -0.05;
      hL = [0.3, 0.18, 0.62]; hR = [0.3, -0.18, 0.62];
    }

    var sl = Math.sin(lean), clv = Math.cos(lean);
    var J = {};
    J.hip = [0, 0, hipZ];
    J.hipL = [0, 0.11, hipZ]; J.hipR = [0, -0.11, hipZ];
    J.shL = [0.48 * sl, 0.21, hipZ + 0.48 * clv];
    J.shR = [0.48 * sl, -0.21, hipZ + 0.48 * clv];
    J.neck = [0.54 * sl, 0, hipZ + 0.54 * clv];
    J.head = [0.54 * sl + 0.13 * Math.sin(lean + headDown), 0, hipZ + 0.54 * clv + 0.13 * Math.cos(lean + headDown)];
    var lg = ik(J.hipL, fL, [1, 0, 0.1], THIGH, SHIN); J.kneeL = lg[0]; J.ankL = lg[1];
    lg = ik(J.hipR, fR, [1, 0, 0.1], THIGH, SHIN); J.kneeR = lg[0]; J.ankR = lg[1];
    function arm(sh, side, hand, sw) {
      if (hand) return ik(sh, hand, [-0.6, side * 0.5, -0.4], UPARM, FOREARM);
      var ua = [Math.sin(sw), side * out, -Math.cos(sw)], ul = Math.sqrt(ua[0] * ua[0] + ua[1] * ua[1] + ua[2] * ua[2]);
      var el = [sh[0] + ua[0] / ul * UPARM, sh[1] + ua[1] / ul * UPARM, sh[2] + ua[2] / ul * UPARM];
      var fa = [Math.sin(sw + eb), side * out * 0.4, -Math.cos(sw + eb)], fl = Math.sqrt(fa[0] * fa[0] + fa[1] * fa[1] + fa[2] * fa[2]);
      return [el, [el[0] + fa[0] / fl * FOREARM, el[1] + fa[1] / fl * FOREARM, el[2] + fa[2] / fl * FOREARM]];
    }
    var aL = arm(J.shL, 1, hL, -swing), aR = arm(J.shR, -1, hR, swing);
    J.elL = aL[0]; J.handL = aL[1]; J.elR = aR[0]; J.handR = aR[1];
    J.toeL = [J.ankL[0] + 0.19, J.ankL[1], Math.max(0.02, J.ankL[2] - 0.05)];
    J.toeR = [J.ankR[0] + 0.19, J.ankR[1], Math.max(0.02, J.ankR[2] - 0.05)];
    if (rot || lift) {
      var cr2 = Math.cos(rot), sr2 = Math.sin(rot), zc = 0.55;
      for (var k in J) {
        if (!J.hasOwnProperty(k)) continue;
        var v = J[k], s0 = v[1], z0 = v[2] - zc;
        v[1] = s0 * cr2 - z0 * sr2;
        v[2] = zc + s0 * sr2 + z0 * cr2 + lift;
        if (v[2] < 0.05) v[2] = 0.05;
      }
    }
    return J;
  }

  function hull(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }

  /*
   * Futbolcu çizimi.
   * b: { sx, sy, kx, ky, kz }  ayak noktası ve metre başına piksel (x yönü, y yönü (aşağı +), yukarı (+))
   * o: { face, state, phase, speed, sprint, kit, num, gk, t, seed, kp, kind, pr, side, detail(0-2), V }
   */
  function drawFootballer(ctx, b, o) {
    var fx = Math.cos(o.face), fy = Math.sin(o.face), sxv = -fy, syv = fx;
    var V = o.V || 1, kx = b.kx * V, ky = b.ky * V, kz = b.kz * V;
    // kaleci uzanması: yan yön ekranda derinliğe düşüyorsa dönüş ekran düzleminde yapılır (okunur olsun)
    o.screenRot = (o.state === 'dive' || o.state === 'down') && Math.abs(syv * ky) > Math.abs(sxv * kx);
    o.screenAngle = 0;
    var J = pose(o);
    if (o.screenRot && o.screenAngle) {
      ctx.save();
      var pivY = b.sy - 0.55 * kz;
      ctx.translate(b.sx, pivY); ctx.rotate(o.screenAngle * (syv >= 0 ? 1 : -1)); ctx.translate(-b.sx, -pivY);
      o.screenRot = false;
      drawFootballerJ(ctx, b, o, J, fx, fy, sxv, syv, kx, ky, kz);
      ctx.restore();
      return;
    }
    drawFootballerJ(ctx, b, o, J, fx, fy, sxv, syv, kx, ky, kz);
  }
  function drawFootballerJ(ctx, b, o, J, fx, fy, sxv, syv, kx, ky, kz) {
    var S = {};
    function proj(j) {
      var wx = j[0] * fx + j[1] * sxv, wy = j[0] * fy + j[1] * syv;
      return [b.sx + wx * kx, b.sy + wy * ky - j[2] * kz, wy];
    }
    for (var key in J) if (J.hasOwnProperty(key)) S[key] = proj(J[key]);
    var kit = o.kit, det = o.detail == null ? 2 : o.detail;
    var line = det >= 2 ? 'rgba(20,24,30,0.5)' : null;
    var px = kx;   // metre başına piksel (kalınlıklar)
    function seg(a, c, w, col, outline) {
      if (outline && line) {
        ctx.strokeStyle = line; ctx.lineWidth = w * px + 2;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      }
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, w * px);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    }
    function lerp(a, c, t) { return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t]; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    function leg(side) {
      var hp = S['hip' + side], kn = S['knee' + side], an = S['ank' + side], to = S['toe' + side];
      seg(hp, kn, 0.2, kit.skin, true);
      seg(kn, an, 0.145, kit.skin, true);
      var sockTop = lerp(kn, an, 0.16);
      seg(sockTop, an, 0.155, kit.socks, false);
      if (det >= 1) seg(sockTop, lerp(kn, an, 0.25), 0.16, kit.trim, false);
      seg(an, to, 0.13, kit.boot || '#121212', true);
      if (det >= 2) { ctx.fillStyle = kit.bootAccent || '#e9ecef'; ctx.beginPath(); ctx.arc(to[0], to[1], Math.max(0.8, 0.03 * px), 0, 6.283); ctx.fill(); }
      seg(hp, lerp(hp, kn, 0.42), 0.24, kit.shorts, false);   // şort paçası
    }
    function armDraw(side) {
      var sh = S['sh' + side], el = S['el' + side], hd = S['hand' + side];
      seg(sh, el, 0.125, kit.skin, true);
      seg(el, hd, 0.105, kit.skin, true);
      seg(sh, lerp(sh, el, 0.55), 0.15, kit.shirt, false);
      if (det >= 1) seg(lerp(sh, el, 0.5), lerp(sh, el, 0.56), 0.152, kit.trim, false);
      ctx.fillStyle = o.gk ? (kit.glove || '#f1f3f5') : kit.skin;
      ctx.beginPath(); ctx.arc(hd[0], hd[1], Math.max(1.2, (o.gk ? 0.075 : 0.055) * px), 0, 6.283); ctx.fill();
    }
    function polyHull(pts) {
      var hl = hull(pts);
      ctx.beginPath();
      hl.forEach(function (pp, i) { if (i) ctx.lineTo(pp[0], pp[1]); else ctx.moveTo(pp[0], pp[1]); });
      ctx.closePath();
      return hl;
    }
    function torso() {
      // gövde: omuz ve kalçadaki derinlikli noktaların ekrandaki dış zarfı (her açıdan doğru genişlik)
      var pts = [], hz = J.hip[2];
      [[J.shL, 1], [J.shR, -1]].forEach(function (sp) {
        var q = sp[0];
        [[0.13, 0], [-0.12, 0], [0.09, -0.06], [-0.1, -0.06]].forEach(function (d) {
          pts.push(proj([q[0] + d[0], q[1] + sp[1] * d[1], q[2] - 0.03 + (d[1] ? -0.04 : 0)]));
        });
      });
      [[0.12, 0.17], [-0.12, 0.17], [0.12, -0.17], [-0.12, -0.17]].forEach(function (d) { pts.push(proj([J.hip[0] + d[0], d[1], hz + 0.04])); });
      var hl = polyHull(pts);
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      hl.forEach(function (pp) { minX = Math.min(minX, pp[0]); maxX = Math.max(maxX, pp[0]); minY = Math.min(minY, pp[1]); maxY = Math.max(maxY, pp[1]); });
      if (det >= 1) {
        var g = ctx.createLinearGradient(minX, minY, maxX, maxY);
        g.addColorStop(0, shade(kit.shirt, 0.22)); g.addColorStop(0.45, kit.shirt); g.addColorStop(1, shade(kit.shirt, -0.3));
        ctx.fillStyle = g;
      } else ctx.fillStyle = kit.shirt;
      ctx.fill();
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); }
      // şort
      var sp2 = [];
      [[0.13, 0.18], [-0.13, 0.18], [0.13, -0.18], [-0.13, -0.18]].forEach(function (d) { sp2.push(proj([d[0], d[1], hz + 0.05])); });
      sp2.push(proj(lerp(J.hipL, J.kneeL, 0.3))); sp2.push(proj(lerp(J.hipR, J.kneeR, 0.3)));
      sp2.push(proj([0, 0, hz - 0.14]));
      polyHull(sp2);
      ctx.fillStyle = kit.shorts; ctx.fill();
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); }
      // kumaş kıvrımı ve ışık
      if (det >= 2 && maxY - minY > 14) {
        ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(minX + (maxX - minX) * 0.3, minY + (maxY - minY) * 0.55); ctx.quadraticCurveTo(minX + (maxX - minX) * 0.5, minY + (maxY - minY) * 0.7, minX + (maxX - minX) * 0.72, minY + (maxY - minY) * 0.58); ctx.stroke();
      }
      // yaka
      var nk = S.neck;
      ctx.fillStyle = kit.trim;
      ctx.beginPath(); ctx.ellipse(nk[0], nk[1] + 0.03 * kz, Math.max(1.5, 0.08 * px), Math.max(1, 0.035 * kz), 0, 0, 6.283); ctx.fill();
      // numara: sırt kameraya dönükse sırtta büyük, yüzü dönükse göğüste küçük
      var h2 = maxY - minY;
      if (o.num != null && h2 > 9) {
        var cxn = (S.shL[0] + S.shR[0] + S.hipL[0] + S.hipR[0]) / 4, cyn = (S.shL[1] + S.shR[1]) / 2 * 0.55 + (S.hipL[1] + S.hipR[1]) / 2 * 0.45;
        if (fy < -0.2) {
          ctx.save(); ctx.translate(cxn, cyn); ctx.scale(Math.max(0.35, Math.min(1, -fy * 1.2)), 1);
          ctx.font = '800 ' + Math.round(h2 * 0.42) + 'px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (det >= 2) { ctx.lineWidth = Math.max(1, h2 * 0.05); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeText(String(o.num), 0, 0); }
          ctx.fillStyle = kit.numColor || '#fff'; ctx.fillText(String(o.num), 0, 0);
          ctx.restore();
        } else if (fy > 0.3 && det >= 1 && h2 > 16) {
          ctx.font = '700 ' + Math.round(h2 * 0.16) + 'px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = kit.numColor || '#fff';
          ctx.fillText(String(o.num), cxn - (maxX - minX) * 0.18, cyn - h2 * 0.12);
          ctx.fillStyle = kit.trim; ctx.beginPath(); ctx.arc(cxn + (maxX - minX) * 0.18, cyn - h2 * 0.12, Math.max(1, h2 * 0.06), 0, 6.283); ctx.fill();
        }
      }
    }
    function head() {
      var nk = S.neck, hd = S.head;
      seg(nk, hd, 0.11, kit.skin, false);
      var r = Math.max(2, 0.135 * px);
      ctx.fillStyle = kit.skin;
      ctx.beginPath(); ctx.arc(hd[0], hd[1], r, 0, 6.283); ctx.fill();
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); }
      // saç: başın arka ve üst kısmını kaplar
      var bxs = -fx * kx, bys = -fy * ky, bl = Math.sqrt(bxs * bxs + bys * bys) || 1;
      ctx.save();
      ctx.beginPath(); ctx.arc(hd[0], hd[1], r * 1.04, 0, 6.283); ctx.clip();
      ctx.fillStyle = kit.hair;
      ctx.beginPath(); ctx.arc(hd[0] + bxs / bl * r * 0.42, hd[1] + bys / bl * r * 0.3 - r * 0.42, r * 1.02, 0, 6.283); ctx.fill();
      ctx.restore();
      if (det >= 1 && r > 4) {
        ctx.fillStyle = '#2a1d17';
        if (fy > 0.15) {
          var ex = r * 0.36;
          ctx.beginPath(); ctx.arc(hd[0] - ex + fx * r * 0.2, hd[1] + r * 0.12, Math.max(0.8, r * 0.12), 0, 6.283);
          ctx.arc(hd[0] + ex + fx * r * 0.2, hd[1] + r * 0.12, Math.max(0.8, r * 0.12), 0, 6.283); ctx.fill();
        } else if (Math.abs(fx) > 0.55 && fy > -0.45) {
          ctx.beginPath(); ctx.arc(hd[0] + Math.sign(fx) * r * 0.55, hd[1] + r * 0.1, Math.max(0.8, r * 0.12), 0, 6.283); ctx.fill();
          ctx.fillStyle = shade(kit.skin, -0.15);
          ctx.beginPath(); ctx.arc(hd[0] - Math.sign(fx) * r * 0.1, hd[1] + r * 0.12, Math.max(0.8, r * 0.2), 0, 6.283); ctx.fill();
        }
      }
    }
    var torsoDepth = (S.shL[2] + S.shR[2] + S.hipL[2] + S.hipR[2]) / 4;
    var parts = [
      { d: (S.hipL[2] + S.ankL[2]) / 2 - 0.001, f: function () { leg('L'); } },
      { d: (S.hipR[2] + S.ankR[2]) / 2 - 0.001, f: function () { leg('R'); } },
      { d: (S.shL[2] + S.handL[2]) / 2, f: function () { armDraw('L'); } },
      { d: (S.shR[2] + S.handR[2]) / 2, f: function () { armDraw('R'); } }
    ];
    parts.sort(function (a, c) { return a.d - c.d; });
    var drawnTorso = false;
    for (var i = 0; i < parts.length; i++) {
      if (!drawnTorso && parts[i].d > torsoDepth + 0.02) { torso(); head(); drawnTorso = true; }
      parts[i].f();
    }
    if (!drawnTorso) { torso(); head(); }
  }
  DK.drawFootballer = drawFootballer;
  DK.posePlayer = pose;

  /* Basit çağrı (penaltı sahnesi): ayak noktası + metre başına piksel */
  DK.drawPlayer = function (ctx, sx, sy, u, o) {
    drawFootballer(ctx, { sx: sx, sy: sy, kx: u, ky: u * (o.k == null ? 0.4 : o.k), kz: u * (o.zh == null ? 0.95 : o.zh) }, o);
  };

  /* ------------------------------------------------------------------ top */
  var ICO = (function () {
    var t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    return v.map(function (a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); return [a[0] / l, a[1] / l, a[2] / l]; });
  })();
  function rotMul(M, ax, ay, az, ang) {
    var c = Math.cos(ang), s = Math.sin(ang), C = 1 - c;
    var Rm = [c + ax * ax * C, ax * ay * C - az * s, ax * az * C + ay * s,
      ay * ax * C + az * s, c + ay * ay * C, ay * az * C - ax * s,
      az * ax * C - ay * s, az * ay * C + ax * s, c + az * az * C];
    var o = new Array(9);
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o[i * 3 + j] = Rm[i * 3] * M[j] + Rm[i * 3 + 1] * M[3 + j] + Rm[i * 3 + 2] * M[6 + j];
    return o;
  }
  /* Küre üzerindeki beşgen lekelerini dönüş matrisine göre çizer (topun dönüşü görünür) */
  function drawSphereBall(ctx, x, y, r, M, view, det) {
    if (det >= 1) {
      var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#eceef0'); g.addColorStop(1, '#9ea4aa');
      ctx.fillStyle = g;
    } else ctx.fillStyle = '#f4f4f4';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    if (r > 3) {
      ctx.fillStyle = '#1d2024';
      for (var i = 0; i < ICO.length; i++) {
        var a = ICO[i];
        var nx = M[0] * a[0] + M[1] * a[1] + M[2] * a[2], ny = M[3] * a[0] + M[4] * a[1] + M[5] * a[2], nz = M[6] * a[0] + M[7] * a[1] + M[8] * a[2];
        var depth = nx * view.d[0] + ny * view.d[1] + nz * view.d[2];
        if (depth < 0.15) continue;
        var w = nx * view.u[0] + ny * view.u[1] + nz * view.u[2];
        ctx.beginPath(); ctx.arc(x + nx * r * 0.8, y - w * r * 0.8, r * 0.26 * Math.sqrt(depth), 0, 6.283); ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
  }
  DK.drawSphereBall = drawSphereBall;
  DK.ballRotate = rotMul;
  DK.drawBall = function (ctx, x, y, r, roll, low) {
    var M = rotMul([1, 0, 0, 0, 1, 0, 0, 0, 1], 1, 0.3, 0, roll || 0);
    drawSphereBall(ctx, x, y, r, M, { d: [0, 0.4, 0.92], u: [0, -0.92, 0.4] }, low ? 0 : 2);
  };

  /* ------------------------------------------------------------------ dokular */
  var GX0 = -45, GX1 = 135, GY0 = -8, GY1 = 68;     // zemin dokusunun kapsadığı alan (metre)
  function makeGroundTexture(tpm, q) {
    var W = Math.round((GX1 - GX0) * tpm), H = Math.round((GY1 - GY0) * tpm);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    function X(x) { return (x - GX0) * tpm; }
    function Y(y) { return (y - GY0) * tpm; }
    var rnd = RNG(1234);
    g.fillStyle = '#5f6b5d'; g.fillRect(0, 0, W, H);             // pist / beton
    g.fillStyle = '#3b7d34'; g.fillRect(X(-7), Y(-6.6), X(F.W + 7) - X(-7), Y(F.H + 6.6) - Y(-6.6));
    var n = 16, sw = F.W / n;                                    // biçme şeritleri
    for (var i = -2; i < n + 2; i++) {
      g.fillStyle = i % 2 === 0 ? '#4e9b41' : '#43893a';
      g.fillRect(X(i * sw), Y(-6.6), sw * tpm + 1, Y(F.H + 6.6) - Y(-6.6));
    }
    for (var j = 0; j < 9; j += 2) {                             // enine hafif biçme
      g.fillStyle = 'rgba(255,255,230,0.035)';
      g.fillRect(X(-7), Y(-6.6 + j * 8.1), X(F.W + 7) - X(-7), 8.1 * tpm);
    }
    for (i = 0; i < 110; i++) {                                   // doğal ton farkları
      var bx = -6 + rnd() * (F.W + 12), by = -6 + rnd() * (F.H + 12), br = (2 + rnd() * 8) * tpm;
      var gr = g.createRadialGradient(X(bx), Y(by), 0, X(bx), Y(by), br);
      gr.addColorStop(0, rnd() < 0.5 ? 'rgba(235,245,170,0.06)' : 'rgba(10,45,10,0.07)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(X(bx), Y(by), br, 0, 6.283); g.fill();
    }
    [[2.5, F.cy, 3.2], [F.W - 2.5, F.cy, 3.2], [F.spot, F.cy, 1.2], [F.W - F.spot, F.cy, 1.2], [F.cx, F.cy, 1.5]].forEach(function (w) {
      var gr2 = g.createRadialGradient(X(w[0]), Y(w[1]), 0, X(w[0]), Y(w[1]), w[2] * tpm);
      gr2.addColorStop(0, 'rgba(160,140,80,0.22)'); gr2.addColorStop(1, 'rgba(160,140,80,0)');
      g.fillStyle = gr2; g.beginPath(); g.arc(X(w[0]), Y(w[1]), w[2] * tpm, 0, 6.283); g.fill();
    });
    if (q >= 1) {                                                 // ince, gözü yormayan çim dokusu
      var id = g.getImageData(0, 0, W, H), d = id.data, amp = q >= 2 ? 9 : 6;
      for (var p = 0; p < d.length; p += 4) {
        var nn = (rnd() - 0.5) * amp;
        d[p] += nn; d[p + 1] += nn * 1.2; d[p + 2] += nn * 0.6;
      }
      g.putImageData(id, 0, 0);
    }
    return c;
  }

  /* Seyirci dokusu: küçük gruplar, atkılar, boş koltuklar, merdivenler. Satır 0 = en ön sıra (dokunun en altı). */
  function makeCrowdTexture(len, ppm, rows, rowPx, colors, q, seed) {
    var W = Math.round(len * ppm), H = rows * rowPx;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var rnd = RNG(seed || 77);
    var seatCols = ['#2b3a55', '#3a4a66', '#23324a'];
    var neutral = ['#f4f4f4', '#2d3142', '#e9c46a', '#8ecae6', '#bc4749', '#577590', '#f4a261', '#e5e5e5', '#6c757d', '#90be6d'];
    for (var r = 0; r < rows; r++) {
      var yy = H - (r + 1) * rowPx;
      g.fillStyle = r % 2 ? '#3c4655' : '#36404e';
      g.fillRect(0, yy, W, rowPx);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, yy + rowPx - Math.max(1, rowPx * 0.12), W, Math.max(1, rowPx * 0.12));
      var step = 0.56 * ppm;
      for (var x = (r % 2) * step * 0.5; x < W; x += step) {
        var xm = x / ppm, sec = Math.floor(xm / 15);
        if (xm % 15 < 1.3) {                                        // merdiven
          g.fillStyle = '#7d848d'; g.fillRect(x, yy, step + 1, rowPx);
          g.fillStyle = '#5c636b'; g.fillRect(x, yy + rowPx * 0.5, step + 1, 1);
          continue;
        }
        g.fillStyle = seatCols[sec % 3];
        g.fillRect(x + step * 0.1, yy + rowPx * 0.45, step * 0.8, rowPx * 0.5);
        if (rnd() < 0.13) continue;                                 // boş koltuk
        var tc = colors[xm < len / 2 ? 0 : 1];
        var roll = rnd(), shirt;
        if (roll < 0.42) shirt = tc; else if (roll < 0.52) shirt = shade(tc, 0.5); else shirt = neutral[Math.floor(rnd() * neutral.length)];
        var bw = step * 0.72, bx = x + (step - bw) / 2, by = yy + rowPx * 0.32;
        g.fillStyle = shirt; g.fillRect(bx, by, bw, rowPx * 0.55);
        if (q >= 2 && rnd() < 0.2) { g.fillStyle = rnd() < 0.5 ? tc : '#ffffff'; g.fillRect(bx, by, bw, rowPx * 0.1); }  // atkı
        if (rnd() < 0.1) {                                          // kalkık kollar
          g.fillStyle = SKINS[Math.floor(rnd() * SKINS.length)];
          var aw = Math.max(1, bw * 0.18);
          g.fillRect(bx - 1, by - rowPx * 0.35, aw, rowPx * 0.38);
          g.fillRect(bx + bw - aw + 1, by - rowPx * 0.35, aw, rowPx * 0.38);
        }
        g.fillStyle = SKINS[Math.floor(rnd() * SKINS.length)];
        g.beginPath(); g.arc(bx + bw / 2, by - rowPx * 0.08, Math.max(1, rowPx * 0.19), 0, 6.283); g.fill();
        if (rnd() < 0.7) { g.fillStyle = HAIRS[Math.floor(rnd() * HAIRS.length)]; g.beginPath(); g.arc(bx + bw / 2, by - rowPx * 0.14, Math.max(1, rowPx * 0.17), Math.PI, 0); g.fill(); }
      }
    }
    return c;
  }

  /* ------------------------------------------------------------------ çizici */
  /* saha kenarı panoları (ayet ve hadisler, DK.Panolar): [satır, x başı, x sonu] — uzak sırada kulübe ve tünel önü açık */
  // [satır, x başı, x sonu, hiza]: uzak sıradaki yazılar orta çizgi tarafına yaslanır (kamera ortadayken de görünsün)
  var PANO2D = [['uzak', -7.5, 32, 1], ['uzak', 58, 97.5, -1], ['yakin', -7.5, 27.5, 0], ['yakin', 27.5, 62.5, 0], ['yakin', 62.5, 97.5, 0]], PANO2D_H = 1.5;

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.quality = 'yuksek';
    this.cameraMode = 'yakin';
    this.cam = new Cam();
    this.cs = { x: F.cx, y: F.cy, vx: 0, vy: 0 };
    this.w = 1; this.h = 1; this.dpr = 1; this.V = 1.12;
    this.confetti = []; this.crowdJump = 0; this.time = 0;
    this.teamColors = ['#d62828', '#1e5bd8'];
    this.ballM = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.trail = [];
    this.net = { side: -1, t: 9, y: F.cy, z: 1 };
    this.ref = { x: F.cx - 6, y: F.cy + 8, vx: 0, vy: 0, face: 0, phase: 0 };
    this.tex = {};
    this.wideFit = { R: 120, cy: 0 };
    this.stats = { frames: 0, ms: 0 };
  }
  var R = Renderer.prototype;

  R.q = function () { return (this.quality === 'dusuk' || this.quality === 'telefon') ? 0 : (this.quality === 'orta' ? 1 : 2); };
  R.low = function () { return this.q() === 0; };
  R.setQuality = function (q) { this.quality = q; this.tex = {}; this.resize(); };
  R.setCamera = function (c) { this.cameraMode = c; this.computeCamera(); };
  // yatık kamerada pano ekranda yaklaşık 1,5 kat basık görünür; sığma denetimi bu oranla yapılır
  R.setBoardContent = function (yari) { if (DK.Panolar) this.boardItems = DK.Panolar.dagit(PANO2D.map(function (p) { return (p[2] - p[1]) / (PANO2D_H * 1.5); }), yari); };
  R.setTeamColors = function (a, b) {
    if (this.teamColors[0] === a && this.teamColors[1] === b) return;
    this.teamColors = [a, b];
    this.tex.stand = null;
  };

  R.resize = function () {
    var cw = this.canvas.clientWidth || root.innerWidth, ch = this.canvas.clientHeight || root.innerHeight;
    var q = this.q(), dpr = root.devicePixelRatio || 1;
    var maxPix = [1.1e6, 2.4e6, 4.2e6][q];
    dpr = q === 0 ? Math.min(dpr, 1) * 0.8 : (q === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 2));
    if (cw * ch * dpr * dpr > maxPix) dpr = Math.sqrt(maxPix / (cw * ch));
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(cw * dpr));
    this.canvas.height = Math.max(1, Math.round(ch * dpr));
    this.w = this.canvas.width; this.h = this.canvas.height;
    this.computeCamera();
  };

  /* Yakın: topu izleyen yayın kamerası. Geniş: bütün sahayı gösteren sabit kamera. */
  R.computeCamera = function () {
    var w = this.w, h = this.h, cam = this.cam;
    if (this.cameraMode === 'genis') {
      var th = 0.66, f = Math.min(w * 1.05, h * 1.6);
      var pts = [[-3.5, -4, 0], [F.W + 3.5, -4, 0], [-3.5, F.H + 4, 0], [F.W + 3.5, F.H + 4, 0], [-3.5, -4, 1.2], [F.W + 3.5, -4, 1.2]];
      var top = h * 0.1, bottom = h * 0.985, fit = null;
      for (var Rr = 40; Rr < 400 && !fit; Rr += 2) {
        cam.set(F.cx, F.cy, Rr, th, f, w / 2, h / 2);
        var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        for (var i = 0; i < pts.length; i++) { var s = cam.p(pts[i][0], pts[i][1], pts[i][2]); minX = Math.min(minX, s[0]); maxX = Math.max(maxX, s[0]); minY = Math.min(minY, s[1]); maxY = Math.max(maxY, s[1]); }
        if (minX >= w * 0.015 && maxX <= w * 0.985 && maxY - minY <= bottom - top) fit = { R: Rr, cy: h / 2 + ((top + bottom) / 2 - (minY + maxY) / 2) };
      }
      this.wideFit = fit || { R: 400, cy: h / 2 };
      this.camF = f; this.camTh = th;
      cam.set(F.cx, F.cy, this.wideFit.R, th, f, w / 2, this.wideFit.cy);
      // geniş kamerada oyuncular okunaklı kalsın diye biraz büyütülür
      this.V = Math.max(1.3, Math.min(2.2, 34 / (1.8 * cam.kGround(F.cy) * 0.85)));
    } else {
      this.camTh = 0.55;
      this.camR = 44;
      this.camF = Math.max(w, h * 1.45) * this.camR / 41;
      this.V = 1.2;
    }
    this.cs.vx = this.cs.vy = 0;
    this.applyCam();
  };

  R.applyCam = function () {
    if (this.cameraMode === 'genis') this.cam.set(F.cx, F.cy, this.wideFit.R, this.camTh, this.camF, this.w / 2, this.wideFit.cy);
    else this.cam.set(this.cs.x, this.cs.y, this.camR, this.camTh, this.camF, this.w / 2, this.h * 0.52);
  };

  R.updateCamera = function (dt, m, snap) {
    if (this.cameraMode !== 'genis') {
      var b = m.ball;
      // topun gidiş yönündeki alan da görünsün
      var tx = Math.max(13, Math.min(F.W - 13, b.x + Math.max(-9, Math.min(9, b.vx * 0.55))));
      var ty = Math.max(9, Math.min(F.H - 11, b.y + Math.max(-4, Math.min(4, b.vy * 0.3)) - 1.5));
      var c = this.cs;
      if (snap || dt > 0.25) { c.x = tx; c.y = ty; c.vx = c.vy = 0; }
      else {
        // kritik sönümlü yay: sarsıntısız, aşma yapmadan takip
        var k = 7, d = 2 * Math.sqrt(k);
        var steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
        for (var i = 0; i < steps; i++) {
          c.vx += (k * (tx - c.x) - d * c.vx) * h; c.vy += (k * (ty - c.y) - d * c.vy) * h;
          c.x += c.vx * h; c.y += c.vy * h;
        }
      }
    }
    this.applyCam();
  };

  /* Ekran (CSS pikseli) ↔ saha noktası; dokunmatik hedefler kamerayla aynı dönüşümü kullanır */
  R.screenToWorld = function (cssX, cssY) { return this.cam.toGround(cssX * this.dpr, cssY * this.dpr); };
  R.worldToScreen = function (x, y, z) { var p = this.cam.p(x, y, z || 0); return { x: p[0] / this.dpr, y: p[1] / this.dpr }; };

  R.goalCelebration = function (team, ball) {
    this.crowdJump = 2.2;
    if (ball) this.net = { side: ball.x < F.cx ? 0 : 1, t: 0, y: Math.max(F.cy - F.goalHalf + 0.3, Math.min(F.cy + F.goalHalf - 0.3, ball.y)), z: Math.max(0.4, Math.min(F.goalH - 0.3, ball.z + 0.3)) };
    if (this.q() === 0) return;
    var cols = [this.teamColors[team], '#ffffff', '#ffd166'];
    for (var i = 0; i < 70; i++) {
      this.confetti.push({ x: Math.random() * this.w, y: -Math.random() * this.h * 0.3, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 150,
        r: Math.random() * 3, vr: (Math.random() - 0.5) * 10, s: (4 + Math.random() * 5) * this.dpr, c: cols[i % 3], life: 1.6 + Math.random() * 0.6 });
    }
  };

  R.ensureTextures = function () {
    var q = this.q();
    if (!this.tex.ground) { this.tpm = [5, 7, 10][q]; this.tex.ground = makeGroundTexture(this.tpm, q); }
    if (!this.tex.stand && q >= 1) { this.standPpm = q >= 2 ? 16 : 10; this.tex.stand = makeCrowdTexture(GX1 - GX0, this.standPpm, 24, q >= 2 ? 22 : 14, this.teamColors, q, 77); }
  };

  /* ================================================================== ana çizim */
  R.render = function (m, dt, view) {
    var t0 = (root.performance && performance.now) ? performance.now() : 0;
    view = view || {};
    this.time += dt;
    if (this.crowdJump > 0) this.crowdJump -= dt;
    this.ensureTextures();
    var ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    this.updateBall(m.ball, dt);
    this.updateRef(m, dt);
    if (this.net.t < 9) this.net.t += dt;

    this.drawSky(ctx);
    this.drawStands(ctx);
    this.drawGround(ctx);
    this.drawLines(ctx);
    this.drawSideline(ctx, m);
    this.drawBoardsRow(ctx, -3.3, true);
    this.drawGoal(ctx, 0, 'back'); this.drawGoal(ctx, 1, 'back');
    this.drawShadows(ctx, m);
    this.drawRings(ctx, m, view);

    var items = [], i;
    for (i = 0; i < m.players.length; i++) items.push({ d: m.players[i].y, k: 'p', o: m.players[i] });
    items.push({ d: m.ball.y + 0.02, k: 'b' });
    items.push({ d: F.cy + F.goalHalf + 0.05, k: 'g', s: 0 }, { d: F.cy + F.goalHalf + 0.05, k: 'g', s: 1 });
    items.push({ d: 0, k: 'f', x: 0, y: 0 }, { d: 0, k: 'f', x: F.W, y: 0 }, { d: F.H, k: 'f', x: 0, y: F.H }, { d: F.H, k: 'f', x: F.W, y: F.H });
    if (m.phase !== 'halfover' && m.phase !== 'fullover') items.push({ d: this.ref.y, k: 'r' });
    items.sort(function (a, c) { return a.d - c.d; });
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.k === 'p') this.drawMatchPlayer(ctx, m, it.o, view);
      else if (it.k === 'b') this.drawBallWorld(ctx, m.ball);
      else if (it.k === 'g') this.drawGoal(ctx, it.s, 'front');
      else if (it.k === 'f') this.drawFlag(ctx, it.x, it.y);
      else this.drawReferee(ctx);
    }
    this.drawBoardsRow(ctx, F.H + 3.3, false);
    this.drawNearStand(ctx);
    this.drawOverlays(ctx, m, view);
    this.drawConfetti(ctx, dt);
    if (t0) { this.stats.frames++; this.stats.ms += performance.now() - t0; }
  };

  R.drawSky = function (ctx) {
    var g = ctx.createLinearGradient(0, 0, 0, this.h * 0.5);
    g.addColorStop(0, '#7fb8e6'); g.addColorStop(1, '#cfe6f7');
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
  };

  /* ---------- tribünler ---------- */
  R.standRow = function (t) { return [-7.4 - 22.5 * t, 0.9 + 14 * t]; };   // [y, z]

  R.drawStands = function (ctx) {
    var cam = this.cam, q = this.q(), w = this.w, self = this;
    var top = cam.p(F.cx, -30, 15), base = cam.p(F.cx, -6.9, 0);
    if (base[1] < 0) return;
    // çatı ve arka duvar
    var roofB = cam.p(0, -31, 18.6), roofF = cam.p(0, -21.5, 19.6), backTop = cam.p(0, -30.2, 18.6);
    if (top[1] > 0) {
      var y0 = Math.min(roofB[1], backTop[1]);
      ctx.fillStyle = '#56606d'; ctx.fillRect(0, y0, w, top[1] - y0 + 2);
      ctx.fillStyle = '#9aa5b1'; ctx.fillRect(0, Math.min(roofB[1], roofF[1]), w, Math.abs(roofF[1] - roofB[1]) + 1);
      var fasc = cam.p(0, -21.5, 18.9);
      ctx.fillStyle = '#e9edf1'; ctx.fillRect(0, roofF[1], w, Math.max(2, fasc[1] - roofF[1]));
      if (q >= 1) {
        ctx.fillStyle = '#fffbe6';      // çatı altındaki projektör sırası
        for (var lx = -40; lx <= F.W + 40; lx += 6) {
          var lp = cam.p(lx, -21.6, 18.7);
          if (lp[0] < -20 || lp[0] > w + 20) continue;
          ctx.fillRect(lp[0] - lp[2] * 0.6, lp[1], lp[2] * 1.2, Math.max(1.5, lp[2] * 0.25));
        }
      }
    }
    // basamaklı uzun tribün: her sıra ekranda yatay bir şerittir
    var rows = 24, jumping = this.crowdJump > 0;
    for (var r = rows - 1; r >= 0; r--) {
      var a = this.standRow(r / rows), b = this.standRow((r + 1) / rows);
      var pa = cam.p(F.cx, a[0], a[1]), pb = cam.p(F.cx, b[0], b[1]);
      var ry0 = pb[1], ry1 = pa[1];
      if (ry1 < 0 || ry0 > this.h) continue;
      var k = (pa[2] + pb[2]) / 2;
      var xl = Math.max(GX0, cam.Cx - cam.cx / k - 2), xr = Math.min(GX1, cam.Cx + (w - cam.cx) / k + 2);
      var sx0 = cam.cx + (xl - cam.Cx) * k, sx1 = cam.cx + (xr - cam.Cx) * k;
      var off = jumping ? -Math.abs(Math.sin(this.time * 13 + r * 0.9)) * k * 0.15 : 0;
      if (q >= 1 && this.tex.stand) {
        var tex = this.tex.stand, rp = tex.height / rows;
        ctx.drawImage(tex, (xl - GX0) * this.standPpm, tex.height - (r + 1) * rp, (xr - xl) * this.standPpm, rp, sx0, ry0 + off, sx1 - sx0, ry1 - ry0 + 1);
      } else {
        ctx.fillStyle = r % 2 ? '#3f4a5a' : '#495567';
        ctx.fillRect(sx0, ry0, sx1 - sx0, ry1 - ry0 + 1);
      }
    }
    var w0 = cam.p(0, -6.9, 0), w1 = cam.p(0, -7.4, 0.9);   // ön duvar
    ctx.fillStyle = '#4b5361'; ctx.fillRect(0, w1[1], w, w0[1] - w1[1] + 1);
    ctx.fillStyle = '#d9dee4'; ctx.fillRect(0, w1[1], w, Math.max(1, (w0[1] - w1[1]) * 0.15));
    this.drawEndStand(ctx, 0); this.drawEndStand(ctx, 1);
    // projektör kuleleri (genellikle geniş kamerada görünür)
    [[-16, -34], [F.W + 16, -34]].forEach(function (pos) {
      var b0 = cam.p(pos[0], pos[1], 0), t0 = cam.p(pos[0], pos[1], 42);
      if (t0[0] < -100 || t0[0] > w + 100 || t0[1] > self.h) return;
      ctx.strokeStyle = '#8b939c'; ctx.lineWidth = Math.max(2, t0[2] * 0.8);
      ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(t0[0], t0[1]); ctx.stroke();
      var pw = t0[2] * 7, ph = t0[2] * 4;
      ctx.fillStyle = '#4a525c'; ctx.fillRect(t0[0] - pw / 2, t0[1] - ph, pw, ph);
      ctx.fillStyle = '#fffde8';
      for (var gx = 0; gx < 5; gx++) for (var gy = 0; gy < 3; gy++) ctx.fillRect(t0[0] - pw / 2 + pw * (0.04 + gx * 0.19), t0[1] - ph + ph * (0.08 + gy * 0.31), pw * 0.15, ph * 0.24);
    });
  };

  /* Kameraya yakın taraftaki tribün (geniş kamerada görünür; seyircilerin arkası) */
  R.drawNearStand = function (ctx) {
    var cam = this.cam, q = this.q(), w = this.w, rows = 12;
    var front = cam.p(F.cx, F.H + 6.9, 0);
    if (front[3] < 3 || front[1] > this.h) return;
    var wall = cam.p(F.cx, F.H + 6.9, 1.1);
    ctx.fillStyle = '#4b5361'; ctx.fillRect(0, wall[1], w, this.h - wall[1]);
    ctx.fillStyle = '#d9dee4'; ctx.fillRect(0, wall[1], w, Math.max(1, (front[1] - wall[1]) * 0.15));
    var tex = this.tex.stand;
    for (var r = 0; r < rows; r++) {
      var ya = F.H + 7.4 + 1.2 * r, za = 1.1 + 0.75 * r, yb = ya + 1.2, zb = za + 0.75;
      var pa = cam.p(F.cx, ya, za), pb = cam.p(F.cx, yb, zb);
      if (pb[3] < 3 || pa[1] > this.h) break;
      var y0 = Math.min(pa[1], pb[1]), y1 = Math.max(pa[1], pb[1]);
      var k = (pa[2] + pb[2]) / 2;
      var xl = Math.max(GX0, cam.Cx - cam.cx / k - 2), xr = Math.min(GX1, cam.Cx + (w - cam.cx) / k + 2);
      var sx0 = cam.cx + (xl - cam.Cx) * k, sx1 = cam.cx + (xr - cam.Cx) * k;
      if (q >= 1 && tex) { var rp = tex.height / 24; ctx.drawImage(tex, (xl - GX0) * this.standPpm, tex.height - ((r + 5) % 24 + 1) * rp, (xr - xl) * this.standPpm, rp, sx0, y0, sx1 - sx0, y1 - y0 + 1); }
      else { ctx.fillStyle = r % 2 ? '#3f4a5a' : '#495567'; ctx.fillRect(sx0, y0, sx1 - sx0, y1 - y0 + 1); }
      if (q >= 1) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx0, y0, sx1 - sx0, Math.max(1, (y1 - y0) * 0.12)); }
    }
  };

  R.drawEndStand = function (ctx, side) {
    var cam = this.cam, q = this.q(), sgn = side === 0 ? -1 : 1, x0 = side === 0 ? -8.5 : F.W + 8.5;
    var rows = q >= 2 ? 16 : 8, ySeg = q >= 2 ? 6 : 3, ya = -7.4, yb = F.H + 12;
    var front = cam.p(x0, F.cy, 0), back = cam.p(x0 + sgn * 21.5, F.cy, 13);
    if ((side === 0 && front[0] < 0 && back[0] < 0) || (side === 1 && front[0] > this.w && back[0] > this.w)) return;
    var tex = this.tex.stand;
    for (var r = rows - 1; r >= 0; r--) {
      var t0 = r / rows, t1 = (r + 1) / rows;
      var xA = x0 + sgn * 21.5 * t0, zA = 0.9 + 12 * t0, xB = x0 + sgn * 21.5 * t1, zB = 0.9 + 12 * t1;
      for (var s = 0; s < ySeg; s++) {
        var yA = ya + (yb - ya) * s / ySeg, yB = ya + (yb - ya) * (s + 1) / ySeg;
        var p00 = cam.p(xA, yA, zA), p10 = cam.p(xA, yB, zA), p01 = cam.p(xB, yA, zB), p11 = cam.p(xB, yB, zB);
        if (q >= 1 && tex) {
          var u0 = ((s * 13 + r * 7) % 120) * this.standPpm, rp = tex.height / 24, srcW = (yB - yA) * this.standPpm;
          ctx.save();
          ctx.beginPath(); ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p10[0], p10[1]); ctx.lineTo(p11[0], p11[1]); ctx.lineTo(p01[0], p01[1]); ctx.closePath(); ctx.clip();
          ctx.setTransform((p10[0] - p00[0]) / srcW, (p10[1] - p00[1]) / srcW, (p01[0] - p00[0]) / rp, (p01[1] - p00[1]) / rp, p00[0], p00[1]);
          ctx.drawImage(tex, u0, tex.height - ((r % 24) + 1) * rp, srcW, rp, 0, 0, srcW, rp);
          ctx.restore();
        } else {
          ctx.fillStyle = r % 2 ? '#3f4a5a' : '#495567';
          ctx.beginPath(); ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p10[0], p10[1]); ctx.lineTo(p11[0], p11[1]); ctx.lineTo(p01[0], p01[1]); ctx.closePath(); ctx.fill();
        }
      }
    }
    var a = cam.p(x0, ya, 0), b = cam.p(x0, yb, 0), c = cam.p(x0, yb, 0.9), d = cam.p(x0, ya, 0.9);
    ctx.fillStyle = '#4b5361';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
  };

  /* ---------- zemin: perspektife uygun şeritlerle dokulu çim ---------- */
  R.drawGround = function (ctx) {
    var cam = this.cam, tex = this.tex.ground, tpm = this.tpm, w = this.w, h = this.h;
    var syFar = cam.p(F.cx, GY0, 0)[1], syNear = cam.p(F.cx, GY1, 0)[1];
    var top = Math.max(0, Math.floor(syFar)), bot = Math.min(h, Math.ceil(syNear));
    var step = [4, 3, 2][this.q()];
    for (var sy = top; sy < bot; sy += step) {
      var y0 = cam.groundY(sy), y1 = cam.groundY(Math.min(bot, sy + step));
      if (isNaN(y0) || isNaN(y1)) continue;
      y0 = Math.max(GY0, y0); y1 = Math.min(GY1, y1);
      if (y1 <= y0) continue;
      var k = cam.kGround((y0 + y1) / 2);
      var xl = Math.max(GX0, cam.Cx - cam.cx / k - 1), xr = Math.min(GX1, cam.Cx + (w - cam.cx) / k + 1);
      if (xr <= xl) continue;
      var sx0 = cam.cx + (xl - cam.Cx) * k, sx1 = cam.cx + (xr - cam.Cx) * k;
      ctx.drawImage(tex, (xl - GX0) * tpm, (y0 - GY0) * tpm, (xr - xl) * tpm, Math.max(0.6, (y1 - y0) * tpm), sx0, sy, sx1 - sx0, step + 0.7);
    }
    if (this.q() >= 1) {    // tribün çatısının uzak kenara düşen yumuşak gölgesi
      var s0 = cam.p(F.cx, -6.5, 0)[1], s1 = cam.p(F.cx, 3, 0)[1];
      if (s1 > 0) {
        var g = ctx.createLinearGradient(0, s0, 0, s1);
        g.addColorStop(0, 'rgba(0,20,40,0.2)'); g.addColorStop(1, 'rgba(0,20,40,0)');
        ctx.fillStyle = g; ctx.fillRect(0, s0, w, s1 - s0);
      }
    }
  };

  /* ---------- saha çizgileri: perspektife uygun, derinlikle incelen şeritler ---------- */
  R.drawLines = function (ctx) {
    var cam = this.cam, lw = 0.12, q = this.q();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    function quad(a, b, c, d) {
      var A = cam.p(a[0], a[1], 0), B = cam.p(b[0], b[1], 0), C = cam.p(c[0], c[1], 0), D = cam.p(d[0], d[1], 0);
      ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
    }
    function seg(x0, y0, x1, y1) {
      var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy), nx = -dy / l * lw / 2, ny = dx / l * lw / 2;
      quad([x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]);
    }
    function rect(x0, y0, x1, y1) { seg(x0 - lw / 2, y0, x1 + lw / 2, y0); seg(x1, y0, x1, y1); seg(x1 + lw / 2, y1, x0 - lw / 2, y1); seg(x0, y1, x0, y0); }
    function arc(cx, cy, r, a0, a1) {
      var n = Math.max(12, Math.round(r * (q >= 1 ? 8 : 6) * (a1 - a0) / 6.283));
      var outer = [], inner = [], i;
      for (i = 0; i <= n; i++) {
        var a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a);
        outer.push(cam.p(cx + c * (r + lw / 2), cy + s * (r + lw / 2), 0));
        inner.push(cam.p(cx + c * (r - lw / 2), cy + s * (r - lw / 2), 0));
      }
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (i = 1; i <= n; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      for (i = n; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
    }
    function spot(x, y, r) {
      for (var i = 0; i <= 14; i++) { var a = i / 14 * 6.283, p = cam.p(x + Math.cos(a) * r, y + Math.sin(a) * r, 0); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.closePath();
    }
    rect(0, 0, F.W, F.H);
    seg(F.cx, 0, F.cx, F.H);
    arc(F.cx, F.cy, F.circle, 0, 6.2832);
    spot(F.cx, F.cy, 0.22);
    rect(0, F.cy - F.boxHalf, F.boxDepth, F.cy + F.boxHalf);
    rect(F.W - F.boxDepth, F.cy - F.boxHalf, F.W, F.cy + F.boxHalf);
    rect(0, F.cy - F.smallHalf, F.smallDepth, F.cy + F.smallHalf);
    rect(F.W - F.smallDepth, F.cy - F.smallHalf, F.W, F.cy + F.smallHalf);
    spot(F.spot, F.cy, 0.16); spot(F.W - F.spot, F.cy, 0.16);
    var lim = Math.acos((F.boxDepth - F.spot) / F.circle);
    arc(F.spot, F.cy, F.circle, -lim, lim);
    arc(F.W - F.spot, F.cy, F.circle, Math.PI - lim, Math.PI + lim);
    arc(0, 0, 1, 0, Math.PI / 2); arc(F.W, 0, 1, Math.PI / 2, Math.PI);
    arc(0, F.H, 1, -Math.PI / 2, 0); arc(F.W, F.H, 1, Math.PI, Math.PI * 1.5);
    ctx.fill('nonzero');
  };

  /* ---------- saha kenarı: yedek kulübeleri, teknik alan, tünel, teknik direktörler ---------- */
  R.drawSideline = function (ctx, m) {
    var cam = this.cam, q = this.q(), self = this;
    if (cam.p(F.cx, -4, 2.2)[1] > this.h) return;
    var benches = [[33, 41, 0], [49, 57, 1]];
    function poly(pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, cam.kGround(-2) * 0.08);
    if (q >= 1) ctx.setLineDash([6, 6]);
    benches.forEach(function (b) {      // teknik alan
      var a = cam.p(b[0] - 1, -1, 0), c = cam.p(b[1] + 1, -1, 0), d = cam.p(b[1] + 1, -3.9, 0), e = cam.p(b[0] - 1, -3.9, 0);
      ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    });
    ctx.setLineDash([]);
    // oyuncu tüneli
    var tw = 2.3, ty0 = -6.9, ty1 = -4.3, th = 2.6;
    function archPts(y) { var pts = []; for (var i = 0; i <= 10; i++) { var a = Math.PI * i / 10; pts.push(cam.p(F.cx + Math.cos(a) * tw, y, Math.sin(a) * th)); } return pts; }
    var back = archPts(ty0), front = archPts(ty1);
    ctx.fillStyle = '#cfd6de';
    ctx.beginPath(); back.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    for (var i = front.length - 1; i >= 0; i--) ctx.lineTo(front[i][0], front[i][1]);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20252d'; poly(front); ctx.fill();
    ctx.strokeStyle = '#f1f3f5'; ctx.lineWidth = Math.max(1, front[5][2] * 0.12); poly(front); ctx.stroke();
    // kulübeler
    benches.forEach(function (bn) {
      var x0 = bn[0], x1 = bn[1], team = bn[2], yb = -5.7, yf = -4.0, H = 2.1;
      var col = self.teamColors[team];
      ctx.fillStyle = '#39414d'; poly([cam.p(x0, yb, 0), cam.p(x1, yb, 0), cam.p(x1, yb, H), cam.p(x0, yb, H)]); ctx.fill();
      var seatY = -5.2, n = 6;
      for (var s = 0; s < n; s++) {
        var sxw = x0 + 0.6 + s * (x1 - x0 - 1.2) / (n - 1);
        var sp = cam.p(sxw, seatY, 0.45), sp2 = cam.p(sxw, seatY, 1.05);
        ctx.fillStyle = shade(col, -0.35); ctx.fillRect(sp[0] - sp[2] * 0.28, sp2[1], sp[2] * 0.56, sp[1] - sp2[1]);
        if (q >= 1 && s % 3 !== 2) {    // yedek oyuncular (yelekli)
          var bp = cam.p(sxw, seatY + 0.15, 0.95), hp = cam.p(sxw, seatY + 0.15, 1.42);
          ctx.fillStyle = col; ctx.fillRect(bp[0] - bp[2] * 0.2, hp[1] + bp[2] * 0.12, bp[2] * 0.4, bp[1] - hp[1] - bp[2] * 0.12);
          ctx.fillStyle = SKINS[(s + team * 2) % SKINS.length]; ctx.beginPath(); ctx.arc(hp[0], hp[1], Math.max(1.5, hp[2] * 0.12), 0, 6.283); ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(205,228,250,0.45)';      // pleksi çatı
      var roof = [cam.p(x0, yb, H), cam.p(x1, yb, H), cam.p(x1, yf, H - 0.2), cam.p(x0, yf, H - 0.2)];
      poly(roof); ctx.fill();
      ctx.strokeStyle = 'rgba(240,245,250,0.9)'; ctx.lineWidth = Math.max(1, roof[2][2] * 0.06); ctx.stroke();
      [x0, x1].forEach(function (xs) {
        ctx.fillStyle = 'rgba(205,228,250,0.28)';
        poly([cam.p(xs, yb, 0), cam.p(xs, yf, 0), cam.p(xs, yf, H - 0.2), cam.p(xs, yb, H)]); ctx.fill(); ctx.stroke();
      });
      if (q >= 1) {    // teknik direktör
        var cx = (x0 + x1) / 2 + (team ? -1.5 : 1.5), cy = -2.3;
        drawFootballer(ctx, self.basis(cx, cy), {
          face: Math.atan2(m.ball.y - cy, m.ball.x - cx), state: 'idle', t: self.time, seed: team * 3,
          kit: { shirt: '#2b2f36', shorts: '#2b2f36', socks: '#1f2328', trim: col, skin: SKINS[team ? 3 : 1], hair: HAIRS[team ? 2 : 4], boot: '#111' },
          detail: q, V: self.V
        });
      }
    });
  };

  /* ---------- reklam panoları ---------- */
  R.drawBoardsRow = function (ctx, y, far) {
    var cam = this.cam, H = PANO2D_H;
    var pb = cam.p(F.cx, y, 0), pt = cam.p(F.cx, y, H);
    if (pt[1] > this.h || pb[1] < 0) return;
    if (!this.boardItems) this.setBoardContent(0);
    var items = this.boardItems || [];
    for (var i = 0; i < PANO2D.length; i++) {
      var p = PANO2D[i];
      if ((p[0] === 'uzak') !== far || !items[i]) continue;
      var a = cam.p(p[1], y, H), b = cam.p(p[2], y, 0);
      if (b[0] < 0 || a[0] > this.w) continue;
      DK.Panolar.ciz(ctx, items[i], a[0], a[1], b[0] - a[0], b[1] - a[1], p[3]);
    }
    if (far) {
      var s1 = cam.p(F.cx, y + 0.5, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, pb[1], this.w, Math.max(1, s1[1] - pb[1]));
    }
  };

  /* ---------- kaleler: kalın direkler, yan/arka/üst ağ ve golde esneme ---------- */
  R.goalGeom = function (side) {
    var s = side === 0 ? -1 : 1, gx = side === 0 ? 0 : F.W;
    return { s: s, gx: gx, y1: F.cy - F.goalHalf, y2: F.cy + F.goalHalf, H: F.goalH, topX: gx + s * 0.9, topZ: F.goalH - 0.1, backX: gx + s * F.goalDepth };
  };
  /* Ağ yüzeyi: u 0 → üst direkten başlar, 0.4'te üst arka köşe, 1'de arka zemin. */
  R.netPoint = function (G, side, u, y) {
    var x, z;
    if (u <= 0.4) { var a = u / 0.4; x = G.gx + G.s * 0.9 * a; z = G.H + (G.topZ - G.H) * a; }
    else { var b = (u - 0.4) / 0.6; x = G.topX + (G.backX - G.topX) * b; z = G.topZ * (1 - b); }
    var n = this.net;
    if (n.side === side && n.t < 0.9 && n.t >= 0) {
      var dy = y - n.y, dz = z - n.z, w = Math.exp(-(dy * dy + dz * dz) / 0.9);
      var amp = 0.95 * Math.sin(Math.min(1, n.t / 0.9) * Math.PI);
      x += G.s * amp * w * (u > 0.35 ? 1 : 0.4);
    }
    return [x, z];
  };
  R.drawGoal = function (ctx, side, part) {
    var cam = this.cam, G = this.goalGeom(side), q = this.q(), self = this;
    var gp = cam.p(G.gx, F.cy, 1);
    if (gp[0] < -gp[2] * 6 || gp[0] > this.w + gp[2] * 6) return;
    var mesh = q === 2 ? 0.25 : (q === 1 ? 0.4 : 0);
    function P(x, y, z) { return cam.p(x, y, z); }
    function poly(pts, fill) {
      ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    }
    function sideNet(y) {
      poly([P(G.gx, y, 0), P(G.gx, y, G.H), P(G.topX, y, G.topZ), P(G.backX, y, 0)], 'rgba(240,244,248,0.16)');
      if (!mesh) return;
      ctx.beginPath();
      for (var xx = 0; xx <= F.goalDepth + 0.01; xx += mesh) {
        var wx = G.gx + G.s * xx, top = xx <= 0.9 ? G.H + (G.topZ - G.H) * xx / 0.9 : G.topZ * (1 - (xx - 0.9) / (F.goalDepth - 0.9));
        var a = P(wx, y, 0), b = P(wx, y, Math.max(0, top)); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      for (var zz = mesh; zz < G.H; zz += mesh) {
        var xEnd = zz <= G.topZ ? 0.9 + (F.goalDepth - 0.9) * (1 - zz / G.topZ) : 0.9 * (G.H - zz) / (G.H - G.topZ);
        var c = P(G.gx, y, zz), d = P(G.gx + G.s * xEnd, y, zz); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
      }
      ctx.stroke();
    }
    function backNet() {
      var nu = 10, outline = [], i, j, y;
      for (i = 0; i <= nu; i++) { var np = self.netPoint(G, side, i / nu, G.y1); outline.push(P(np[0], G.y1, np[1])); }
      for (i = nu; i >= 0; i--) { var np2 = self.netPoint(G, side, i / nu, G.y2); outline.push(P(np2[0], G.y2, np2[1])); }
      poly(outline, 'rgba(240,244,248,0.13)');
      if (!mesh) return;
      ctx.beginPath();
      var ny = Math.round((G.y2 - G.y1) / mesh);
      for (j = 0; j <= ny; j++) {
        y = G.y1 + (G.y2 - G.y1) * j / ny;
        for (i = 0; i <= 12; i++) { var n1 = self.netPoint(G, side, i / 12, y), p1 = P(n1[0], y, n1[1]); if (i) ctx.lineTo(p1[0], p1[1]); else ctx.moveTo(p1[0], p1[1]); }
      }
      var nuL = Math.round(3.4 / mesh);
      for (i = 1; i < nuL; i++) {
        var u = i / nuL;
        for (j = 0; j <= 10; j++) { y = G.y1 + (G.y2 - G.y1) * j / 10; var n2 = self.netPoint(G, side, u, y), p2 = P(n2[0], y, n2[1]); if (j) ctx.lineTo(p2[0], p2[1]); else ctx.moveTo(p2[0], p2[1]); }
      }
      ctx.stroke();
    }
    function bar(a, b, wM) {
      var mid = (a[2] + b[2]) / 2, wpx = Math.max(2, wM * mid);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(40,46,54,0.55)'; ctx.lineWidth = wpx + 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = '#e3e6ea'; ctx.lineWidth = wpx;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      if (q >= 1) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, wpx * 0.4);
        ctx.beginPath(); ctx.moveTo(a[0] - wpx * 0.2, a[1] - wpx * 0.1); ctx.lineTo(b[0] - wpx * 0.2, b[1] - wpx * 0.1); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
    if (part === 'back') {
      var g0 = P(G.gx, G.y1, 0), g1 = P(G.backX, G.y1, 0), g2 = P(G.backX, G.y2, 0), g3 = P(G.gx, G.y2, 0);
      poly([g0, g1, g2, g3], 'rgba(0,0,0,0.12)');
      sideNet(G.y1);
      backNet();
      ctx.strokeStyle = '#aab2bb'; ctx.lineWidth = Math.max(1, g1[2] * 0.05);
      ctx.beginPath(); ctx.moveTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.stroke();
      var tb1 = P(G.topX, G.y1, G.topZ), tb2 = P(G.topX, G.y2, G.topZ);
      ctx.beginPath(); ctx.moveTo(tb1[0], tb1[1]); ctx.lineTo(tb2[0], tb2[1]); ctx.stroke();
      bar(P(G.gx, G.y1, 0), P(G.gx, G.y1, G.H), 0.12);
    } else {
      sideNet(G.y2);
      bar(P(G.gx, G.y2, 0), P(G.gx, G.y2, G.H), 0.12);
      bar(P(G.gx, G.y1, G.H), P(G.gx, G.y2, G.H), 0.12);
    }
  };

  R.drawFlag = function (ctx, x, y) {
    var cam = this.cam, b = cam.p(x, y, 0), t = cam.p(x, y, 1.5);
    if (b[0] < -40 || b[0] > this.w + 40 || b[1] > this.h + 40) return;
    ctx.strokeStyle = '#f1f3f5'; ctx.lineWidth = Math.max(1.5, b[2] * 0.05);
    ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
    var wv = Math.sin(this.time * 4 + x) * 0.1;
    var f1 = cam.p(x + 0.5, y, 1.45 + wv * 0.3), f2 = cam.p(x, y, 1.2);
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(f1[0], f1[1]); ctx.lineTo(f2[0], f2[1]); ctx.closePath(); ctx.fill();
  };

  /* ---------- gölgeler (güneş sol arkadan) ---------- */
  R.shadowBlob = function (ctx, x, y, hgt, rad, alpha) {
    var cam = this.cam;
    var a = cam.p(x, y, 0), b = cam.p(x + SUN[0] * hgt, y + SUN[1] * hgt, 0);
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy) / 2 + rad * a[2] * 0.5;
    ctx.fillStyle = 'rgba(10,30,10,' + alpha + ')';
    ctx.beginPath(); ctx.ellipse(mx, my, Math.max(1, len), Math.max(1, rad * a[2] * cam.s * 1.2), Math.atan2(dy, dx), 0, 6.283); ctx.fill();
  };
  R.drawShadows = function (ctx, m) {
    var q = this.q(), V = this.V;
    for (var i = 0; i < m.players.length; i++) {
      var p = m.players[i];
      var hgt = p.dive > 0 || p.down > 0 ? 0.6 : 1.75;
      this.shadowBlob(ctx, p.x, p.y, hgt * V, 0.32 * V, q >= 1 ? 0.26 : 0.22);
    }
    if (m.phase !== 'halfover' && m.phase !== 'fullover') this.shadowBlob(ctx, this.ref.x, this.ref.y, 1.75 * V, 0.32 * V, 0.22);
    // top gölgesi: top yükseldikçe güneş yönünde ayrılır, küçülür ve soluklaşır
    var b = m.ball, z = Math.max(0, b.z);
    var a = this.cam.p(b.x + SUN[0] * z, b.y + SUN[1] * z, 0);
    var r = 0.17 * V * a[2] * (1 - Math.min(0.45, z * 0.08));
    ctx.fillStyle = 'rgba(10,30,10,' + (0.42 / (1 + z * 0.45)).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(a[0], a[1], Math.max(1.5, r * 1.15), Math.max(1, r * this.cam.s * 1.15), 0, 0, 6.283); ctx.fill();
  };

  /* ---------- kontrol halkası (ince) ---------- */
  R.drawRings = function (ctx, m, view) {
    if (m.phase === 'goal' || m.phase === 'halfover' || m.phase === 'fullover') return;
    var cam = this.cam;
    for (var ti = 0; ti < 2; ti++) {
      var t = m.teams[ti];
      if (!t.human) continue;
      var p = t.players[t.controlled], col = view.ringColors ? view.ringColors[ti] : '#ffe14d';
      var pts = [], r = 0.6 * this.V;
      for (var i = 0; i <= 28; i++) { var a = i / 28 * 6.283; pts.push(cam.p(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0)); }
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, pts[0][2] * 0.055);
      if (t.auto) ctx.setLineDash([4, 4]);
      ctx.beginPath(); pts.forEach(function (pp, k) { if (k) ctx.lineTo(pp[0], pp[1]); else ctx.moveTo(pp[0], pp[1]); }); ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  /* ---------- oyuncu durumu → animasyon ---------- */
  R.playerState = function (m, p) {
    var b = m.ball;
    var o = { state: 'idle', kp: 0, kind: '', pr: 0, side: 1 };
    if (m.phase === 'goal') {
      if (p.celebrate) o.state = (p === m.scorer && Math.hypot(p.vx, p.vy) > 1.5) ? 'plane' : 'celebrate';
      else if (p.sad) o.state = 'sad';
      return o;
    }
    if (p.role === 'GK') {
      // uzanma yönü: dünyadaki y yönünün kalecinin sol/sağına göre işareti
      var side = (p.diveDir || 1) * Math.cos(p.face) >= 0 ? 1 : -1;
      if (p.dive > 0) { o.state = 'dive'; o.pr = 1 - p.dive / 0.7; o.side = side; return o; }
      if (p.down > 0) { o.state = 'down'; o.pr = Math.min(1, p.down / 0.3); o.side = side; return o; }
      if (b.owner === p) { o.state = p.pose === 'throw' ? 'throw' : 'gkHold'; return o; }
      if (p.kick > 0 && p.kickKind) { o.state = 'kick'; o.kind = p.kickKind; o.kp = 0.45 + 0.55 * (1 - p.kick / 0.28); return o; }
      if (Math.hypot(b.x - p.x, b.y - p.y) < 26 && m.phase === 'play') o.state = 'gkReady';
      return o;
    }
    if (p.pose === 'throw') { o.state = 'throw'; return o; }
    if (p.lunge > 0) { o.state = 'tackle'; return o; }
    if (p.charging) { o.state = 'kick'; o.kind = 'shot'; o.kp = 0.05 + 0.3 * Math.min(1, p.charge); return o; }
    if (p.kick > 0 && p.kickKind) {
      var dur = p.kickKind === 'shot' ? 0.34 : (p.kickKind === 'touch' ? 0.16 : 0.28);
      var pk = Math.max(0, Math.min(1, 1 - p.kick / dur));
      o.state = 'kick'; o.kind = p.kickKind;
      o.kp = p.kickKind === 'touch' ? pk : 0.45 + 0.55 * pk;
      return o;
    }
    return o;
  };

  R.basis = function (x, y) {
    var cam = this.cam, a = cam.p(x, y, 0), up = cam.p(x, y, 1);
    return { sx: a[0], sy: a[1], kx: a[2], ky: cam.kGround(y) * cam.s, kz: a[1] - up[1] };
  };

  R.drawMatchPlayer = function (ctx, m, p, view) {
    var bs = this.basis(p.x, p.y);
    if (bs.sx < -bs.kx * 3 || bs.sx > this.w + bs.kx * 3 || bs.sy < -bs.kz * 0.5 || bs.sy > this.h + bs.kz * 3) return;
    var kit = (view.kits && view.kits[p.team]) || { shirt: '#c00', shorts: '#fff', socks: '#c00', trim: '#900' };
    var gkKit = view.gkKits && view.gkKits[p.team];
    var k = p.role === 'GK' && gkKit ? gkKit : kit;
    var st = this.playerState(m, p);
    var sp = Math.hypot(p.vx, p.vy);
    drawFootballer(ctx, bs, {
      face: p.face, state: st.state, kp: st.kp, kind: st.kind, pr: st.pr, side: st.side,
      phase: p.runPhase * 1.65, speed: sp, sprint: p.sprint && sp > 7.5,
      kit: { shirt: k.shirt, shorts: k.shorts, socks: k.socks, trim: k.trim, numColor: k.numColor, glove: '#f8f9fa',
        boot: (p.idx % 2) ? '#141414' : '#f2f2f2', bootAccent: (p.idx % 2) ? '#ff7b00' : '#1c64f2',
        skin: SKINS[(p.team * 3 + p.idx * 2) % SKINS.length], hair: HAIRS[(p.team + p.idx * 3) % HAIRS.length] },
      num: p.num, gk: p.role === 'GK', t: this.time, seed: p.idx + p.team * 5, detail: this.q(), V: this.V
    });
  };

  /* ---------- hakem (yalnızca görsel; topa dokunmaz) ---------- */
  R.updateRef = function (m, dt) {
    var r = this.ref, b = m.ball;
    if (m.phase === 'kickoff' && m.phaseT < 0.05) { r.x = F.cx - 5; r.y = F.cy + 9; r.vx = r.vy = 0; }
    var tx = Math.max(4, Math.min(F.W - 4, b.x - 4.2 * (b.x > F.cx ? 1 : -1))), ty = Math.max(4, Math.min(F.H - 4, b.y + 7));
    var dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
    var sp = Math.min(6.5, d * 1.2);
    var vx = d > 0.3 ? dx / d * sp : 0, vy = d > 0.3 ? dy / d * sp : 0;
    var k = Math.min(1, dt * 4);
    r.vx += (vx - r.vx) * k; r.vy += (vy - r.vy) * k;
    r.x += r.vx * dt; r.y += r.vy * dt;
    var s = Math.hypot(r.vx, r.vy);
    var want = s > 0.6 ? Math.atan2(r.vy, r.vx) : Math.atan2(b.y - r.y, b.x - r.x);
    var da = want - r.face; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
    r.face += Math.max(-8 * dt, Math.min(8 * dt, da));
    r.phase += s * dt * 1.9 * 1.65;
  };
  R.drawReferee = function (ctx) {
    var r = this.ref, bs = this.basis(r.x, r.y);
    if (bs.sx < -50 || bs.sx > this.w + 50 || bs.sy > this.h + 80) return;
    var dark = this.teamColors.some(function (c) { return lum(c) < 0.2; });
    drawFootballer(ctx, bs, {
      face: r.face, state: 'run', phase: r.phase, speed: Math.hypot(r.vx, r.vy),
      kit: { shirt: dark ? '#f2e600' : '#1c1f24', shorts: '#15171b', socks: '#15171b', trim: dark ? '#15171b' : '#f2e600', numColor: '#fff', skin: SKINS[1], hair: HAIRS[2], boot: '#111' },
      t: this.time, seed: 9, detail: this.q(), V: this.V
    });
  };

  /* ---------- top ---------- */
  R.updateBall = function (b, dt) {
    var s = Math.hypot(b.vx, b.vy);
    if (s > 0.05 && dt > 0) this.ballM = rotMul(this.ballM, -b.vy / s, b.vx / s, 0, s * dt / 0.11);
    if (b.shot && s > 20) { this.trail.push([b.x, b.y, b.z]); if (this.trail.length > 6) this.trail.shift(); }
    else if (this.trail.length) this.trail.shift();
  };
  R.drawBallWorld = function (ctx, b) {
    var cam = this.cam, rM = 0.17 * this.V;
    for (var i = 0; i < this.trail.length; i++) {     // güçlü şutta kısa, ölçülü iz
      var tp = cam.p(this.trail[i][0], this.trail[i][1], this.trail[i][2] + rM);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.035 * i).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(tp[0], tp[1], Math.max(2, rM * tp[2] * (0.6 + 0.07 * i)), 0, 6.283); ctx.fill();
    }
    var p = cam.p(b.x, b.y, Math.max(0, b.z) + rM);
    drawSphereBall(ctx, p[0], p[1], Math.max(2.5, rM * p[2]), this.ballM, { d: [0, cam.c, cam.s], u: [0, -cam.s, cam.c] }, this.q());
  };

  /* ---------- isim, şut gücü, dayanıklılık, nişan oku ---------- */
  R.drawOverlays = function (ctx, m, view) {
    var cam = this.cam, dpr = this.dpr;
    if (m.phase !== 'goal' && m.phase !== 'halfover' && m.phase !== 'fullover') {
      for (var ti = 0; ti < 2; ti++) {
        var t = m.teams[ti];
        if (!t.human) continue;
        var p = t.players[t.controlled];
        var hp = cam.p(p.x, p.y, 2.2 * this.V);
        var col = view.ringColors ? view.ringColors[ti] : '#ffe14d';
        var sz = Math.max(4 * dpr, hp[2] * 0.15);
        ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(hp[0] - sz, hp[1] - sz * 1.2); ctx.lineTo(hp[0] + sz, hp[1] - sz * 1.2); ctx.lineTo(hp[0], hp[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
        var nm = view.names && view.names[ti] ? view.names[ti][p.idx] + ' ' + p.num : String(p.num);
        if (view.labels && view.labels[ti]) nm = view.labels[ti] + ' · ' + nm;
        if (t.auto) nm += ' · otomatik';
        var fs = Math.round(Math.max(11 * dpr, Math.min(15 * dpr, hp[2] * 0.34)));
        ctx.font = '700 ' + fs + 'px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        var tw = ctx.measureText(nm).width, by = hp[1] - sz * 1.45;
        ctx.fillStyle = 'rgba(12,18,30,0.7)';
        roundRect(ctx, hp[0] - tw / 2 - fs * 0.4, by - fs * 1.2, tw + fs * 0.8, fs * 1.3, fs * 0.35); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillText(nm, hp[0], by - fs * 0.05);
        if (p.charging) {      // sade şut gücü çubuğu
          var bw = Math.max(46 * dpr, tw), bx = hp[0] - bw / 2, bh = Math.max(4, fs * 0.36), byy = by + 2;
          ctx.fillStyle = 'rgba(12,18,30,0.75)'; ctx.fillRect(bx - 1, byy - 1, bw + 2, bh + 2);
          var g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
          g.addColorStop(0, '#57cc99'); g.addColorStop(0.65, '#ffd166'); g.addColorStop(1, '#ef476f');
          ctx.fillStyle = g; ctx.fillRect(bx, byy, bw * p.charge, bh);
        }
        if (p.stamina < 0.98 && !p.charging) {
          var sw = 0.9 * this.V, s0 = cam.p(p.x - sw / 2, p.y + 0.75 * this.V, 0), s1 = cam.p(p.x + sw / 2, p.y + 0.75 * this.V, 0);
          var shh = Math.max(2, s0[2] * 0.07);
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(s0[0], s0[1], s1[0] - s0[0], shh);
          ctx.fillStyle = p.tired ? '#e63946' : '#80ed99'; ctx.fillRect(s0[0], s0[1], (s1[0] - s0[0]) * p.stamina, shh);
        }
      }
    }
    if (m.phase === 'setpiece' && m.restart && m.restart.ready && m.restart.aim && m.teams[m.restart.team].human) {
      var a = m.restart.aim, b = m.ball;
      var A = cam.p(b.x, b.y, 0.05), B = cam.p(b.x + a.x * 5, b.y + a.y * 5, 0.05);
      var C = cam.p(b.x + a.x * 4.2 - a.y * 0.5, b.y + a.y * 4.2 + a.x * 0.5, 0.05), D = cam.p(b.x + a.x * 4.2 + a.y * 0.5, b.y + a.y * 4.2 - a.x * 0.5, 0.05);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(2, A[2] * 0.1);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath(); ctx.fill();
    }
  };

  R.drawConfetti = function (ctx, dt) {
    if (!this.confetti.length) return;
    var alive = [];
    for (var i = 0; i < this.confetti.length; i++) {
      var c = this.confetti[i];
      c.life -= dt; if (c.life <= 0 || c.y > this.h + 20) continue;
      c.x += c.vx * dt * this.dpr; c.y += c.vy * dt * this.dpr; c.r += c.vr * dt;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.globalAlpha = Math.min(1, c.life * 2);
      ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
      alive.push(c);
    }
    this.confetti = alive;
  };

  DK.Renderer = Renderer;
})(window);
