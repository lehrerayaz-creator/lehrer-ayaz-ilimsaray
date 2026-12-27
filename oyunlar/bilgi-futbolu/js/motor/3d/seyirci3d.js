/*
 * DKAB360 Bilgi Futbolu — 3D seyirciler (15.11.2026)
 *
 * Kurgusal insanlar kodla üretilir (dışarıdan model/fotoğraf yok): baş ve yüz, saç ya da tesettür (başörtüsü),
 * gövde, kollar, dirsekler, eller, oturan bacaklar ve ayakkabılar. Yüzler kodla çizilmiş 32 kurgusal yüzden oluşan bir
 * dokudan seçilir (kaş, göz, burun gölgesi, ağız, sakal/bıyık, yaş çizgileri). Gerçek kişilere ait görüntü kullanılmaz.
 *
 * Verimlilik: her ayrıntı seviyesi tek bir geometri; kişiler InstancedMesh örnekleridir. Hareket (oturma–kalkma, gövde,
 * baş, kollar) vertex shader'da parça kimliğine göre hesaplanır; kişi başına iskelet ya da mikser yoktur. Her kişinin
 * rengi, saç biçimi, yüzü, beden ölçüsü ve davranış tohumları örnek özniteliğidir.
 * Tribünler bloklara bölünür; her blok kameraya uzaklığına göre üç ayrıntı seviyesinden birini kullanır. Seviye
 * değişiminde iki seviye kısa süre ekran kapısı (dither) ile karışır, belirgin sıçrama olmaz. Kamera dışındaki bloklar
 * çizilmez (sınır küresi). Düşük kalitede kişi sayısı, en yüksek ayrıntı seviyesi ve hareket ayrıntısı azalır.
 *
 * Davranışlar (herkes aynı anda aynı şeyi yapmaz; seçim, başlangıç ve hız kişiye göre değişir):
 *   oturarak maçı izleme (baş topu izler), küçük baş/gövde hareketleri, ara sıra kısa alkış, ara sıra ayağa kalkıp
 *   oturma; golde taraftarların kalkıp kollarını kaldırması ve alkışlaması, rakip taraftarın kısa üzüntüsü; kaçan
 *   pozisyonda (direk, kurtarış, az farkla dışarı) kısa “eller başa” tepkisi. Olay zamanı olay anında bir kez kaydedilir;
 *   tepki her karede yeniden tetiklenmez. Seyirci saati yalnızca oyun akarken ilerler (duraklatma ve soru ekranında durur).
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var T = root.THREE;
  if (!T) return;

  function rand(seed) { var s = seed || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ---------------- ölçüler (yetişkin, oturur; yerel: +Z sahaya doğru, y yukarı, köken ayakların bastığı basamak) ---------------- */
  var KNEE = [0, 0.50, 0.30], HIP = [0, 0.50, -0.14];
  var SH = 0.215, SHY = 0.48, UA = 0.28, FA = 0.25;     // omuz yanal uzaklığı ve kalçaya göre yüksekliği; üst kol, ön kol
  var NECKY = 0.53, HEADY = 0.67, HEADR = 0.105;      // kalçaya göre boyun tabanı ve baş merkezi

  /* ---------------- geometri üretici ---------------- */
  function Builder() { this.p = []; this.n = []; this.uv = []; this.part = []; this.mat = []; this.vr = []; this.idx = []; }
  Builder.prototype.v = function (x, y, z, nx, ny, nz, u, w, part, mat, vr) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, w); this.part.push(part); this.mat.push(mat); this.vr.push(vr);
    return this.p.length / 3 - 1;
  };
  // a→b arası kesik koni (yarıçap ra→rb), seg kenar; sx: yanal basıklık (x ölçeği)
  Builder.prototype.tube = function (a, b, ra, rb, seg, part, mat, vr, caps, sx, partB) {
    var A = new T.Vector3().fromArray(a), Bv = new T.Vector3().fromArray(b), ax = Bv.clone().sub(A).normalize();
    var t1 = Math.abs(ax.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0); t1 = t1.cross(ax).normalize(); var t2 = new T.Vector3().crossVectors(ax, t1);
    sx = sx || 1; var base = this.p.length / 3, i, k;
    for (k = 0; k < 2; k++) for (i = 0; i <= seg; i++) {
      var an = i / seg * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), r = k ? rb : ra, P0 = k ? Bv : A;
      var d = t1.clone().multiplyScalar(c).add(t2.clone().multiplyScalar(s)); d.x *= sx;
      var pp = P0.clone().addScaledVector(d, r), nn = d.clone(); nn.x /= sx; nn.normalize();
      this.v(pp.x, pp.y, pp.z, nn.x, nn.y, nn.z, 0, 0, k && partB != null ? partB : part, mat, vr);
    }
    for (i = 0; i < seg; i++) { var a0 = base + i, a1 = base + i + 1, b0 = base + seg + 1 + i, b1 = b0 + 1; this.idx.push(a0, b0, a1, a1, b0, b1); }
    if (caps) for (k = 0; k < 2; k++) {
      var cIdx = this.v(k ? Bv.x : A.x, k ? Bv.y : A.y, k ? Bv.z : A.z, ax.x * (k ? 1 : -1), ax.y * (k ? 1 : -1), ax.z * (k ? 1 : -1), 0, 0, k && partB != null ? partB : part, mat, vr);
      for (i = 0; i < seg; i++) { var r0 = base + k * (seg + 1) + i; if (k) this.idx.push(cIdx, r0, r0 + 1); else this.idx.push(cIdx, r0 + 1, r0); }
    }
  };
  // küre/elipsoit; keep(d): üçgen merkezinin yönüne göre tutulacak mı; uvf(d): doku koordinatı
  Builder.prototype.sphere = function (c, r, ws, hs, part, mat, vr, keep, uvf) {
    var base = this.p.length / 3, i, j;
    for (j = 0; j <= hs; j++) for (i = 0; i <= ws; i++) {
      var th = j / hs * Math.PI, ph = i / ws * Math.PI * 2;
      var d = new T.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
      var uv = uvf ? uvf(d) : [0, 0];
      this.v(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2], d.x / r[0] * r[1], d.y, d.z / r[2] * r[1], uv[0], uv[1], part, mat, vr);
    }
    for (j = 0; j < hs; j++) for (i = 0; i < ws; i++) {
      var a = base + j * (ws + 1) + i, b = a + ws + 1;
      if (keep) {
        var th2 = (j + 0.5) / hs * Math.PI, ph2 = (i + 0.5) / ws * Math.PI * 2;
        if (!keep(new T.Vector3(Math.sin(th2) * Math.sin(ph2), Math.cos(th2), Math.sin(th2) * Math.cos(ph2)))) continue;
      }
      this.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  Builder.prototype.box = function (c, h, part, mat, vr) {   // h: yarı ölçüler
    var F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (var f = 0; f < 6; f++) {
      var n = F[f], u = n[1] ? [1, 0, 0] : [0, 1, 0], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], base = this.p.length / 3;
      for (var k = 0; k < 4; k++) { var su = k & 1 ? 1 : -1, sw = k & 2 ? 1 : -1; this.v(c[0] + (n[0] + u[0] * su + w[0] * sw) * h[0], c[1] + (n[1] + u[1] * su + w[1] * sw) * h[1], c[2] + (n[2] + u[2] * su + w[2] * sw) * h[2], n[0], n[1], n[2], 0, 0, part, mat, vr); }
      this.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  };
  Builder.prototype.geometry = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aPart', new T.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aMat', new T.Float32BufferAttribute(this.mat, 1));
    g.setAttribute('aVar', new T.Float32BufferAttribute(this.vr, 1));
    g.setIndex(this.idx);
    return g;
  };

  /* Parça: 0 baldır/ayak, 1 uyluk, 2 gövde/kalça/boyun, 3 baş (saç, başörtüsü), 4 sol üst kol, 5 sol ön kol+el, 6 sağ üst kol, 7 sağ ön kol+el
     Malzeme: 0 ten, 1 üst giysi, 2 alt giysi, 3 saç/başörtüsü rengi, 4 ayakkabı, 6 yüz (doku), 7 kol yeni (uzun kollu ise üst giysi, değilse ten)
     Değişke (aVar): 0 herkes, 1 kısa saç, 2 hacimli saç, 4 başörtüsü, 5 başörtüsüz herkes (kulak)                                                       */
  /* en uzak seviye: prizma uzuvlar, basit baş (yüz dokusu yok; saç/başörtüsü shader'da boyanır), ~80 üçgen */
  function farGeometry() {
    var b = new Builder(), hy = HIP[1], hz = HIP[2], ky = KNEE[1], kz = KNEE[2];
    for (var s = -1; s <= 1; s += 2) {
      var x = s * 0.1, sx = s * SH, sy = hy + SHY;
      b.tube([x, 0.03, kz], [x, ky, kz], 0.06, 0.065, 3, 0, 2, 0, false);
      b.tube([x, ky, kz], [x, hy, hz], 0.075, 0.09, 3, 1, 2, 0, false);
      b.tube([sx, sy, hz], [sx, sy - UA, hz], 0.055, 0.045, 3, s > 0 ? 4 : 6, 1, 0, false);
      b.tube([sx, sy - UA, hz], [sx, sy - UA - FA - 0.06, hz], 0.045, 0.035, 3, s > 0 ? 5 : 7, 7, 0, false);
    }
    b.tube([0, hy - 0.06, hz], [0, hy + SHY + 0.03, hz], 0.12, 0.125, 4, 2, 1, 0, true, 1.45);
    b.sphere([0, hy + HEADY, hz + 0.01], [HEADR * 0.9, HEADR * 1.15, HEADR], 4, 3, 3, 6, 0, null, function () { return [0, 0]; });
    return b.geometry();
  }
  function personGeometry(lod) {
    if (lod === 2) return farGeometry();
    var b = new Builder(), seg = [8, 4, 3][lod], hw = [12, 7, 6][lod], hh = [8, 5, 4][lod];
    var hy = HIP[1], hz = HIP[2], ky = KNEE[1], kz = KNEE[2];
    for (var s = -1; s <= 1; s += 2) {
      var x = s * 0.1;
      // baldır (dikey) ve ayakkabı
      b.tube([x, 0.07, kz], [x, ky, kz], 0.05, 0.06, seg, 0, 2, 0, false);
      if (lod < 2) b.box([x, 0.04, kz + 0.06], [0.05, 0.04, 0.12], 0, 4, 0);
      // uyluk (dizden kalçaya, geriye)
      b.tube([x, ky, kz], [x, hy, hz + 0.02], 0.065, 0.08, seg, 1, 2, 0, lod < 2);
      // kol: dinlenmede dimdik aşağı (shader büker)
      var sx = s * SH, sy = hy + SHY;
      b.tube([sx, sy, hz], [sx, sy - UA, hz], 0.052, 0.043, seg, s > 0 ? 4 : 6, 1, 0, false);
      if (lod === 0) b.sphere([sx, sy, hz], [0.058, 0.058, 0.058], 6, 4, s > 0 ? 4 : 6, 1, 0);
      b.tube([sx, sy - UA, hz], [sx, sy - UA - FA, hz], 0.042, 0.033, seg, s > 0 ? 5 : 7, 7, 0, false);
      if (lod === 0) b.sphere([sx, sy - UA - FA - 0.045, hz], [0.03, 0.05, 0.022], 6, 4, s > 0 ? 5 : 7, 0, 0);
      else if (lod === 1) b.box([sx, sy - UA - FA - 0.04, hz], [0.025, 0.04, 0.02], s > 0 ? 5 : 7, 0, 0);
    }
    // kalça (yanal silindir) ve gövde (basık, omuza doğru genişleyen)
    b.tube([-0.17, hy + 0.02, hz], [0.17, hy + 0.02, hz], 0.1, 0.1, Math.max(4, seg), 2, 2, 0, lod < 2);
    b.tube([0, hy + 0.02, hz], [0, hy + SHY + 0.02, hz], 0.115, 0.12, seg + 2, 2, 1, 0, true, 1.4);
    // boyun
    if (lod < 2) b.tube([0, hy + NECKY - 0.03, hz], [0, hy + HEADY - 0.06, hz + 0.01], 0.045, 0.042, Math.max(4, seg - 2), 2, 0, 0, false);
    // baş: yüz dokusu önde (azimut ±1,1 rad, yükseklik −0,9…+0,9 rad)
    var hc = [0, hy + HEADY, hz + 0.01], R = [HEADR * 0.86, HEADR * 1.12, HEADR * 0.95];
    b.sphere(hc, R, hw, hh, 3, 6, 0, null, function (d) { var az = Math.atan2(d.x, d.z), el = Math.asin(Math.max(-1, Math.min(1, d.y))); return [Math.min(1, Math.max(0, 0.5 + az / 2.2)), Math.min(1, Math.max(0, 0.55 + el / 1.8))]; });
    // kulaklar (ten)
    if (lod === 0) for (var e = -1; e <= 1; e += 2) b.sphere([e * R[0] * 0.98, hc[1] - 0.005, hc[2] - 0.005], [0.012, 0.026, 0.018], 5, 4, 3, 0, 5);
    if (lod === 0) {
    // kısa saç: üst ve arka (alın çizgisi önde yüksek)
    b.sphere(hc, [R[0] * 1.06, R[1] * 1.04, R[2] * 1.07], hw, hh, 3, 3, 1, function (d) { return d.y > 0.2 + Math.max(0, d.z) * 0.32 || (d.z < -0.25 && d.y > -0.35); });
    // hacimli saç: daha geniş, arkada ve yanlarda daha aşağı
    b.sphere(hc, [R[0] * 1.16, R[1] * 1.1, R[2] * 1.14], hw, hh, 3, 3, 2, function (d) { return d.y > 0.12 + Math.max(0, d.z) * 0.3 || (d.z < 0.2 && d.y > -0.55); });
    // başörtüsü: yüz açıklığı dışında başı sarar; boyundan omuzlara inen örtü (alt halka gövdeyle hareket eder)
    b.sphere(hc, [R[0] * 1.13, R[1] * 1.08, R[2] * 1.12], hw, hh, 3, 3, 4, function (d) { return !(d.z > 0.42 && d.y < 0.62 && d.y > -0.8 && Math.abs(d.x) < 0.78); });
    }
    // başörtüsünün boyundan omuzlara inen örtüsü (en uzak seviye hariç)
    if (lod < 2) b.tube([0, hc[1] - 0.07, hz - 0.005], [0, hy + NECKY - 0.05, hz], 0.112, 0.2, lod ? 6 : seg + 2, 3, 3, 4, false, 1.08, 2);
    return b.geometry();
  }
  function seatGeometry(simple) {
    var b = new Builder();
    if (simple) { b.box([0, 0.44, -0.16], [0.21, 0.02, 0.18], 0, 0, 0); b.box([0, 0.66, -0.35], [0.21, 0.2, 0.015], 0, 0, 0); }
    else { b.box([0, 0.42, -0.16], [0.215, 0.025, 0.19], 0, 0, 0); b.box([0, 0.68, -0.36], [0.215, 0.21, 0.02], 0, 0, 0); b.box([0, 0.2, -0.2], [0.03, 0.2, 0.03], 0, 0, 0); }
    var g = b.geometry(); ['aPart', 'aMat', 'aVar', 'uv'].forEach(function (k) { g.deleteAttribute(k); }); return g;
  }

  /* ---------------- yüz dokusu: R saç rengi (kaş, sakal), G koyu (göz bebeği, ağız, çizgi), B göz akı ---------------- */
  function faceAtlas() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.globalCompositeOperation = 'lighter';
    var r = rand(33);
    for (var k = 0; k < 32; k++) {
      var ox = (k % 8) * 64, oy = Math.floor(k / 8) * 64, cx = ox + 32, woman = k >= 24, older = (k % 6 === 5) || (k % 8 === 7);
      var eyeY = oy + 27 + (r() - 0.5) * 2, eyeDx = 8.5 + r() * 1.5, eyeW = 3 + r() * 0.8;
      // göz akı ve göz bebeği
      g.fillStyle = 'rgb(0,0,200)';
      for (var s = -1; s <= 1; s += 2) { g.beginPath(); g.ellipse(cx + s * eyeDx, eyeY, eyeW, 1.6, 0, 0, 6.3); g.fill(); }
      g.fillStyle = 'rgb(0,255,0)';
      for (s = -1; s <= 1; s += 2) { g.beginPath(); g.arc(cx + s * eyeDx + (r() - 0.5), eyeY, 1.3, 0, 6.3); g.fill(); }
      // kaşlar (saç rengi)
      g.strokeStyle = 'rgb(' + (woman ? 170 : 230) + ',0,0)'; g.lineWidth = woman ? 1.2 : 1.8 + r();
      var by = eyeY - 4.5 - r() * 1.5, tilt = (r() - 0.5) * 1.6;
      for (s = -1; s <= 1; s += 2) { g.beginPath(); g.moveTo(cx + s * (eyeDx - 4), by + (s > 0 ? -tilt : tilt) * 0.3); g.quadraticCurveTo(cx + s * eyeDx, by - 1.5, cx + s * (eyeDx + 4.5), by + 1); g.stroke(); }
      // burun gölgesi ve burun delikleri
      g.strokeStyle = 'rgba(0,110,0,0.9)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - 1.5, eyeY + 2); g.lineTo(cx - 2.5, eyeY + 9); g.stroke();
      g.fillStyle = 'rgba(0,150,0,0.9)'; g.fillRect(cx - 3.5, eyeY + 9.5, 2, 1); g.fillRect(cx + 1.5, eyeY + 9.5, 2, 1);
      // ağız
      var my = eyeY + 15 + r() * 1.5, mw = 5 + r() * 2, smile = (r() - 0.3) * 2.2;
      g.strokeStyle = 'rgba(0,190,0,0.95)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(cx - mw, my); g.quadraticCurveTo(cx, my + smile, cx + mw, my); g.stroke();
      // sakal / bıyık / kısa sakal (erkek yüzlerinin bir kısmı)
      if (!woman) {
        var bt = k % 4;
        if (bt === 1 || bt === 3) { g.fillStyle = 'rgb(200,0,0)'; g.beginPath(); g.ellipse(cx, my - 2.6, mw + 1.5, 1.6, 0, 0, 6.3); g.fill(); }
        if (bt === 2 || bt === 3) {
          g.fillStyle = bt === 3 ? 'rgb(220,0,0)' : 'rgb(110,0,0)';
          g.beginPath(); g.moveTo(cx - 20, eyeY + 4); g.quadraticCurveTo(cx - 19, my + 13, cx, my + 15); g.quadraticCurveTo(cx + 19, my + 13, cx + 20, eyeY + 4);
          g.lineTo(cx + 15, eyeY + 6); g.quadraticCurveTo(cx + 11, my + 1, cx, my + 3.5); g.quadraticCurveTo(cx - 11, my + 1, cx - 15, eyeY + 6); g.closePath(); g.fill();
        }
      }
      // yaş çizgileri (alın ve ağız kenarı)
      if (older) {
        g.strokeStyle = 'rgba(0,80,0,0.8)'; g.lineWidth = 0.8;
        for (var l = 0; l < 2; l++) { g.beginPath(); g.moveTo(cx - 9, by - 4 - l * 2.5); g.quadraticCurveTo(cx, by - 5.5 - l * 2.5, cx + 9, by - 4 - l * 2.5); g.stroke(); }
        g.beginPath(); g.moveTo(cx - mw - 2, my - 6); g.lineTo(cx - mw - 1, my + 1); g.moveTo(cx + mw + 2, my - 6); g.lineTo(cx + mw + 1, my + 1); g.stroke();
      }
    }
    var t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }

  /* ---------------- shader ---------------- */
  var VS = [
    'attribute float aPart; attribute float aMat; attribute float aVar;',
    'attribute vec4 aC1; attribute vec4 aC2; attribute vec4 aC3; attribute vec4 aC4; attribute vec4 aB;',
    'uniform float uT; uniform float uGoalT; uniform float uGoalTeam; uniform float uChanceT; uniform float uChanceTeam; uniform float uDetail;',
    'uniform vec3 uBall;',
    'varying vec3 vCol; varying vec3 vN; varying vec2 vUv; varying float vFace; varying vec3 vHair; varying vec3 vHD; varying float vStyle;',
    'mat3 rx(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }',
    'mat3 ry(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }',
    'mat3 rz(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }',
    'float h1(float n){ return fract(sin(n) * 43758.5453); }',
    'void main() {',
    '  float style = aC1.w;',
    '  float show = aVar < 0.5 ? 1.0 : (aVar < 1.5 ? step(style, 0.5) : (aVar < 2.5 ? step(0.5, style) * step(style, 1.5) : (aVar < 4.5 ? step(2.5, style) : step(style, 2.5))));',
    '  if (show < 0.5) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }',
    '  float s1 = aB.x, s2 = aB.y, s3 = aB.z, team = aB.w, t = uT;',
    // --- davranış ---
    '  float stand = 0.0, lean = 0.0, armUp = 0.0, oneArm = step(s2, 0.22), clap = 0.0, head2 = 0.0, look = 0.0, bounce = 0.0;',
    '  float L = 7.0 + s1 * 7.0; float tt = t + s2 * L * 3.0; float k = floor(tt / L); float u = tt - k * L; float r = h1(k * 12.9898 + s3 * 78.233);',
    '  if (r < 0.06 * uDetail) clap = smoothstep(0.0, 0.25, u) * (1.0 - smoothstep(1.3, 1.7, u));',
    '  else if (r < 0.075 * uDetail) stand = smoothstep(0.0, 0.9, u) * (1.0 - smoothstep(3.0, 3.9, u));',
    '  else if (r < 0.22) look = (h1(k + s1 * 31.0) - 0.5) * 1.4 * smoothstep(0.0, 0.6, u) * (1.0 - smoothstep(2.0, 2.7, u));',
    '  else if (r < 0.30) lean = 0.10 * smoothstep(0.0, 0.8, u) * (1.0 - smoothstep(2.5, 3.3, u));',
    '  float gd = t - uGoalT;',
    '  if (gd > 0.0 && gd < 14.0) {',
    '    float fan = step(abs(team - uGoalTeam), 0.1) + step(1.5, team) * step(s3, 0.4);',
    '    float d = s1 * 0.9;',
    '    if (fan > 0.5) {',
    '      stand = max(stand, smoothstep(d, d + 0.55, gd) * (1.0 - smoothstep(9.0 + s2 * 2.0, 10.6 + s2 * 2.0, gd)));',
    '      float up = smoothstep(d + 0.3, d + 0.8, gd) * (1.0 - smoothstep(4.4 + s2 * 1.6, 5.4 + s2 * 1.6, gd));',
    '      armUp = up * (0.82 + 0.18 * sin((gd - d) * 6.5 + s3 * 6.0) * (1.0 - smoothstep(d + 1.0, d + 3.2, gd)));',
    '      clap = max(clap, smoothstep(5.0 + s2 * 1.6, 5.5 + s2 * 1.6, gd) * (1.0 - smoothstep(8.4 + s2 * 2.0, 9.0 + s2 * 2.0, gd)));',
    '      bounce = step(0.72, s3) * up * max(0.0, sin((gd - d) * 8.0)) * (1.0 - smoothstep(d + 1.0, d + 2.6, gd));',
    '    } else if (team < 1.5) {',
    '      float hh = smoothstep(d, d + 0.4, gd) * (1.0 - smoothstep(2.4 + s2, 3.1 + s2, gd));',
    '      if (s3 < 0.45) head2 = max(head2, hh); else lean = min(lean, -0.10 * hh);',
    '    }',
    '  }',
    '  float cd = t - uChanceT;',
    '  if (cd > 0.0 && cd < 3.8) {',
    '    float d = s1 * 0.35, fan = step(abs(team - uChanceTeam), 0.1) + step(1.5, team) * step(s3, 0.3);',
    '    float hh = smoothstep(d, d + 0.3, cd) * (1.0 - smoothstep(1.8 + s2, 2.6 + s2, cd));',
    '    if (fan > 0.5) { head2 = max(head2, hh * step(0.3, s3)); stand = max(stand, 0.4 * hh * step(s2, 0.45)); lean = max(lean, 0.12 * hh); }',
    '    else lean += 0.05 * hh;',
    '  }',
    // --- topu izleme (baş; gövde biraz) ---
    '  mat3 IM = mat3(instanceMatrix); float scl2 = dot(IM[0], IM[0]);',
    '  vec3 lb = (transpose(IM) * (uBall - instanceMatrix[3].xyz)) / scl2;',
    '  float yaw = clamp(atan(lb.x, max(lb.z, 0.5)) * 0.85, -1.0, 1.0) * mix(0.6, 1.0, uDetail) + look;',
    '  float pitch = clamp(atan(1.2 - lb.y, length(lb.xz)) * 0.6, -0.1, 0.35);',
    '  float sway = 0.035 * sin(t * (0.6 + s1 * 0.5) + s3 * 6.3) * uDetail;',
    // --- iskelet ---
    '  float a = stand * 1.5708;',
    '  vec3 KN = vec3(0.0, ' + KNEE[1] + ', ' + KNEE[2] + '), HP0 = vec3(0.0, ' + HIP[1] + ', ' + HIP[2] + ');',
    '  vec3 hip = KN + rx(a) * (HP0 - KN); hip.y += bounce * 0.05;',
    '  mat3 Rt = ry(sway * 0.6 + yaw * 0.18) * rx(lean + 0.25 * sin(stand * 3.1416) + 0.04);',
    '  vec3 p = position, n = normal; float part = aPart;',
    '  if (part > 1.5) { p.x *= mix(1.0, aC4.w, step(part, 2.5)); }',
    '  if (part < 0.5) { }',
    '  else if (part < 1.5) { p = KN + rx(a) * (p - KN); n = rx(a) * n; }',
    '  else {',
    '    vec3 q = p - HP0;',
    '    if (part > 2.5 && part < 3.5) { vec3 NK = vec3(0.0, ' + NECKY + ', 0.0); mat3 Rh = ry(yaw * 0.82) * rx(pitch + lean * 0.5); q = NK + Rh * (q - NK); n = Rh * n; }',
    '    else if (part > 3.5) {',
    '      float side = part < 5.5 ? 1.0 : -1.0; float fore = mod(part, 2.0) < 0.5 ? 0.0 : 1.0;',
    '      float one = side < 0.0 ? 1.0 : 1.0 - oneArm;',
    '      float cl = clap * (0.5 + 0.5 * sin(t * 13.0 + s1 * 9.0));',
    // omuz öne kaldırma (φ), yana açma (β), içe dönme (γ), dirsek (φe)
    '      float ps = mix(0.18, 0.06, stand), be = 0.07, ga = mix(0.24, 0.0, stand), pe = mix(1.22, 0.3, stand);',
    '      ps = mix(ps, 0.62, clap); ga = mix(ga, 0.48 + 0.1 * cl, clap); pe = mix(pe, 1.6, clap);',
    '      ps = mix(ps, 2.25, head2); be = mix(be, 0.3, head2); ga = mix(ga, 0.25, head2); pe = mix(pe, 2.25, head2);',
    '      float au = armUp * one; ps = mix(ps, 2.85, au); be = mix(be, 0.06, au); ga = mix(ga, 0.0, au); pe = mix(pe, 0.25, au);',
    '      vec3 S = vec3(side * ' + SH + ', ' + SHY + ', 0.0), E = S + vec3(0.0, -' + UA + ', 0.0);',
    '      mat3 Rs = ry(-side * ga) * rz(side * be) * rx(-ps);',
    '      if (fore > 0.5) { mat3 Re = rx(-pe); q = S + Rs * ((E - S) + Re * (q - E)); n = Rs * Re * n; }',
    '      else { q = S + Rs * (q - S); n = Rs * n; }',
    '    }',
    '    p = hip + Rt * q; n = Rt * n;',
    '  }',
    // --- renk ---
    '  vec3 col = aC1.rgb; float m = aMat;',
    '  if (m > 0.5 && m < 1.5) col = aC2.rgb; else if (m > 1.5 && m < 2.5) col = aC3.rgb; else if (m > 2.5 && m < 3.5) col = aC4.rgb;',
    '  else if (m > 3.5 && m < 4.5) col = vec3(0.07, 0.07, 0.08); else if (m > 6.5) col = mix(aC1.rgb, aC2.rgb, step(0.5, aC3.w));',
    '  vCol = col; vHair = aC4.rgb; vFace = step(5.5, m) * step(m, 6.5); vStyle = style;',
    '  vHD = (position - vec3(0.0, ' + (HIP[1] + HEADY) + ', ' + (HIP[2] + 0.01) + ')) / vec3(' + (HEADR * 0.86) + ', ' + (HEADR * 1.12) + ', ' + (HEADR * 0.95) + ');',
    '  float fi = aC2.w; vUv = vec2((mod(fi, 8.0) + uv.x) / 8.0, (3.0 - floor(fi / 8.0) + uv.y) / 4.0);',
    '  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);',
    '  vN = normalize(mat3(modelMatrix) * IM * n);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'].join('\n');
  var FS = [
    'uniform sampler2D uFace; uniform float uLight; uniform float uFade; uniform float uFadeIn; uniform vec3 uSun; uniform float uHeadPaint;',
    'varying vec3 vCol; varying vec3 vN; varying vec2 vUv; varying float vFace; varying vec3 vHair; varying vec3 vHD; varying float vStyle;',
    'void main() {',
    '  if (uFade < 0.999) { float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (uFadeIn > 0.5 ? h > uFade : h < 1.0 - uFade) discard; }',
    '  vec3 c = vCol;',
    '  if (vFace > 0.5) { vec3 f = texture2D(uFace, vUv).rgb; c = mix(c, vHair * 0.75, f.r); c = mix(c, vec3(0.88, 0.86, 0.82), f.b); c = mix(c, c * 0.18 + vec3(0.03, 0.02, 0.02), f.g);',
    // uzak seviyelerde saç ve başörtüsü başın üzerine boyanır (yakın seviyede ayrı kabuk geometrisi vardır)
    '    if (uHeadPaint > 0.5) { vec3 d = normalize(vHD); float hair = 0.0;',
    '      if (vStyle < 0.5) hair = step(0.2 + max(0.0, d.z) * 0.32, d.y) + step(d.z, -0.25) * step(-0.35, d.y);',
    '      else if (vStyle < 1.5) hair = step(0.12 + max(0.0, d.z) * 0.3, d.y) + step(d.z, 0.2) * step(-0.55, d.y);',
    '      else if (vStyle > 2.5) hair = 1.0 - step(0.42, d.z) * step(d.y, 0.62) * step(-0.8, d.y) * step(abs(d.x), 0.78);',
    '      c = mix(c, vHair, clamp(hair, 0.0, 1.0)); } }',
    '  vec3 N = normalize(vN); float l = 0.42 + 0.5 * max(dot(N, uSun), 0.0) + 0.12 * N.y;',
    '  gl_FragColor = vec4(c * l * uLight, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '}'].join('\n');
  var SEAT_VS = 'attribute vec3 aSeat; varying vec3 vCol; varying vec3 vN; void main(){ vCol = aSeat; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }';
  var SEAT_FS = 'uniform float uLight; uniform vec3 uSun; varying vec3 vCol; varying vec3 vN; void main(){ vec3 N = normalize(vN); float l = 0.45 + 0.45 * max(dot(N, uSun), 0.0) + 0.1 * N.y; gl_FragColor = vec4(vCol * l * uLight, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

  /* ---------------- gerçek insan modelleri (Rocketbox, MIT; js/motor/seyirci-verisi.js) ----------------
     Yakın iki seviye. Davranış kodu sade modellerle ortaktır (yukarıdaki VS'den alınır); her köşe en büyük iki hareket
     parçasının dönüşümüyle karışır. Eklem konumları karakter başına uniform. Taraftar rengi üst giysiye dokunun
     parlaklığı korunarak uygulanır. */
  var BEHAV = (function () { var L = VS.split('\n'), a = -1, b = -1; L.forEach(function (x, i) { if (a < 0 && /float s1 = aB\.x/.test(x)) a = i; if (/float sway =/.test(x)) b = i; }); return L.slice(a, b + 1).join('\n'); })();
  var RVS = [
    // WebGL1 en az 16 öznitelik yuvası garanti eder: parça/ağırlık/opaklık tek vec4'te paketlenir (aPk = parça, parça2, ağırlık2*255, opak)
    'attribute vec4 aPk; attribute float aMask; attribute vec2 uv2;',
    'attribute vec4 aB; attribute vec4 aTint; attribute vec4 aTint2; attribute vec4 aTint3; attribute float aFade;',
    'uniform float uT; uniform float uGoalT; uniform float uGoalTeam; uniform float uChanceT; uniform float uChanceTeam; uniform float uDetail;',
    'uniform vec3 uBall; uniform vec3 uHip; uniform vec3 uKnee; uniform vec3 uSh; uniform vec3 uEl; uniform vec3 uNeck;',
    'varying vec2 vUv; varying vec2 vUv2; varying float vOp; varying vec3 vMk; varying vec4 vTint; varying vec4 vTint2; varying vec4 vTint3; varying vec3 vN; varying float vFade;',
    'mat3 rx(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }',
    'mat3 ry(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }',
    'mat3 rz(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }',
    'float h1(float n){ return fract(sin(n) * 43758.5453); }',
    'float G_stand, G_lean, G_armUp, G_oneArm, G_clap, G_head2, G_yaw, G_pitch, G_t, G_s1; vec3 G_hip; mat3 G_Rt;',
    'vec3 xf(vec3 p, inout vec3 n, float part) {',
    '  float a = G_stand * 1.5708;',
    '  if (part < 0.5) return p;',
    '  if (part < 1.5) { n = rx(a) * n; return uKnee + rx(a) * (p - uKnee); }',
    '  vec3 q = p - uHip;',
    '  if (part > 2.5 && part < 3.5) { vec3 NK = uNeck - uHip; mat3 Rh = ry(G_yaw * 0.82) * rx(G_pitch + G_lean * 0.5); q = NK + Rh * (q - NK); n = Rh * n; }',
    '  else if (part > 3.5) {',
    '    float side = part < 5.5 ? 1.0 : -1.0; float fore = mod(part, 2.0) < 0.5 ? 0.0 : 1.0;',
    '    float one = side < 0.0 ? 1.0 : 1.0 - G_oneArm, clap = G_clap, head2 = G_head2, stand = G_stand;',
    '    float cl = clap * (0.5 + 0.5 * sin(G_t * 13.0 + G_s1 * 9.0));',
    '    float ps = mix(0.18, 0.06, stand), be = 0.04, ga = mix(0.24, 0.0, stand), pe = mix(1.22, 0.3, stand);',
    '    ps = mix(ps, 0.62, clap); ga = mix(ga, 0.48 + 0.1 * cl, clap); pe = mix(pe, 1.6, clap);',
    '    ps = mix(ps, 2.25, head2); be = mix(be, 0.3, head2); ga = mix(ga, 0.25, head2); pe = mix(pe, 2.25, head2);',
    '    float au = G_armUp * one; ps = mix(ps, 2.85, au); be = mix(be, 0.03, au); ga = mix(ga, 0.0, au); pe = mix(pe, 0.25, au);',
    '    vec3 S = vec3(side * uSh.x, uSh.y - uHip.y, uSh.z - uHip.z), E = vec3(side * uEl.x, uEl.y - uHip.y, uEl.z - uHip.z);',
    '    mat3 Rs = ry(-side * ga) * rz(side * be) * rx(-ps);',
    '    if (fore > 0.5) { mat3 Re = rx(-pe); q = S + Rs * ((E - S) + Re * (q - E)); n = Rs * Re * n; }',
    '    else { q = S + Rs * (q - S); n = Rs * n; }',
    '  }',
    '  n = G_Rt * n; return G_hip + G_Rt * q;',
    '}',
    'void main() {',
    BEHAV,
    '  G_stand = stand; G_lean = lean; G_armUp = armUp; G_oneArm = oneArm; G_clap = clap; G_head2 = head2; G_yaw = yaw; G_pitch = pitch; G_t = t; G_s1 = s1;',
    '  float a = stand * 1.5708; G_hip = uKnee + rx(a) * (uHip - uKnee); G_hip.y += bounce * 0.05;',
    '  G_Rt = ry(sway * 0.6 + yaw * 0.18) * rx(lean + 0.25 * sin(stand * 3.1416) + 0.04);',
    '  vec3 n1 = normal, n2 = normal; float aW2 = aPk.z / 255.0; vec3 p1 = xf(position, n1, aPk.x), p2 = xf(position, n2, aPk.y);',
    '  vec3 p = mix(p1, p2, aW2), n = normalize(mix(n1, n2, aW2));',
    '  vUv = uv; vUv2 = uv2; vOp = aPk.w; vMk = vec3(1.0 - step(0.5, abs(aMask - 1.0)), 1.0 - step(0.5, abs(aMask - 2.0)), 1.0 - step(0.5, abs(aMask - 4.0))); vTint = aTint; vTint2 = aTint2; vTint3 = aTint3; vFade = aFade;',
    '  vN = normalize(mat3(modelMatrix) * IM * n);',
    '  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);',
    '}'].join('\n');
  var RFS = [
    'uniform sampler2D uAtlas; uniform sampler2D uAlpha; uniform float uLight; uniform vec3 uSun;',
    'varying vec2 vUv; varying vec2 vUv2; varying float vOp; varying vec3 vMk; varying vec4 vTint; varying vec4 vTint2; varying vec4 vTint3; varying vec3 vN; varying float vFade;',
    'void main() {',
    '  if (vFade < 0.999) { float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vFade >= 0.0 ? h > vFade : h < 1.0 + vFade) discard; }',
    '  float al = vOp > 0.5 ? texture2D(uAlpha, vUv2).r : 1.0; if (al < 0.45) discard;',
    '  vec3 c = texture2D(uAtlas, vUv).rgb;',
    // maske her bölge için ayrı ağırlık olarak aradeğerlenir: tek bir sayı aradeğerlenirse ten–saç (0–4) kenarında ara değer
    // (≈1) üst giysi rengini seçer ve yüz boyanırdı.
    '  float f = clamp(0.45 + dot(c, vec3(0.299, 0.587, 0.114)) * 2.4, 0.3, 1.35);',
    '  if (vMk.x > 0.5 && vTint.w > 0.5) c = vTint.rgb * f; else if (vMk.y > 0.5 && vTint2.w > 0.5) c = vTint2.rgb * f; else if (vMk.z > 0.5 && vTint3.w > 0.5) c = vTint3.rgb * f;',
    '  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float l = 0.5 + 0.5 * max(dot(N, uSun), 0.0) + 0.1 * N.y;',
    '  gl_FragColor = vec4(c * l * uLight * 1.1, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '}'].join('\n');
  function dec(s, C) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); }

  /* ---------------- seyirci kalabalığı ----------------
     Seviyeler: 0 gerçek model (yakın), 1 gerçek model sadeleştirilmiş, 2 sade beden (~260 üçgen), 3 en sade (~90 üçgen).
     Sade seviyelerin renkleri kişinin karakterinden gelir (ten, giysi, saç/başörtüsü), geçişte renk sıçraması olmaz. */
  var QSET = [
    { dens: 0.3, minLod: 3, d: [0, 0, 0], detail: 0.5 },          // düşük: yalnız en sade seviye, daha az kişi ve hareket
    { dens: 0.55, minLod: 0, d: [7, 15, 30], detail: 0.85 },      // orta
    { dens: 0.78, minLod: 0, d: [9, 20, 38], detail: 1.0 }        // yüksek
  ];
  function Crowd(group, stands, q, colors) {
    this.group = group; this.stands = stands; this.colors = colors;
    this.face = faceAtlas();
    this.time = 0; this.goalT = -100; this.goalTeam = 0; this.chanceT = -100; this.chanceTeam = 0;
    this.base = [null, personGeometry(1), personGeometry(2)];
    this.seatBase = [seatGeometry(false), seatGeometry(true)];
    this.sun = new T.Vector3(-12, 30, 22).normalize();
    this.initReal();
    this.build(q);
  }
  Crowd.prototype.initReal = function () {
    var D = DK.SEYIRCI_VERI; this.R = null;
    if (!D) return;
    var atlas = new T.TextureLoader().load(D.atlas); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 4;
    var alpha = new T.TextureLoader().load(D.alpha);
    var shared = { uT: { value: 0 }, uGoalT: { value: -100 }, uGoalTeam: { value: 0 }, uChanceT: { value: -100 }, uChanceTeam: { value: 0 }, uDetail: { value: 1 },
      uBall: { value: new T.Vector3() }, uLight: { value: 1 }, uSun: { value: this.sun }, uAtlas: { value: atlas }, uAlpha: { value: alpha } };
    var types = D.types.map(function (t) {
      var V3 = function (a) { return new T.Vector3(a[0], a[1], a[2]); }, e = t.eklem;
      var u = Object.assign({}, shared, { uHip: { value: V3(e.kalca) }, uKnee: { value: V3(e.diz) }, uSh: { value: V3(e.omuz) }, uEl: { value: V3(e.dirsek) }, uNeck: { value: V3(e.boyun) } });
      var mat = new T.ShaderMaterial({ uniforms: u, vertexShader: RVS, fragmentShader: RFS, side: T.DoubleSide });
      var geos = t.lod.map(function (L) {
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(dec(L.pos, Float32Array), 3)); g.setAttribute('normal', new T.BufferAttribute(dec(L.nor, Float32Array), 3));
        g.setAttribute('uv', new T.BufferAttribute(dec(L.uv, Float32Array), 2)); g.setAttribute('uv2', new T.BufferAttribute(dec(L.uv2, Float32Array), 2));
        g.setAttribute('aMask', new T.BufferAttribute(dec(L.mask, Uint8Array), 1));
        var a1 = dec(L.p, Uint8Array), a2 = dec(L.p2, Uint8Array), a3 = dec(L.w2, Uint8Array), a4 = dec(L.op, Uint8Array), pk = new Uint8Array(a1.length * 4);
        for (var q = 0; q < a1.length; q++) { pk[q * 4] = a1[q]; pk[q * 4 + 1] = a2[q]; pk[q * 4 + 2] = a3[q]; pk[q * 4 + 3] = a4[q]; }
        g.setAttribute('aPk', new T.BufferAttribute(pk, 4)); g.setIndex(new T.BufferAttribute(dec(L.idx, Uint16Array), 1));
        return g;
      });
      return { info: t, mat: mat, geos: geos };
    });
    this.R = { shared: shared, types: types, atlas: atlas, alpha: alpha, meshes: [] };
  };
  Crowd.prototype.uniforms = function () {
    return { uFace: { value: this.face }, uT: { value: 0 }, uGoalT: { value: -100 }, uGoalTeam: { value: 0 }, uChanceT: { value: -100 }, uChanceTeam: { value: 0 },
      uDetail: { value: 1 }, uBall: { value: new T.Vector3() }, uHeadPaint: { value: 1 }, uLight: { value: 1 }, uFade: { value: 1 }, uFadeIn: { value: 1 }, uSun: { value: this.sun } };
  };
  Crowd.prototype.disposeBlocks = function () {
    (this.blocks || []).forEach(function (bl) {
      bl.meshes.concat(bl.seatMeshes).forEach(function (m) { if (!m) return; if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose && m.dispose(); });
    });
    this.blocks = [];
    if (this.R) { this.R.meshes.forEach(function (row) { row.forEach(function (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.dispose && m.dispose(); }); }); this.R.meshes = []; }
  };
  Crowd.prototype.build = function (q) {
    this.disposeBlocks();
    var Q = QSET[q], r = rand(91), tread = 0.8, rise = 0.42, step = 0.58, self = this, BL = 12;
    this.q = q; this.Q = Q;
    var yAx = new T.Vector3(0, 1, 0);
    this.stands.forEach(function (d) {
      // bloklar: boyuna ~12 m × en çok 7 satır (kamera dışındaki bloklar sınır küresiyle elenir)
      var nb = Math.max(1, Math.round(d.len / BL)), bw = d.len / nb, nr = Math.ceil(d.rows / 7), rb = Math.ceil(d.rows / nr);
      for (var bi = 0; bi < nb; bi++) for (var ri = 0; ri < nr; ri++) {
        var people = [], seats = [], a0 = -d.len / 2 + bi * bw, a1 = a0 + bw;
        for (var row = ri * rb; row < Math.min(d.rows, (ri + 1) * rb); row++) for (var a = -d.len / 2 + 0.6; a < d.len / 2 - 0.6; a += step) {
          if (a < a0 || a >= a1) continue;
          var lx = row * tread + 0.42, ly = d.base + row * rise + rise, lz = a;
          // basamak yüzeyi (ayakların bastığı yer): satırın üst yüzü; kişi ve koltuk aynı noktaya göre yerleşir
          var w = new T.Vector3(lx, ly, lz).applyAxisAngle(yAx, d.rot).add(new T.Vector3(d.pos[0], 0, d.pos[2]));
          var s = { w: w, yaw: d.rot - Math.PI / 2, d: d, row: row };
          seats.push(s);
          if (r() < Q.dens) people.push(s);
        }
        if (!seats.length) continue;
        self.blocks.push(self.makeBlock(people, seats, r, d));
      }
    });
    this.paint(this.colors);
    // gerçek modeller: karakter × seviye başına tek InstancedMesh (kapasite: o karakterdeki kişi sayısı)
    if (this.R && Q.minLod < 2) {
      var cap = this.R.types.map(function () { return 0; });
      this.blocks.forEach(function (bl) { bl.people.forEach(function (s) { cap[s.ty]++; }); });
      this.R.meshes = this.R.types.map(function (tp, ti) {
        return [0, 1].map(function (l) {
          var bg = tp.geos[l], g = new T.BufferGeometry(), n = Math.max(1, cap[ti]);
          for (var k in bg.attributes) g.setAttribute(k, bg.attributes[k]);
          g.setIndex(bg.index);
          g.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aTint', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4));
          g.setAttribute('aTint2', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aTint3', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4));
          g.setAttribute('aFade', new T.InstancedBufferAttribute(new Float32Array(n), 1));
          var m = new T.InstancedMesh(g, tp.mat, n); m.count = 0; m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false;
          self.group.add(m); return m;
        });
      });
    }
    this.realDirty = true;
  };
  Crowd.prototype.makeBlock = function (people, seats, r, d) {
    var n = people.length, m4 = new T.Matrix4(), qq = new T.Quaternion(), sc = new T.Vector3(), yAx = new T.Vector3(0, 1, 0);
    var C1 = new Float32Array(n * 4), C2 = new Float32Array(n * 4), C3 = new Float32Array(n * 4), C4 = new Float32Array(n * 4), B = new Float32Array(n * 4);
    var im = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 16), 16);
    var center = new T.Vector3(), box = new T.Box3();
    for (var i = 0; i < n; i++) {
      var s = people[i], h = 0.96 + r() * 0.08;
      qq.setFromAxisAngle(yAx, s.yaw + (r() - 0.5) * 0.12); sc.set(h, h, h);
      m4.compose(s.w, qq, sc); m4.toArray(im.array, i * 16);
      B[i * 4] = r(); B[i * 4 + 1] = r(); B[i * 4 + 2] = r(); B[i * 4 + 3] = 2;   // takım paint() ile
      s.r1 = r(); s.r2 = r(); s.r3 = r(); s.r4 = r(); s.r5 = r(); s.ii = i;
    }
    seats.forEach(function (s) { box.expandByPoint(s.w); });
    box.getCenter(center); var radius = box.getSize(new T.Vector3()).length() / 2 + 2.2;
    var attrs = { aC1: new T.InstancedBufferAttribute(C1, 4), aC2: new T.InstancedBufferAttribute(C2, 4), aC3: new T.InstancedBufferAttribute(C3, 4), aC4: new T.InstancedBufferAttribute(C4, 4), aB: new T.InstancedBufferAttribute(B, 4) };
    var bl = { people: people, seats: seats, attrs: attrs, im: im, center: center, radius: radius, meshes: [null, null, null, null], seatMeshes: [], lod: -1, fade: null, d: d };
    var self = this;
    for (var l = 2; l < 4; l++) {   // sade seviyeler (2: ~260 üçgen, 3: ~90 üçgen)
      var bg = this.base[l - 1], g = new T.BufferGeometry();
      for (var k in bg.attributes) g.setAttribute(k, bg.attributes[k]);
      g.setIndex(bg.index);
      for (var k2 in attrs) g.setAttribute(k2, attrs[k2]);
      var mat = new T.ShaderMaterial({ uniforms: this.uniforms(), vertexShader: VS, fragmentShader: FS });
      var mesh = new T.InstancedMesh(g, mat, n);
      mesh.instanceMatrix = im;
      mesh.boundingSphere = new T.Sphere(center.clone(), radius);
      mesh.frustumCulled = true; mesh.visible = false; mesh.matrixAutoUpdate = false;
      self.group.add(mesh); bl.meshes[l] = mesh;
    }
    // koltuklar (boş olanlar dahil), iki ayrıntı seviyesi
    var sn = seats.length, sim = new T.InstancedBufferAttribute(new Float32Array(sn * 16), 16), sc3 = new Float32Array(sn * 3);
    var palette = [new T.Color('#3a4f7a'), new T.Color('#7d8794'), new T.Color('#2f6d5a')], pal = palette[(((d.id.length + Math.round(center.x / 12)) % 3) + 3) % 3];
    for (var j = 0; j < sn; j++) {
      var s2 = seats[j]; qq.setFromAxisAngle(yAx, s2.yaw); sc.set(1, 1, 1); m4.compose(s2.w, qq, sc); m4.toArray(sim.array, j * 16);
      var v = 0.85 + ((j * 7) % 5) * 0.04; sc3[j * 3] = pal.r * v; sc3[j * 3 + 1] = pal.g * v; sc3[j * 3 + 2] = pal.b * v;
    }
    var seatAttr = new T.InstancedBufferAttribute(sc3, 3);
    for (var sl = 0; sl < 2; sl++) {
      var sg = new T.BufferGeometry(), sb = this.seatBase[sl];
      for (var k3 in sb.attributes) sg.setAttribute(k3, sb.attributes[k3]);
      sg.setIndex(sb.index); sg.setAttribute('aSeat', seatAttr);
      var smat = new T.ShaderMaterial({ uniforms: { uLight: { value: 1 }, uSun: { value: this.sun } }, vertexShader: SEAT_VS, fragmentShader: SEAT_FS });
      var sm = new T.InstancedMesh(sg, smat, sn); sm.instanceMatrix = sim;
      sm.boundingSphere = new T.Sphere(center.clone(), radius); sm.frustumCulled = true; sm.visible = false; sm.matrixAutoUpdate = false;
      self.group.add(sm); bl.seatMeshes.push(sm);
    }
    return bl;
  };
  /* Görünüm: her kişi bir karaktere atanır (6 erkek, 2 tesettürlü kadın). Taraftarın üst giysisi takım rengindedir
     (sol yarıda 1. takım, sağ yarıda 2. takım ağırlıkta). Sade seviyelerin renkleri karakterden gelir. */
  Crowd.prototype.paint = function (colors) {
    this.colors = colors || this.colors;
    var cA = new T.Color(this.colors[0]), cB = new T.Color(this.colors[1]), c = new T.Color(), R = this.R;
    var TY = R ? R.types.map(function (t) { return t.info; }) : null;
    var men = [], women = []; if (TY) TY.forEach(function (t, i) { (t.kadin ? women : men).push(i); });
    var col = function (a) { return new T.Color().setRGB(a[0], a[1], a[2], T.SRGBColorSpace); };
    var hex = function (a) { return a.map(function (h) { return new T.Color(h); }); };
    var NEUT = hex(['#e8e6e1', '#2b2d31', '#5a6472', '#c9c2b6', '#3b5b8c', '#7a3b3b', '#c9a640', '#4f7a4f', '#6b4f7a', '#8a5a3b']);
    var PANTS = hex(['#23262b', '#3a4250', '#2c3e5c', '#5b5248', '#1f2a36', '#6d6a63', '#4a4036']);
    var HAIR = hex(['#1b1410', '#2b1d14', '#3b2a1e', '#5a3e2b', '#7a5a35', '#8a8a88']);
    var SCARF = hex(['#efe9df', '#2b2d31', '#5b4b6b', '#7a3b3b', '#2c4a6b', '#c9b79c', '#3f5f4f', '#8a6d8f', '#b07a5a', '#d8c7d9']);
    var DRESS = hex(['#5b6b3f', '#3a3f55', '#5a3b33', '#2f4a4a', '#6b5b4a', '#4a3a55', '#7a6a4f', '#2b2d31']);
    var ABAYA = hex(['#1e1f24', '#2c3e50', '#3b2f2a', '#2e3529', '#3a2c3f', '#4a4a50']);
    (this.blocks || []).forEach(function (bl) {
      var A = bl.attrs;
      for (var i = 0; i < bl.people.length; i++) {
        var s = bl.people[i], w = s.w, r1 = s.r1, r2 = s.r2, r3 = s.r3, r4 = s.r4, r5 = s.r5;
        var woman = r1 < 0.38, team = w.x < 0 ? 0 : 1;
        if (Math.abs(w.x) < 6 && s.d.id !== 'left' && s.d.id !== 'right') team = r3 < 0.5 ? 0 : 1;
        var fan = r4 < 0.62;
        s.ty = TY ? (woman ? women[Math.floor(r5 * women.length) % women.length] : men[Math.floor(r5 * men.length) % men.length]) : 0;
        var info = TY ? TY[s.ty] : null, tc = team ? cB : cA, kadin = info && info.kadin, carsaf = kadin && info.renk.top[0] < 0.2;
        var skin = info ? col(info.renk.skin) : new T.Color('#c68642'), top = info ? col(info.renk.top) : new T.Color('#5a6472');
        var bot = info ? col(info.renk.bottom) : new T.Color('#23262b'), hair = info ? col(info.renk.hair) : new T.Color('#2b1d14');
        var pick = function (a, x) { return a[Math.floor(x * a.length) % a.length]; }, on = function (c2) { return [c2.r, c2.g, c2.b, 1]; }, off = [0, 0, 0, 0];
        // tekrar azaltma (yeni model yok): giysi, saç ve başörtüsü rengi kişiye göre değişir; dokunun gölgesi korunur.
        // Tesettürlü kadınlarda giysi takım rengine boyanmaz; taraftar kadınların bir kısmında başörtüsü takım rengindedir.
        s.tint = off; s.tint2 = off; s.tint3 = off;
        if (!kadin) {
          if (fan) { top = tc.clone().multiplyScalar(0.9); s.tint = on(top); }
          else if (r2 < 0.5) { top = pick(NEUT, r3).clone(); s.tint = on(top); }
          if (((r2 * 7.3) % 1) < 0.45) { bot = pick(PANTS, r1).clone(); s.tint2 = on(bot); }
          if (((r3 * 5.1) % 1) < 0.3 && info && info.sac !== 2) { hair = pick(HAIR, r4).clone(); s.tint3 = on(hair); }
        } else if (carsaf) {
          if (r2 < 0.65) { top = pick(ABAYA, r3).clone(); bot = top; hair = top; s.tint = on(top); s.tint3 = on(top); }
        } else {
          if (fan && r2 < 0.5) { hair = tc.clone(); s.tint3 = on(hair); } else if (r2 < 0.8) { hair = pick(SCARF, r3).clone(); s.tint3 = on(hair); }
          if (((r3 * 3.7) % 1) < 0.65) { top = pick(DRESS, r1).clone(); bot = top; s.tint = on(top); }
        }
        var style = info ? info.sac : (woman ? 3 : 0);
        A.aC1.setXYZW(i, skin.r, skin.g, skin.b, style);
        A.aC2.setXYZW(i, top.r, top.g, top.b, woman ? 24 + Math.floor(r5 * 7.99) : Math.floor(r2 * 23.99));
        A.aC3.setXYZW(i, bot.r, bot.g, bot.b, 1);   // uzun kollu (seçilen karakterlerin hepsi uzun kollu)
        A.aC4.setXYZW(i, hair.r, hair.g, hair.b, 1.0);
        A.aB.setW(i, fan ? team : 2);
      }
      for (var k in A) A[k].needsUpdate = true;
    });
    this.realDirty = true;
  };
  Crowd.prototype.event = function (kind, team) {
    if (kind === 'gol') { this.goalT = this.time; this.goalTeam = team; }
    else if (kind === 'firsat') { this.chanceT = this.time; this.chanceTeam = team; }
  };
  /* gerçek model seviyelerindeki kişileri karakter meşlerine yaz (yalnızca seviye değişiminde ve geçiş sürerken) */
  Crowd.prototype.fillReal = function () {
    var R = this.R; if (!R || !R.meshes.length) return;
    var cnt = R.meshes.map(function () { return [0, 0]; });
    (this.blocks || []).forEach(function (bl) {
      if (!bl.vis) return;   // kamera görüş hacmi dışındaki bloklar gerçek model listesine girmez
      var lv = []; if (bl.fade) { if (bl.fade.from < 2) lv.push(bl.fade.from); if (bl.fade.to < 2) lv.push(bl.fade.to); } else if (bl.lod >= 0 && bl.lod < 2) lv.push(bl.lod);
      lv.forEach(function (L) {
        var fv = bl.fade ? (L === bl.fade.to ? bl.fade.t : -(1 - bl.fade.t)) : 1, src = bl.im.array, B = bl.attrs.aB.array;
        for (var i = 0; i < bl.people.length; i++) {
          var s = bl.people[i], m = R.meshes[s.ty][L], k = cnt[s.ty][L]++, g = m.geometry, ii = s.ii;
          for (var e = 0; e < 16; e++) m.instanceMatrix.array[k * 16 + e] = src[ii * 16 + e];
          var ab = g.attributes.aB.array, at = g.attributes.aTint.array, at2 = g.attributes.aTint2.array, at3 = g.attributes.aTint3.array;
          for (var c = 0; c < 4; c++) { ab[k * 4 + c] = B[ii * 4 + c]; at[k * 4 + c] = s.tint[c]; at2[k * 4 + c] = s.tint2[c]; at3[k * 4 + c] = s.tint3[c]; }
          g.attributes.aFade.array[k] = fv;
        }
      });
    });
    R.meshes.forEach(function (row, ti) { row.forEach(function (m, L) {
      m.count = cnt[ti][L]; m.visible = m.count > 0;
      if (m.count) { m.instanceMatrix.needsUpdate = true; ['aB', 'aTint', 'aTint2', 'aTint3', 'aFade'].forEach(function (k) { m.geometry.attributes[k].needsUpdate = true; }); }
    }); });
  };
  var _cp = new T.Vector3(), _fr = new T.Frustum(), _pm = new T.Matrix4(), _sp = new T.Sphere();
  Crowd.prototype.update = function (dt, cam, ball, light) {
    this.time += dt;
    var Q = this.Q, self = this, realBusy = false, real = !!(this.R && this.R.meshes.length);
    if (cam) { cam.getWorldPosition(_cp); cam.updateMatrixWorld(); _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); }
    (this.blocks || []).forEach(function (bl) {
      // ayrıntı seviyesi: blok merkezine uzaklık (yarıçapın yarısı düşülür), 2 m gecikmeli
      var want = 3;
      if (cam) {
        var dist = _cp.distanceTo(bl.center) - bl.radius * 0.5; want = 3;
        for (var l = 2; l >= 0; l--) { var th = Q.d[l] + (bl.lod >= 0 ? (bl.lod <= l ? 2 : -2) : 0); if (dist < th) want = l; }
      }
      want = Math.max(want, Q.minLod, real ? 0 : 2);
      if (bl.lod < 0) { bl.lod = want; self.realDirty = true; }
      else if (want !== bl.lod && !bl.fade) { bl.fade = { from: bl.lod, to: want, t: 0 }; self.realDirty = true; }
      if (bl.fade) {
        bl.fade.t += Math.max(dt, 1 / 60) / 0.4;   // 0,4 sn
        if (bl.fade.from < 2 || bl.fade.to < 2) realBusy = true;
        if (bl.fade.t >= 1) { bl.lod = bl.fade.to; bl.fade = null; self.realDirty = true; }
      }
      for (var lv = 2; lv < 4; lv++) {
        var m = bl.meshes[lv], u = m.material.uniforms, on = lv === bl.lod || (bl.fade && (lv === bl.fade.from || lv === bl.fade.to));
        m.visible = !!on && bl.people.length > 0;
        if (!on) continue;
        u.uT.value = self.time; u.uGoalT.value = self.goalT; u.uGoalTeam.value = self.goalTeam; u.uChanceT.value = self.chanceT; u.uChanceTeam.value = self.chanceTeam;
        u.uDetail.value = Q.detail; u.uLight.value = light == null ? 1 : light;
        if (ball) u.uBall.value.copy(ball);
        if (bl.fade) { var to = lv === bl.fade.to; u.uFadeIn.value = to ? 1 : 0; u.uFade.value = to ? bl.fade.t : 1 - bl.fade.t; }
        else { u.uFade.value = 1; u.uFadeIn.value = 1; }
      }
      // gerçek model seviyesindeki blok görüş hacmine girip çıkınca liste yeniden kurulur
      if (real && (bl.lod < 2 || (bl.fade && (bl.fade.from < 2 || bl.fade.to < 2)))) { var vis = !cam || _fr.intersectsSphere(_sp.set(bl.center, bl.radius)); if (vis !== bl.vis) { bl.vis = vis; self.realDirty = true; } }
      var near = (bl.fade ? Math.min(bl.fade.from, bl.fade.to) : bl.lod) < 3;
      bl.seatMeshes[0].visible = near; bl.seatMeshes[1].visible = !near;
    });
    if (real) {
      var u = this.R.shared;
      u.uT.value = this.time; u.uGoalT.value = this.goalT; u.uGoalTeam.value = this.goalTeam; u.uChanceT.value = this.chanceT; u.uChanceTeam.value = this.chanceTeam;
      u.uDetail.value = Q.detail; u.uLight.value = light == null ? 1 : light; if (ball) u.uBall.value.copy(ball);
      if (this.realDirty || realBusy) { this.fillReal(); this.realDirty = false; }
    }
  };
  Crowd.prototype.stats = function () {
    var o = { kisi: 0, blok: (this.blocks || []).length, lod: [0, 0, 0, 0] };
    (this.blocks || []).forEach(function (bl) { o.kisi += bl.people.length; if (bl.lod >= 0) o.lod[bl.lod] += bl.people.length; });
    o.ucgen = this.R ? [this.R.types[0].geos[0].index.count / 3, this.R.types[0].geos[1].index.count / 3] : [];
    o.ucgen.push(this.base[1].index.count / 3, this.base[2].index.count / 3);
    o.gercek_model = !!this.R;
    return o;
  };
  Crowd.prototype.dispose = function () {
    this.disposeBlocks();
    this.base.concat(this.seatBase).forEach(function (g) { if (g) g.dispose(); });
    this.face.dispose();
    if (this.R) { this.R.types.forEach(function (t) { t.mat.dispose(); t.geos.forEach(function (g) { g.dispose(); }); }); this.R.atlas.dispose(); this.R.alpha.dispose(); }
  };
  DK.Crowd3D = Crowd;
})(window);
