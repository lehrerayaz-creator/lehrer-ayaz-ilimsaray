/*
 * DKAB360 Bilgi Futbolu — 3D saha ve stadyum
 * Saha 90×56 m (motordaki ölçü). three.js uzayı: X = x − 45 (boy), Y yukarı, Z = y − 28 (en; +Z yayın kamerası tarafı).
 * Tribün seyircileri: js/motor/3d/seyirci3d.js (DK.Crowd3D).
 * Bütün dokular kodla üretilir; dışarıdan dosya yüklenmez.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var T = root.THREE;
  if (!T) return;
  var F = DK.FIELD;
  var HX = F.W / 2, HZ = F.H / 2;

  function rand(seed) { var s = seed || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---------------- çim dokusu ---------------- */
  function grassTexture(q) {
    var n = q >= 2 ? 1024 : 512, c = canvas(n, n), g = c.getContext('2d'), r = rand(7);
    g.fillStyle = '#93b383'; g.fillRect(0, 0, n, n);
    var img = g.getImageData(0, 0, n, n), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = (r() - 0.5) * 26, w = (r() - 0.5) * 10;
      d[i] = Math.max(0, Math.min(255, d[i] + v * 0.6 + w)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + v)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + v * 0.4));
    }
    g.putImageData(img, 0, 0);
    // çim yaprakları: kısa açık/koyu çizgiler
    for (var k = 0; k < n * n / 40; k++) {
      var x = r() * n, y = r() * n, l = 2 + r() * 4;
      g.strokeStyle = r() < 0.5 ? 'rgba(200,235,150,0.18)' : 'rgba(30,70,20,0.18)';
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y - l); g.stroke();
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  function grassMaterial(q) {
    var tex = grassTexture(q);
    tex.repeat.set(1, 1);
    var m = new T.MeshStandardMaterial({ map: tex, color: '#7a9a66', roughness: 0.96, metalness: 0 });
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = 'varying vec2 vGW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = 'varying vec2 vGW;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', [
          'vec4 sampledDiffuseColor = texture2D(map, vGW / 6.0);',
          'vec4 big = texture2D(map, vGW / 41.0 + 0.37);',
          'diffuseColor *= sampledDiffuseColor * (0.85 + 0.3 * big.g);',
          // biçme şeritleri (5 m) yalnızca sahada; dışarısı biraz daha koyu ve düz
          'float inF = step(abs(vGW.x), ' + (HX + 1.0).toFixed(1) + ') * step(abs(vGW.y), ' + (HZ + 1.0).toFixed(1) + ');',
          'float st = mod(floor((vGW.x + ' + HX.toFixed(1) + ') / 5.0), 2.0);',
          'diffuseColor.rgb *= mix(0.86, mix(0.9, 1.07, st), inF);',
          // kale ağızlarında hafif aşınma
          'float wear = exp(-pow((abs(vGW.x) - ' + (HX - 3).toFixed(1) + ') / 3.0, 2.0) - pow(vGW.y / 5.0, 2.0));',
          'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.75), wear * 0.35);'
        ].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'dkab-cim-1'; };
    return m;
  }

  /* ---------------- saha çizgileri (ince düz şeritler) ---------------- */
  function lineGeometry() {
    var P = [], w = 0.12, y = 0.012;
    function quad(ax, az, bx, bz, cx, cz, dx, dz) { P.push(ax, y, az, bx, y, bz, cx, y, cz, ax, y, az, cx, y, cz, dx, y, dz); }
    function seg(x1, z1, x2, z2, ww) {
      var dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l * (ww || w) / 2, nz = dx / l * (ww || w) / 2;
      quad(x1 - nx, z1 - nz, x1 + nx, z1 + nz, x2 + nx, z2 + nz, x2 - nx, z2 - nz);   // yukarıdan bakınca saat yönünün tersi
    }
    function arc(cx, cz, r, a0, a1, n) {
      n = n || 48;
      for (var i = 0; i < n; i++) {
        var t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
        var ri = r - w / 2, ro = r + w / 2;
        quad(cx + Math.cos(t0) * ri, cz + Math.sin(t0) * ri, cx + Math.cos(t1) * ri, cz + Math.sin(t1) * ri,
          cx + Math.cos(t1) * ro, cz + Math.sin(t1) * ro, cx + Math.cos(t0) * ro, cz + Math.sin(t0) * ro);
      }
    }
    function disc(cx, cz, r) {
      for (var i = 0; i < 16; i++) {
        var a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2;
        P.push(cx, y, cz, cx + Math.cos(b) * r, y, cz + Math.sin(b) * r, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
      }
    }
    seg(-HX, -HZ, HX, -HZ); seg(-HX, HZ, HX, HZ); seg(-HX, -HZ, -HX, HZ); seg(HX, -HZ, HX, HZ);
    seg(0, -HZ, 0, HZ);
    arc(0, 0, F.circle, 0, Math.PI * 2, 96); disc(0, 0, 0.16);
    for (var s = -1; s <= 1; s += 2) {
      var gx = s * HX;
      // ceza sahası
      seg(gx, -F.boxHalf, gx - s * F.boxDepth, -F.boxHalf); seg(gx - s * F.boxDepth, -F.boxHalf, gx - s * F.boxDepth, F.boxHalf); seg(gx - s * F.boxDepth, F.boxHalf, gx, F.boxHalf);
      // kale alanı
      seg(gx, -F.smallHalf, gx - s * F.smallDepth, -F.smallHalf); seg(gx - s * F.smallDepth, -F.smallHalf, gx - s * F.smallDepth, F.smallHalf); seg(gx - s * F.smallDepth, F.smallHalf, gx, F.smallHalf);
      // penaltı noktası ve yayı (ceza sahası dışında kalan kısım)
      var px = gx - s * F.spot; disc(px, 0, 0.14);
      var lim = Math.acos((F.boxDepth - F.spot) / F.circle);
      if (s > 0) arc(px, 0, F.circle, Math.PI - lim, Math.PI + lim, 32); else arc(px, 0, F.circle, -lim, lim, 32);
      // korner yayları
      arc(gx, -HZ, 1, s > 0 ? Math.PI / 2 : 0, s > 0 ? Math.PI : Math.PI / 2, 12);
      arc(gx, HZ, 1, s > 0 ? Math.PI : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : 0, 12);
    }
    // teknik alan (karşı tarafta, kulübelerin önünde, kesik çizgi)
    for (var t = -1; t <= 1; t += 2) {
      var x0 = t * 10 - 4.5, x1 = t * 10 + 4.5, z0 = -HZ - 1.0;
      for (var xx = x0; xx < x1; xx += 0.8) seg(xx, z0, Math.min(x1, xx + 0.45), z0, 0.08);
      seg(x0, z0, x0, -HZ - 3.2, 0.08); seg(x1, z0, x1, -HZ - 3.2, 0.08);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    var nrm = g.attributes.normal; for (var i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    return g;
  }

  /* ---------------- kale ve ağ ---------------- */
  function netTexture() {
    var c = canvas(128, 128), g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
    for (var i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  /* Ağ yüzeyi: u (0..1) üst direkten başlar → üst ağ (0..0.33) → arka ağ (0.33..1, yere kadar), v (0..1) kale genişliği.
     Golde topun çarptığı noktada dışa doğru esner. */
  function Goal(scene, side, netMat, postMat, q) {
    this.side = side;
    var grp = new T.Group(); grp.position.set(side * HX, 0, 0);
    if (side < 0) grp.rotation.y = Math.PI;   // yerel +X kale dışına bakar
    scene.add(grp);
    this.grp = grp;
    var gh = F.goalH, half = F.goalHalf, dep = F.goalDepth, pr = 0.06, roofD = 0.9;
    function cyl(len, r) { return new T.CylinderGeometry(r, r, len, 16); }
    var post = cyl(gh + pr, pr);
    for (var s = -1; s <= 1; s += 2) {
      var m = new T.Mesh(post, postMat); m.position.set(0, (gh + pr) / 2, s * half); m.castShadow = true; grp.add(m);
      // arka destekler ve zemin çerçevesi
      var back = new T.Mesh(cyl(Math.hypot(dep - roofD, gh), 0.025), postMat);
      back.position.set((roofD + dep) / 2, gh / 2, s * half); back.rotation.z = Math.atan2(dep - roofD, gh); back.castShadow = true; grp.add(back);
      var top = new T.Mesh(cyl(roofD, 0.025), postMat); top.rotation.z = Math.PI / 2; top.position.set(roofD / 2, gh, s * half); grp.add(top);
      var gnd = new T.Mesh(cyl(dep, 0.025), postMat); gnd.rotation.z = Math.PI / 2; gnd.position.set(dep / 2, 0.025, s * half); grp.add(gnd);
    }
    var bar = new T.Mesh(cyl(half * 2 + pr * 2, pr), postMat); bar.rotation.x = Math.PI / 2; bar.position.set(0, gh, 0); bar.castShadow = true; grp.add(bar);
    var gb = new T.Mesh(cyl(half * 2, 0.025), postMat); gb.rotation.x = Math.PI / 2; gb.position.set(dep, 0.025, 0); grp.add(gb);
    var tb = new T.Mesh(cyl(half * 2, 0.025), postMat); tb.rotation.x = Math.PI / 2; tb.position.set(roofD, gh, 0); grp.add(tb);
    // ağ (esneyebilen yüzey)
    var NU = q >= 1 ? 18 : 8, NV = q >= 1 ? 24 : 10;
    var g = new T.BufferGeometry(), pos = [], uv = [], idx = [];
    this.base = [];
    var self = this;
    function pt(u) {           // profil: üst ağ sonra eğik arka ağ
      if (u < 0.33) { var a = u / 0.33; return [a * roofD, gh]; }
      var b = (u - 0.33) / 0.67; return [roofD + b * (dep - roofD), gh * (1 - b)];
    }
    for (var i = 0; i <= NU; i++) {
      var u = i / NU, p2 = pt(u), along = u < 0.33 ? u / 0.33 * roofD : roofD + Math.hypot(dep - roofD, gh) * (u - 0.33) / 0.67;
      for (var j = 0; j <= NV; j++) {
        var v = j / NV, z = -half + v * half * 2;
        pos.push(p2[0], p2[1], z); self.base.push(p2[0], p2[1], z);
        uv.push(z * 2.2, along * 2.2);
      }
    }
    for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) {
      var a0 = i * (NV + 1) + j, a1 = a0 + 1, b0 = a0 + NV + 1, b1 = b0 + 1;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    this.netGeo = g; this.NU = NU; this.NV = NV;
    var net = new T.Mesh(g, netMat); net.renderOrder = 2; grp.add(net);
    // yan ağlar
    for (s = -1; s <= 1; s += 2) {
      var sg = new T.BufferGeometry();
      var sp = [0, 0, 0, 0, gh, 0, roofD, gh, 0, dep, 0, 0];
      sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      sg.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, gh * 2.2, roofD * 2.2, gh * 2.2, dep * 2.2, 0], 2));
      sg.setIndex([0, 1, 2, 0, 2, 3]); sg.computeVertexNormals();
      var sn = new T.Mesh(sg, netMat); sn.position.z = s * half; sn.renderOrder = 2; grp.add(sn);
    }
    this.hit = null;
  }
  /* Golde ağ esnemesi: y, z dünya (motor y ve yükseklik) */
  Goal.prototype.bulge = function (my, mz) { this.hit = { z: (my - F.cy) * (this.side < 0 ? -1 : 1), y: mz, t: 0 }; };
  Goal.prototype.update = function (dt) {
    if (!this.hit) return;
    var h = this.hit; h.t += dt;
    var amp = Math.max(0, Math.sin(Math.min(1, h.t / 0.25) * Math.PI * 0.5)) * Math.exp(-Math.max(0, h.t - 0.25) * 2.2) * 0.55;
    var p = this.netGeo.attributes.position, b = this.base;
    for (var i = 0; i < p.count; i++) {
      var bx = b[i * 3], by = b[i * 3 + 1], bz = b[i * 3 + 2];
      var d2 = (bz - h.z) * (bz - h.z) + (by - h.y) * (by - h.y);
      var k = Math.exp(-d2 / 1.1) * amp;
      p.setXYZ(i, bx + k, by + (by > F.goalH - 0.05 ? k * 0.2 : 0), bz);
    }
    p.needsUpdate = true;
    if (h.t > 2.5) { this.hit = null; for (i = 0; i < p.count; i++) p.setXYZ(i, b[i * 3], b[i * 3 + 1], b[i * 3 + 2]); p.needsUpdate = true; }
  };

  /* ---------------- saha kenarı panoları: ayet ve hadisler (DK.Panolar, js/motor/panolar.js) ----------------
     Her pano gövdesi koyu bir kutudur. Yazı yüzleri ayrı dörtgenlerdir: her bölüm için ön ve arka yüz, ikisi de kendi
     tarafından bakana soldan sağa okunur (arka yüzde u ekseni ters çevrilir, aynalanma olmaz). Bütün yüzler tek bir
     doku atlasını (her bölüm bir satır) kullanır: tek çizim çağrısı, içerik değişince aynı tuval ve doku yeniden çizilir. */
  var PANO_D = 0.14;
  // pano tanımları: merkez, dönüş, uzunluk, yükseklik ve yazılı bölümler (yerel x aralıkları).
  function boardDefs() {
    // Uzak pano yayın kamerasına bakar ve ekranın en üstünde küçük görünür: 2 m yüksek, yazı tek satır ve büyük
    // (telefonda da okunabilsin diye). Yan bölümler 38,5 m (metin orta çizgi tarafına yaslı, kamera kaydıkça görünür);
    // yedek kulübelerinin tam arkası (x ±6,5…13,5; kulübe 2,1 m yüksek, panoyu keser) yazısız; ortada 13 m'lik bölüm.
    var far = [[-52, -13.5, 1], [-6.5, 6.5, 0], [13.5, 52, -1]];
    var near = []; for (var i = 0; i < 3; i++) near.push([-52 + i * 104 / 3, -52 + (i + 1) * 104 / 3]);
    return [
      { ad: 'uzak', len: 104, h: 2.0, x: 0, z: -HZ - 5.6, ry: 0, bolum: far },
      { ad: 'yakin', len: 104, h: 1.4, x: 0, z: HZ + 4.2, ry: Math.PI, bolum: near },
      // kale arkası panolarda metin kale tarafına yaslanır (penaltı ve kale önü açılarında görünsün): hiza −1 sol, +1 sağ
      { ad: 'sol-1', len: 25, h: 1.4, x: -HX - 5, z: -16, ry: Math.PI / 2, bolum: [[-12.5, 12.5]], hiza: -1 },
      { ad: 'sol-2', len: 25, h: 1.4, x: -HX - 5, z: 16, ry: Math.PI / 2, bolum: [[-12.5, 12.5]], hiza: 1 },
      { ad: 'sag-1', len: 25, h: 1.4, x: HX + 5, z: -16, ry: -Math.PI / 2, bolum: [[-12.5, 12.5]], hiza: 1 },
      { ad: 'sag-2', len: 25, h: 1.4, x: HX + 5, z: 16, ry: -Math.PI / 2, bolum: [[-12.5, 12.5]], hiza: -1 }
    ];
  }

  function Boards(G, q) {
    this.defs = boardDefs();
    this.slots = [];
    var self = this;
    this.defs.forEach(function (d) { d.bolum.forEach(function (b) { self.slots.push({ def: d, x0: b[0], x1: b[1], len: b[1] - b[0], h: d.h, hiza: b[2] != null ? b[2] : (d.hiza || 0) }); }); });
    this.oranlar = this.slots.map(function (s) { return s.len / s.h; });
    this.canvas = canvas(2, 2);
    this.tex = new T.CanvasTexture(this.canvas);
    this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 8;
    this.genislik = 0;
    this.items = null;
    var bodyM = new T.MeshStandardMaterial({ color: '#1f242c', roughness: 0.8 });
    this.mat = new T.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.6,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.bodies = [];
    this.defs.forEach(function (d) {
      var m = new T.Mesh(new T.BoxGeometry(d.len, d.h, PANO_D), bodyM);
      m.position.set(d.x, d.h / 2, d.z); m.rotation.y = d.ry; m.castShadow = q >= 1; m.receiveShadow = q >= 1;
      G.add(m); self.bodies.push(m);
    });
    this.setResolution(80, 4096);
    this.mesh = new T.Mesh(this.buildGeometry(), this.mat);
    this.mesh.name = 'panolar'; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    G.add(this.mesh);
  }
  /* Atlas yerleşimi: bütün bölümler aynı yoğunlukta (D piksel/metre); raf yöntemiyle Wmax genişliğe dizilir.
     Her dikdörtgenin çevresinde taşma payı vardır (uzak görünümde mipmap komşu bölümden renk almaz). */
  Boards.prototype.layout = function (D, Wmax) {
    var PAD = 6, raflar = [], y = 0, rows = [], slots = this.slots;
    slots.map(function (s, i) { return i; }).sort(function (a, b) { return (slots[b].h - slots[a].h) || (slots[b].len - slots[a].len); }).forEach(function (i) {
      var w = Math.round(slots[i].len * D), h = Math.round(slots[i].h * D), r = null;
      for (var k = 0; k < raflar.length; k++) if (h <= raflar[k].h && raflar[k].dolu + w + 2 * PAD <= Wmax) { r = raflar[k]; break; }
      if (!r) { r = { y: y, dolu: 0, h: h }; raflar.push(r); y += h + 2 * PAD; }
      rows[i] = { x: r.dolu + PAD, y: r.y + PAD, w: w, h: h };
      r.dolu += w + 2 * PAD;
    });
    this.rows = rows;
    return { w: Wmax, h: y, pad: PAD };
  };
  Boards.prototype.setResolution = function (D, Wmax) {
    if (D === this.genislik) return;
    this.genislik = D;
    var L = this.layout(D, Wmax);
    this.canvas.width = L.w; this.canvas.height = L.h; this.pad = L.pad;
    this.tex.dispose();            // aynı doku nesnesi; GPU belleği yeni boyutla yeniden ayrılır (doku sayısı artmaz)
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = this.buildGeometry(); }
    if (this.items) this.draw();
  };
  Boards.prototype.buildGeometry = function () {
    var pos = [], uv = [], idx = [], H = this.canvas.height, W = this.canvas.width, n = 0, e = PANO_D / 2 + 0.004;
    var v = new T.Vector3(), self = this;
    this.slots.forEach(function (s, i) {
      var r = self.rows[i], vt = 1 - r.y / H, vb = 1 - (r.y + r.h) / H, u0 = r.x / W, u1 = (r.x + r.w) / W, d = s.def;
      var c = Math.cos(d.ry), sn = Math.sin(d.ry);
      function P(lx, ly, lz) { v.set(lx * c + lz * sn + d.x, ly, -lx * sn + lz * c + d.z); pos.push(v.x, v.y, v.z); }
      // ön yüz (yerel +z): soldan sağa x0 → x1
      P(s.x0, 0, e); P(s.x1, 0, e); P(s.x1, s.h, e); P(s.x0, s.h, e);
      uv.push(u0, vb, u1, vb, u1, vt, u0, vt);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      // arka yüz (yerel −z): arkadan bakana sol x1, sağ x0
      P(s.x1, 0, -e); P(s.x0, 0, -e); P(s.x0, s.h, -e); P(s.x1, s.h, -e);
      uv.push(u0, vb, u1, vb, u1, vt, u0, vt);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  Boards.prototype.setItems = function (items) { this.items = items; this.draw(); };
  Boards.prototype.draw = function () {
    var g = this.canvas.getContext('2d'), pad = this.pad, self = this;
    g.fillStyle = '#1f242c'; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.slots.forEach(function (s, i) {
      var it = self.items && self.items[i], r = self.rows[i];
      if (!it || !DK.Panolar) return;
      // taşma payı: kenar renkleri satır dışına uzatılır (uzak görünümde mipmap komşu satırdan renk almaz)
      DK.Panolar.ciz(g, it, r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad, s.hiza);
      DK.Panolar.ciz(g, it, r.x, r.y, r.w, r.h, s.hiza);
    });
    this.tex.needsUpdate = true;
  };

  /* ---------------- tribün (basamaklı profil, boyuna uzatılmış) ---------------- */
  function standGeometry(rows, tread, rise, base, length) {
    var s = new T.Shape();
    s.moveTo(0, 0); s.lineTo(0, base);
    for (var i = 0; i < rows; i++) { s.lineTo(i * tread, base + (i + 1) * rise); s.lineTo((i + 1) * tread, base + (i + 1) * rise); }
    s.lineTo(rows * tread + 1.2, base + rows * rise + 1.6);
    s.lineTo(rows * tread + 1.5, base + rows * rise + 1.6);
    s.lineTo(rows * tread + 1.5, 0);
    s.lineTo(0, 0);
    var g = new T.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -length / 2);
    return g;
  }

  /* ---------------- stadyum ---------------- */
  function Stadium(scene, q, colors) {
    this.scene = scene; this.q = q;
    this.group = new T.Group(); scene.add(this.group);
    var G = this.group, r = rand(11);
    this.colors = colors || ['#d62828', '#1e5bd8'];

    // gökyüzü
    var skyM = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new T.Color('#4f8fd6') }, uHor: { value: new T.Color('#d9e7f3') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uTop; uniform vec3 uHor; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(uHor, uTop, pow(h, 0.7)), 1.0);\n#include <colorspace_fragment>\n}'
    });
    var sky = new T.Mesh(new T.SphereGeometry(600, 24, 12), skyM); sky.renderOrder = -1; G.add(sky);

    // zemin
    var ground = new T.Mesh(new T.PlaneGeometry(150, 110), grassMaterial(q));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = q >= 1; G.add(ground);
    this.ground = ground;
    // saha dışı servis yolu (koyu yeşil-gri şerit, tribün önü)
    var apronM = new T.MeshStandardMaterial({ color: '#4d6a4a', roughness: 1 });
    var lines = new T.Mesh(lineGeometry(), new T.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lines.receiveShadow = q >= 1; G.add(lines);

    // kaleler
    var postMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.1 });
    var netMat = new T.MeshStandardMaterial({ map: netTexture(), transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, roughness: 1, alphaTest: 0.05 });
    this.goals = [new Goal(G, -1, netMat, postMat, q), new Goal(G, 1, netMat, postMat, q)];

    // korner bayrakları
    this.flags = [];
    var poleM = new T.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.5 });
    var flagM = new T.MeshStandardMaterial({ color: '#ffcf33', side: T.DoubleSide, roughness: 0.8 });
    for (var fx = -1; fx <= 1; fx += 2) for (var fz = -1; fz <= 1; fz += 2) {
      var pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.6, 8), poleM);
      pole.position.set(fx * HX, 0.8, fz * HZ); pole.castShadow = true; G.add(pole);
      var fl = new T.Mesh(new T.PlaneGeometry(0.4, 0.28, 4, 1), flagM);
      fl.geometry.translate(0.2, 0, 0);
      fl.position.set(fx * HX, 1.45, fz * HZ); fl.castShadow = q >= 2; G.add(fl);
      this.flags.push(fl);
    }

    // saha kenarı panoları (ayet ve hadisler; içerik maç başında DK.Panolar.dagit ile verilir)
    this.boards = new Boards(G, q);
    if (DK.Panolar) this.boards.setItems(DK.Panolar.dagit(this.boards.oranlar, 0));

    // tribünler
    var standM = new T.MeshStandardMaterial({ color: '#5d6a7d', roughness: 0.92 });
    var conM = new T.MeshStandardMaterial({ color: '#9aa1ab', roughness: 0.95 });
    this.stands = [];
    var defs = [
      // ad, satır, uzunluk, ön kenar konumu, dönüş (profil +X yönünde geriye doğru büyür)
      { id: 'far', rows: 26, len: 104, base: 1.4, pos: [0, 0, -HZ - 8], rot: Math.PI / 2 },
      { id: 'near', rows: 15, len: 104, base: 1.2, pos: [0, 0, HZ + 6.5], rot: -Math.PI / 2 },
      { id: 'left', rows: 20, len: 66, base: 1.2, pos: [-HX - 8.5, 0, 0], rot: Math.PI },
      { id: 'right', rows: 20, len: 66, base: 1.2, pos: [HX + 8.5, 0, 0], rot: 0 }
    ];
    var tread = 0.8, rise = 0.42;
    for (var di = 0; di < defs.length; di++) {
      var d = defs[di];
      var sm = new T.Mesh(standGeometry(d.rows, tread, rise, d.base, d.len), [conM, standM]);
      sm.position.set(d.pos[0], 0, d.pos[2]); sm.rotation.y = d.rot;
      sm.castShadow = false; sm.receiveShadow = q >= 1; G.add(sm);
      d.mesh = sm; this.stands.push(d);
    }
    // köşe blokları
    var cornerM = new T.MeshStandardMaterial({ color: '#4a5464', roughness: 0.95 });
    for (var cx2 = -1; cx2 <= 1; cx2 += 2) for (var cz2 = -1; cz2 <= 1; cz2 += 2) {
      var cb = new T.Mesh(new T.BoxGeometry(20, 10, 18), cornerM);
      cb.position.set(cx2 * (HX + 19), 5, cz2 * (HZ + 18)); cb.receiveShadow = q >= 1; G.add(cb);
    }
    // uzak tribün çatısı ve kolonlar
    var roofM = new T.MeshStandardMaterial({ color: '#d9dde3', roughness: 0.6, metalness: 0.2 });
    var roof = new T.Mesh(new T.BoxGeometry(110, 0.5, 16), roofM);
    roof.position.set(0, 18.5, -HZ - 8 - 13); roof.rotation.x = -0.06; roof.castShadow = q >= 1; roof.receiveShadow = q >= 1; G.add(roof);
    var colM = new T.MeshStandardMaterial({ color: '#c7ccd3', roughness: 0.5, metalness: 0.3 });
    for (var ci = -2; ci <= 2; ci++) {
      var col = new T.Mesh(new T.CylinderGeometry(0.35, 0.45, 19, 10), colM);
      col.position.set(ci * 25, 9.5, -HZ - 8 - 21.5); G.add(col);
    }
    // ışık kuleleri
    var towerM = new T.MeshStandardMaterial({ color: '#8d949e', roughness: 0.6, metalness: 0.4 });
    var lampM = new T.MeshStandardMaterial({ color: '#f4f6f8', emissive: '#fffbe6', emissiveIntensity: 0.25, roughness: 0.3 });
    for (var tx = -1; tx <= 1; tx += 2) for (var tz = -1; tz <= 1; tz += 2) {
      var tw = new T.Mesh(new T.CylinderGeometry(0.5, 0.8, 34, 8), towerM);
      tw.position.set(tx * (HX + 24), 17, tz * (HZ + 26)); G.add(tw);
      var lp = new T.Mesh(new T.BoxGeometry(7, 3.4, 0.6), lampM);
      lp.position.set(tx * (HX + 23), 35, tz * (HZ + 25)); lp.lookAt(0, 0, 0); G.add(lp);
    }
    // tünel (uzak tarafta, orta çizgide)
    var tun = new T.Mesh(new T.BoxGeometry(5, 3.2, 3), new T.MeshStandardMaterial({ color: '#1a1d22', roughness: 1 }));
    tun.position.set(0, 1.6, -HZ - 8.6); G.add(tun);
    var tunF = new T.Mesh(new T.BoxGeometry(5.8, 0.5, 3.2), new T.MeshStandardMaterial({ color: '#0b3d91', roughness: 0.6 }));
    tunF.position.set(0, 3.45, -HZ - 8.4); G.add(tunF);
    // yedek kulübeleri
    this.benchSeats = [];
    var shellM = new T.MeshStandardMaterial({ color: '#e8ebef', roughness: 0.5, metalness: 0.1 });
    var glassM = new T.MeshStandardMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });
    for (var bt = 0; bt < 2; bt++) {
      var bx = (bt === 0 ? -1 : 1) * 10, bz = -HZ - 4.1;
      var backW = new T.Mesh(new T.BoxGeometry(7, 2.1, 0.12), shellM); backW.position.set(bx, 1.05, bz - 0.85); backW.castShadow = q >= 1; G.add(backW);
      var roofB = new T.Mesh(new T.BoxGeometry(7, 0.1, 1.9), glassM); roofB.position.set(bx, 2.1, bz); G.add(roofB);
      for (var sd = -1; sd <= 1; sd += 2) { var sideW = new T.Mesh(new T.BoxGeometry(0.08, 2.1, 1.8), glassM); sideW.position.set(bx + sd * 3.5, 1.05, bz); G.add(sideW); }
      var seatM = new T.MeshStandardMaterial({ color: this.colors[bt], roughness: 0.7 });
      for (var si = 0; si < 7; si++) {
        var seat = new T.Mesh(new T.BoxGeometry(0.75, 0.45, 0.5), seatM);
        seat.position.set(bx - 2.85 + si * 0.95, 0.23, bz - 0.45); G.add(seat);
        this.benchSeats.push({ team: bt, x: bx - 2.85 + si * 0.95, z: bz - 0.45 });
      }
      this['seatM' + bt] = seatM;
    }
    this.apronM = apronM;

    // seyirciler
    this.buildCrowd(q);
  }

  /* Seyirciler: DK.Crowd3D (js/motor/3d/seyirci3d.js) — insan görünümlü, ayrıntı seviyeli, olaylara tepki veren kalabalık */
  Stadium.prototype.buildCrowd = function (q) {
    if (!DK.Crowd3D) return;
    if (!this.crowd) this.crowd = new DK.Crowd3D(this.group, this.stands, q, this.colors);
    else this.crowd.build(q);
  };
  Stadium.prototype.paintCrowd = function () { if (this.crowd) this.crowd.paint(this.colors); };
  Stadium.prototype.crowdEvent = function (kind, team) { if (this.crowd) this.crowd.event(kind, team); };

  Stadium.prototype.setColors = function (colors) {
    this.colors = colors;
    if (this.seatM0) { this.seatM0.color.set(colors[0]); this.seatM1.color.set(colors[1]); }
    this.paintCrowd();
  };

  /* Pano içeriği: yari 0 = maç başı dağıtımı, 1 = devre arası (ikinci yarı) yenilemesi */
  Stadium.prototype.setBoardContent = function (yari) {
    if (DK.Panolar) this.boards.setItems(DK.Panolar.dagit(this.boards.oranlar, yari));
  };
  Stadium.prototype.setBoardResolution = function (d, wmax) { this.boards.setResolution(d, wmax); };

  Stadium.prototype.update = function (dt, time, jump, cam, ball) {
    if (this.crowd) this.crowd.update(dt, cam, ball);
    for (var i = 0; i < this.flags.length; i++) this.flags[i].rotation.y = Math.sin(time * 2.1 + i) * 0.35 + (i % 2 ? 0.4 : -0.4);
    this.goals[0].update(dt); this.goals[1].update(dt);
  };

  DK.Stadium3D = Stadium;
})(window);
