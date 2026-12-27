/* =========================================================================
   DİN EKSPRESİ — Tren, zeplin ve manzara motoru (Canvas 2D)
   Bütün grafikler kodla çizilir; harici resim dosyası yoktur.
   ========================================================================= */
(function () {
  'use strict';
  const DE = window.DE = window.DE || {};
  const W = 1920, H = 1080, TAU = Math.PI * 2;
  const RAY = 952;                 // rayın üst çizgisi
  const VAGON_G = 330, VAGON_UST = RAY - 178;
  const TREN_G = 330 + 20 + 130 + 14 + 300;
  const ZEMIN = 1012;              // yüklerin kırıldığı yer
  const SERITLER = [195, 305, 415, 525];
  const PERON_G = 620, PERON_DUR = 470;
  const BASLIK = '"Baloo 2","Segoe UI","DejaVu Sans",sans-serif';
  const GOVDE = 'Nunito,"Segoe UI","DejaVu Sans",sans-serif';
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  const TREN_RENK = {
    tek: { govde: '#2f6f5e', koyu: '#1e4a3f', ad: 'DİN EKSPRESİ' },
    kirmizi: { govde: '#c8372d', koyu: '#8f2219' },
    mavi: { govde: '#2a62b8', koyu: '#1b4280' },
    yesil: { govde: '#2f8f4e', koyu: '#1e6235' },
    sari: { govde: '#e0a91b', koyu: '#a87b0c' }
  };
  const ZEPLIN_RENK = [['#ff8fa3', '#d9586f'], ['#ffd166', '#d9a32b'], ['#7bdff2', '#3aa9c4'], ['#a8e6a1', '#5eae59'], ['#c3a6ff', '#8b69d6'], ['#ffb48a', '#e07b45']];

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; } else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  }
  function sar(ctx, metin, maks, font) {
    ctx.font = font; const kel = metin.split(' '), sat = []; let s = '';
    for (const k of kel) { const d = s ? s + ' ' + k : k; if (ctx.measureText(d).width > maks && s) { sat.push(s); s = k; } else s = d; }
    if (s) sat.push(s); return sat;
  }
  function yildiz(ctx, x, y, r, ir) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? ir : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }

  class Dunya {
    constructor() {
      this.T = 0; this.olay = () => { };
      this.tren = { x: PERON_DUR + 150 - 165, hiz: 0, hedefHiz: 0, renk: TREN_RENK.tek, teker: 0, yuk: null, soru: '', satir: [], cevapYazi: null, gorunur: true, dumanT: 0, cufT: 0 };
      this.zeplinler = []; this.dusen = null;
      this.parca = []; this.duman = []; this.konfeti = []; this.yazilar = []; this.pankart = null;
      this.kaydir = 0; this.zeminHiz = 0;
      this.peron = { x: PERON_DUR, no: 1, ad: '' };
      this.faz = 'seyir'; this.gecis = null;
      this.seyirHiz = 130; this.zeplinTaban = 90;
      this.bulut = Array.from({ length: 8 }, (_, i) => ({ x: i * 290 + rand(0, 120), y: rand(40, 330), s: rand(.6, 1.2), v: rand(6, 14) }));
      this.dag = this.siluetUret(9, 520, 610, 150, 300);
      this.tepe = this.siluetUret(14, 300, 760, 60, 140);
      this.agaclar = Array.from({ length: 14 }, (_, i) => ({ x: i * 160 + rand(0, 90), s: rand(.7, 1.15), t: Math.random() < .3 ? 'kavak' : 'yuvarlak' }));
      this.sarsinti = 0;
    }
    siluetUret(n, aralik, taban, minY, maxY) { return Array.from({ length: n }, (_, i) => ({ x: i * aralik, h: rand(minY, maxY), w: aralik * rand(.9, 1.4) })); }

    /* ---------------- soru ---------------- */
    soruKur(soru, secenekler, renkAnahtar) {
      const t = this.tren;
      t.soru = soru; t.cevapYazi = null; t.yuk = null;
      if (renkAnahtar) t.renk = TREN_RENK[renkAnahtar] || TREN_RENK.tek;
      this.satirHazirla();
      this.zeplinler.forEach(z => { z.durum = 'git'; });
      const seritler = [0, 1, 2, 3].sort(() => Math.random() - .5);
      const renkler = ZEPLIN_RENK.slice().sort(() => Math.random() - .5);
      secenekler.forEach((s, i) => {
        const yon = seritler[i] % 2 ? -1 : 1;
        const z = {
          x: yon > 0 ? -170 - i * 70 : W + 170 + i * 70, y: SERITLER[seritler[i]], yon, yg: yon, giris: true,
          hiz: this.zeplinTaban * rand(.82, 1.18), renk: renkler[i][0], koyu: renkler[i][1],
          faz: rand(0, TAU), aci: rand(-.15, .15), acisal: 0, ipL: 74, ipHedef: 74, durum: 'uc', ipucu: false, yukT: 0, pervane: 0
        };
        z.yuk = this.kasaYap(s.metin, s.dogru, s.id);
        this.zeplinler.push(z);
      });
    }
    kasaYap(metin, dogru, id) {
      const c = document.createElement('canvas').getContext('2d');
      let satir = sar(c, metin, 210, `800 25px ${BASLIK}`);
      let font = 25; if (satir.length > 2) { font = 21; satir = sar(c, metin, 220, `800 21px ${BASLIK}`); }
      c.font = `800 ${font}px ${BASLIK}`;
      const tw = Math.max(...satir.map(s => c.measureText(s).width));
      return { metin, dogru, id, satir, font, w: clamp(tw + 46, 150, 280), h: satir.length > 1 ? 86 : 66 };
    }
    satirHazirla() {
      const c = document.createElement('canvas').getContext('2d');
      let f = 23; let s = sar(c, this.tren.soru, 286, `800 ${f}px ${GOVDE}`);
      while (s.length > 3 && f > 15) { f -= 2; s = sar(c, this.tren.soru, 286, `800 ${f}px ${GOVDE}`); }
      this.tren.satir = s.slice(0, 4); this.tren.satirFont = f;
    }
    seyirBaslat(hiz) { this.seyirHiz = hiz; this.tren.hedefHiz = hiz; this.faz = 'seyir'; }
    vagonX() { return this.tren.x; }
    vagonGorunur() { const x = this.tren.x; return x + VAGON_G > 60 && x < W - 60; }

    /* ---------------- etkileşim ---------------- */
    tikla(px, py) {
      if (this.faz !== 'seyir' || this.dusen) return null;
      for (let i = this.zeplinler.length - 1; i >= 0; i--) {
        const z = this.zeplinler[i];
        if (z.durum !== 'uc' || !z.yuk || z.ipL < z.ipHedef - 2) continue;
        const k = this.kasaKonum(z);
        const govde = Math.pow((px - z.x) / 135, 2) + Math.pow((py - z.y) / 62, 2) <= 1;
        const kasa = Math.abs(px - k.x) < z.yuk.w / 2 + 14 && Math.abs(py - k.y) < z.yuk.h / 2 + 14;
        if (govde || kasa) return z;
      }
      return null;
    }
    kasaKonum(z) {
      const px = z.x, py = z.y + 52;
      const L = z.ipL + (z.yuk ? z.yuk.h / 2 : 0);
      return { x: px + Math.sin(z.aci) * L, y: py + Math.cos(z.aci) * L, rot: -z.aci };
    }
    birak(z) {
      const k = this.kasaKonum(z), y = z.yuk;
      this.dusen = Object.assign({}, y, { x: k.x, y: k.y, vx: z.hiz * z.yon * .9 + Math.cos(z.aci) * z.acisal * (z.ipL + y.h / 2), vy: 40, rot: k.rot, vrot: -z.acisal * .6, durum: 'dus', kaynak: z, oncekiAlt: k.y + y.h / 2, cezali: false });
      z.yuk = null; z.ipL = 0; z.bosT = 0;
      this.olay('birak', this.dusen);
    }
    /* doğru cevabı göster: zeplin parlar; vagon görünüyorsa yük kendiliğinden vagona uçar */
    otomatikTeslim() {
      const z = this.zeplinler.find(z => z.yuk && z.yuk.dogru && z.durum === 'uc');
      if (!z) return false;
      z.ipucu = true;
      const k = this.kasaKonum(z), y = z.yuk;
      const sure = 1.3, hedefX = clamp(this.tren.x + VAGON_G / 2 + this.tren.hiz * sure, 120, W - 120);
      const gorunur = this.tren.x + VAGON_G / 2 + this.tren.hiz * sure > 120 && this.tren.x + VAGON_G / 2 + this.tren.hiz * sure < W - 120;
      if (!gorunur) return false;
      this.dusen = Object.assign({}, y, { x: k.x, y: k.y, durum: 'uc', t: 0, sure, x0: k.x, y0: k.y, hedefX, rot: k.rot, kaynak: z, otomatik: true });
      z.yuk = null; z.ipL = 0;
      return true;
    }
    ipucu(acik) { this.zeplinler.forEach(z => { z.ipucu = acik && z.yuk && z.yuk.dogru; }); }

    /* ---------------- istasyon geçişi ---------------- */
    istasyonGecis(no, ad, yeniRenk, bitince) {
      this.faz = 'hizlan';
      this.gecis = { t: 0, no, ad, yeniRenk, bitince };
      this.zeplinler.forEach(z => { if (z.durum === 'uc') z.durum = 'git'; });
      this.olay('duduk');
    }

    /* ---------------- efektler ---------------- */
    yildizPatlat(x, y, adet) {
      for (let i = 0; i < (adet || 22); i++) { const a = rand(0, TAU), sp = rand(200, 520); this.parca.push({ tip: 'yildiz', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 180, g: 700, r: rand(9, 18), rot: rand(0, 6), vr: rand(-7, 7), omur: rand(.8, 1.3), t: 0, renk: Math.random() < .7 ? '#ffd84a' : '#fff' }); }
    }
    konfetiYagdir(adet) {
      const r = ['#ff5d73', '#ffd166', '#06d6a0', '#118ab2', '#c3a6ff', '#ff9f43', '#fff'];
      for (let i = 0; i < (adet || 160); i++) this.konfeti.push({ x: rand(0, W), y: rand(-500, -10), vx: rand(-40, 40), vy: rand(170, 320), w: rand(10, 18), h: rand(6, 10), rot: rand(0, 6), vr: rand(-8, 8), ph: rand(0, 6), renk: r[(Math.random() * r.length) | 0], t: 0 });
    }
    yaziUcur(x, y, metin, renk, boy) { this.yazilar.push({ x, y, metin, renk, boy: boy || 60, t: 0 }); }
    pankartGoster(ust, alt, sure) { this.pankart = { ust, alt, t: 0, sure: sure || 2 }; }
    kir(x, y) {
      for (let i = 0; i < 12; i++) this.parca.push({ tip: 'tahta', x: x + rand(-30, 30), y: y - rand(0, 20), vx: rand(-320, 320), vy: rand(-520, -160), g: 1500, w: rand(16, 34), h: rand(6, 10), rot: rand(0, 6), vr: rand(-12, 12), omur: rand(.8, 1.2), t: 0 });
      for (let i = 0; i < 10; i++) this.parca.push({ tip: 'toz', x: x + rand(-40, 40), y, vx: rand(-100, 100), vy: rand(-80, -20), r: rand(12, 24), omur: rand(.5, .9), t: 0 });
    }

    /* ---------------- güncelleme ---------------- */
    guncelle(dt) {
      this.T += dt;
      if (this.sarsinti > 0) this.sarsinti -= dt;
      const t = this.tren;
      // faz akışı
      if (this.faz === 'seyir') {
        t.hiz = lerp(t.hiz, t.hedefHiz, Math.min(1, dt * 1.6));
        t.x += t.hiz * dt;
        if (t.x > W + 80) { t.x = -TREN_G - 20; this.olay('tren-dondu'); }
        this.zeminHiz = lerp(this.zeminHiz, 0, Math.min(1, dt * 3));
        this.peron.x -= this.zeminHiz * dt;
      } else if (this.faz === 'hizlan') {
        const g = this.gecis; g.t += dt;
        t.hiz = Math.min(1000, t.hiz + 900 * dt);
        t.x += t.hiz * dt;
        this.zeminHiz = Math.min(650, this.zeminHiz + 420 * dt);
        this.peron.x -= this.zeminHiz * dt;
        if (t.x > W + 60 && g.t > .8) { this.faz = 'yol'; g.t = 0; t.gorunur = false; this.peron = { x: W + 40, no: g.no, ad: g.ad, yeni: true }; if (g.yeniRenk) t.renk = TREN_RENK[g.yeniRenk] || t.renk; t.yuk = null; t.cevapYazi = null; t.soru = ''; t.satir = []; }
      } else if (this.faz === 'yol') {
        const g = this.gecis; g.t += dt;
        this.zeminHiz = 650; this.peron.x -= 650 * dt;
        if (g.t > .7) { this.faz = 'gir'; g.t = 0; g.px0 = this.peron.x; t.x = -TREN_G - 80; g.tx0 = t.x; t.gorunur = true; }
      } else if (this.faz === 'gir') {
        const g = this.gecis, D = 2.4; g.t += dt; const k = Math.min(1, g.t / D), e = easeOut(k);
        const oncekiP = this.peron.x, oncekiT = t.x;
        this.peron.x = lerp(g.px0, PERON_DUR, e);
        t.x = lerp(g.tx0, PERON_DUR + PERON_G / 2 - VAGON_G / 2, e);
        this.zeminHiz = (oncekiP - this.peron.x) / Math.max(dt, 1e-4);
        t.hiz = (t.x - oncekiT) / Math.max(dt, 1e-4);
        if (k >= 1) { this.faz = 'dur'; g.t = 0; t.hiz = 0; this.zeminHiz = 0; this.olay('zil'); this.pankartGoster(`${g.no}. İstasyon`, g.ad, 1.8); }
      } else if (this.faz === 'dur') {
        const g = this.gecis; g.t += dt;
        if (g.t > 1.1) { this.faz = 'bekle'; const f = g.bitince; this.gecis = null; f && f(); }
      }
      this.kaydir += this.zeminHiz * dt;
      t.teker += (t.hiz + this.zeminHiz) * dt / 38;
      // duman
      const bacaX = t.x + 494 + 252, bacaY = RAY - 236;
      if (t.gorunur) {
        const hizToplam = Math.abs(t.hiz) + this.zeminHiz;
        t.dumanT -= dt;
        if (t.dumanT <= 0) {
          t.dumanT = Math.max(.06, .38 - hizToplam / 1600);
          this.duman.push({ x: bacaX, y: bacaY, vx: -40 - this.zeminHiz * .5 - t.hiz * .15, vy: rand(-90, -60), r: rand(10, 16), t: 0, omur: rand(1.4, 2.1) });
          if (bacaX > -40 && bacaX < W + 40 && hizToplam > 20) this.olay('cufcuf', Math.min(1, hizToplam / 700));
        }
      }
      for (let i = this.duman.length - 1; i >= 0; i--) { const d = this.duman[i]; d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy *= .985; d.r += 26 * dt; if (d.t > d.omur) this.duman.splice(i, 1); }
      // bulutlar
      for (const b of this.bulut) { b.x -= (b.v + this.zeminHiz * .05) * dt; if (b.x < -300) { b.x = W + rand(50, 300); b.y = rand(40, 330); } }
      // zeplinler
      for (let i = this.zeplinler.length - 1; i >= 0; i--) {
        const z = this.zeplinler[i];
        z.pervane += dt * 30;
        const sp = z.durum === 'git' ? z.hiz * 3.2 + 120 : (z.giris ? Math.max(z.hiz * 3, 260) : z.hiz);
        z.x += sp * z.yon * dt;
        z.yg += (z.yon - z.yg) * Math.min(1, dt * 5);
        if (z.durum === 'git') z.y -= 40 * dt;
        z.yb = Math.sin(this.T * 1.4 + z.faz) * 7;
        // sarkaç
        const zorla = Math.sin(this.T * 1.3 + z.faz) * .9;
        z.acisal += (-16 * Math.sin(z.aci) - .5 * z.acisal + zorla) * dt; z.aci += z.acisal * dt;
        if (z.durum === 'uc') {
          // devriye: ekranın içinde kalır, kenara gelince döner
          if (z.giris && z.x > 170 && z.x < W - 170) z.giris = false;
          if (!z.giris && ((z.yon > 0 && z.x > W - 150) || (z.yon < 0 && z.x < 150))) { z.yon *= -1; z.acisal += .9 * z.yon; }
          if (!z.yuk && z.yukT > 0) { z.yukT -= dt; if (z.yukT <= 0) { z.yuk = z.bekleyenYuk; z.bekleyenYuk = null; z.ipL = 0; } }
          if (z.yuk && z.ipL < z.ipHedef) z.ipL = Math.min(z.ipHedef, z.ipL + 120 * dt);
        } else if (z.x < -400 || z.x > W + 400) { this.zeplinler.splice(i, 1); }
      }
      // düşen yük
      const f = this.dusen;
      if (f) {
        if (f.durum === 'dus' || f.durum === 'sek') {
          const altOnce = f.y + f.h / 2;
          f.vy += 1150 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vrot * dt;
          const alt = f.y + f.h / 2;
          if (f.durum === 'dus' && altOnce < VAGON_UST && alt >= VAGON_UST && t.gorunur) {
            const sol = t.x + 16, sag = t.x + VAGON_G - 16;
            if (f.x > sol && f.x < sag) {
              if (f.dogru) { this.yerles(f); }
              else {
                f.durum = 'sek'; f.y = VAGON_UST - f.h / 2; f.vy = -560; f.vx = (f.x < t.x + VAGON_G / 2 ? -1 : 1) * 250; f.vrot = (Math.random() < .5 ? -1 : 1) * 7;
                f.cezali = true; this.sarsinti = .25;
                this.olay('sek', f);
              }
            }
          }
          if (this.dusen === f && (f.durum === 'dus' || f.durum === 'sek') && alt >= ZEMIN) {
            this.kir(f.x, ZEMIN);
            this.dusen = null;
            this.olay('yer', f);
          }
        } else if (f.durum === 'uc') { // otomatik teslim
          f.t += dt; const k = Math.min(1, f.t / f.sure), e = k;
          const tx = f.hedefX, ty = VAGON_UST - f.h / 2;
          const mx = (f.x0 + tx) / 2, my = Math.min(f.y0, ty) - 160;
          f.x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * mx + e * e * tx; f.y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * my + e * e * ty;
          f.rot *= .9;
          if (k >= 1) this.yerles(f);
        } else if (f.durum === 'yerles') {
          f.t += dt; const k = Math.min(1, f.t / .55);
          f.x = t.x + f.relx; f.y = lerp(VAGON_UST - f.h / 2, VAGON_UST - f.h / 2 + 22, easeOutBack(k)); f.rot = lerp(f.rot0, 0, k);
          if (k >= 1) { t.yuk = f; this.dusen = null; this.olay('yerlesti', f); }
        }
      }
      if (t.yuk) { t.yuk.x = t.x + t.yuk.relx; }
      // parçacıklar
      for (let i = this.parca.length - 1; i >= 0; i--) {
        const p = this.parca[i]; p.t += dt;
        if (p.g) p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt;
        if (p.tip === 'toz') { p.vx *= .93; p.vy *= .93; }
        if (p.t > p.omur) this.parca.splice(i, 1);
      }
      for (let i = this.konfeti.length - 1; i >= 0; i--) { const p = this.konfeti[i]; p.t += dt; p.ph += dt * 3; p.x += (p.vx + Math.sin(p.ph) * 60) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.y > H + 30) this.konfeti.splice(i, 1); }
      for (let i = this.yazilar.length - 1; i >= 0; i--) { const y = this.yazilar[i]; y.t += dt; if (y.t > 1.4) this.yazilar.splice(i, 1); }
      if (this.pankart) { this.pankart.t += dt; if (this.pankart.t > this.pankart.sure) this.pankart = null; }
    }
    yerles(f) {
      const t = this.tren;
      f.durum = 'yerles'; f.t = 0; f.rot0 = f.rot; f.vx = f.vy = 0;
      f.relx = clamp(f.x - t.x, f.w / 2 + 10, VAGON_G - f.w / 2 - 10);
      f.y = VAGON_UST - f.h / 2;
      t.cevapYazi = f.metin;
      this.yildizPatlat(t.x + f.relx, VAGON_UST - 20, 26);
      this.olay('vagon', f);
    }

    /* ---------------- çizim ---------------- */
    ciz(ctx) {
      ctx.save();
      if (this.sarsinti > 0) ctx.translate(rand(-1, 1) * this.sarsinti * 26, rand(-1, 1) * this.sarsinti * 18);
      this.gokCiz(ctx); this.manzaraCiz(ctx); this.peronCiz(ctx); this.rayCiz(ctx);
      for (const d of this.duman) { const k = d.t / d.omur; ctx.globalAlpha = (1 - k) * .65; ctx.fillStyle = k < .3 ? '#f4f1ee' : '#d9d4d0'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const z of this.zeplinler) this.zeplinCiz(ctx, z);
      if (this.tren.gorunur) this.trenCiz(ctx);
      if (this.dusen) this.kasaCiz(ctx, this.dusen, this.dusen.x, this.dusen.y, this.dusen.rot, this.dusen.otomatik);
      for (const p of this.parca) {
        const k = p.t / p.omur; ctx.globalAlpha = 1 - k;
        if (p.tip === 'yildiz') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.renk; ctx.strokeStyle = '#c98a06'; ctx.lineWidth = 2; yildiz(ctx, 0, 0, p.r, p.r * .45); ctx.fill(); ctx.stroke(); ctx.restore(); }
        else if (p.tip === 'tahta') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#b97a3e'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
        else { ctx.fillStyle = '#d8c7a6'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k), 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      for (const y of this.yazilar) {
        const k = y.t / 1.4; ctx.globalAlpha = 1 - k * k;
        ctx.font = `800 ${y.boy}px ${BASLIK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        const yy = y.y - easeOut(Math.min(1, k * 1.3)) * 80;
        ctx.lineWidth = 12; ctx.strokeStyle = '#2b2140'; ctx.strokeText(y.metin, y.x, yy); ctx.fillStyle = y.renk; ctx.fillText(y.metin, y.x, yy);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      for (const p of this.konfeti) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.ph * 2)); ctx.fillStyle = p.renk; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      if (this.pankart) this.pankartCiz(ctx);
    }
    gokCiz(ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, 760);
      g.addColorStop(0, '#5f86d6'); g.addColorStop(.45, '#a7b8e8'); g.addColorStop(.8, '#f7c6a3'); g.addColorStop(1, '#ffdca1');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 800);
      const gx = 1480, gy = 600;
      const sg = ctx.createRadialGradient(gx, gy, 20, gx, gy, 320); sg.addColorStop(0, 'rgba(255,230,160,.95)'); sg.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(gx, gy, 320, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe39a'; ctx.beginPath(); ctx.arc(gx, gy, 78, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (const b of this.bulut) { ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.s, b.s); ctx.beginPath(); ctx.arc(0, 28, 30, 0, TAU); ctx.arc(38, 12, 42, 0, TAU); ctx.arc(90, 22, 36, 0, TAU); ctx.arc(126, 34, 24, 0, TAU); ctx.rect(0, 28, 126, 30); ctx.fill(); ctx.restore(); }
    }
    katmanX(x, carpan, periyot) { return ((x - this.kaydir * carpan) % periyot + periyot) % periyot - 300; }
    manzaraCiz(ctx) {
      // uzak dağlar
      const per1 = 9 * 520;
      ctx.fillStyle = '#8b83b9';
      ctx.beginPath(); ctx.moveTo(-10, 800);
      for (let k = -1; k <= 1; k++) for (const d of this.dag) { const x = this.katmanX(d.x, .06, per1) + k * per1; ctx.lineTo(x, 610); ctx.lineTo(x + d.w / 2, 610 - d.h); ctx.lineTo(x + d.w, 610); }
      ctx.lineTo(W + 10, 800); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let k = -1; k <= 1; k++) for (const d of this.dag) { if (d.h < 220) continue; const x = this.katmanX(d.x, .06, per1) + k * per1 + d.w / 2, y = 610 - d.h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d.w * .11, y + d.h * .22); ctx.lineTo(x - d.w * .03, y + d.h * .18); ctx.lineTo(x + d.w * .04, y + d.h * .24); ctx.lineTo(x + d.w * .11, y + d.h * .22); ctx.closePath(); ctx.fill(); }
      // tepeler
      const per2 = 14 * 300;
      ctx.fillStyle = '#7fb36a';
      ctx.beginPath(); ctx.moveTo(-10, 900);
      for (let k = -1; k <= 1; k++) for (const d of this.tepe) { const x = this.katmanX(d.x, .2, per2) + k * per2; ctx.quadraticCurveTo(x + d.w / 2, 760 - d.h * 1.6, x + d.w, 760); }
      ctx.lineTo(W + 10, 900); ctx.closePath(); ctx.fill();
      // çayır
      ctx.fillStyle = '#6cad5b'; ctx.fillRect(0, 800, W, 160);
      // ağaçlar
      const per3 = 14 * 160;
      for (let k = -1; k <= 1; k++) for (const a of this.agaclar) {
        const x = this.katmanX(a.x, .55, per3) + k * per3; if (x < -80 || x > W + 80) continue;
        const y = 870, s = a.s;
        ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 6 * s, y - 50 * s, 12 * s, 50 * s);
        if (a.t === 'kavak') { ctx.fillStyle = '#3f8c46'; ctx.beginPath(); ctx.ellipse(x, y - 105 * s, 24 * s, 70 * s, 0, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = '#4a9a4b'; ctx.beginPath(); ctx.arc(x, y - 80 * s, 42 * s, 0, TAU); ctx.arc(x - 30 * s, y - 60 * s, 28 * s, 0, TAU); ctx.arc(x + 30 * s, y - 62 * s, 30 * s, 0, TAU); ctx.fill(); }
      }
      // telgraf direkleri
      const per4 = 560;
      ctx.strokeStyle = '#5a4532'; ctx.lineWidth = 7;
      for (let x = this.katmanX(0, 1, per4) - per4; x < W + per4; x += per4) {
        ctx.beginPath(); ctx.moveTo(x, 905); ctx.lineTo(x, 740); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 26, 752); ctx.lineTo(x + 26, 752); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(60,45,30,.5)'; ctx.lineWidth = 2;
      for (let x = this.katmanX(0, 1, per4) - per4; x < W + per4; x += per4) { ctx.beginPath(); ctx.moveTo(x - 24, 752); ctx.quadraticCurveTo(x + per4 / 2, 782, x + per4 - 24, 752); ctx.stroke(); }
    }
    peronCiz(ctx) {
      const p = this.peron; if (p.x > W + 50 || p.x + PERON_G < -50) return;
      const x = p.x;
      // istasyon binası
      ctx.fillStyle = '#f2dfc2'; ctx.fillRect(x + 140, 760, 340, 140);
      ctx.fillStyle = '#b5523a'; ctx.beginPath(); ctx.moveTo(x + 110, 762); ctx.lineTo(x + 310, 690); ctx.lineTo(x + 510, 762); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a5a3f'; ctx.fillRect(x + 285, 820, 50, 80);
      ctx.fillStyle = '#9fd3ef'; [x + 180, x + 380].forEach(wx => { ctx.fillRect(wx, 800, 60, 46); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(wx, 800, 60, 46); });
      // saat
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 310, 735, 18, 0, TAU); ctx.fill(); ctx.strokeStyle = '#5a4532'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 310, 735); ctx.lineTo(x + 310, 723); ctx.moveTo(x + 310, 735); ctx.lineTo(x + 319, 738); ctx.stroke();
      // tabela
      ctx.fillStyle = '#5a4532'; ctx.fillRect(x + 28, 790, 8, 112); ctx.fillRect(x + 592, 790, 8, 112);
      ctx.fillStyle = '#1f5f8b'; ctx.beginPath(); ctx.roundRect(x - 10, 712, 210, 78, 12); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `800 34px ${BASLIK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${p.no}. İstasyon`, x + 95, 752);
      // peron
      ctx.fillStyle = '#c9b9a3'; ctx.fillRect(x, 900, PERON_G, 40);
      ctx.fillStyle = '#a8977f'; ctx.fillRect(x, 935, PERON_G, 8);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x, 900, PERON_G, 6);
    }
    rayCiz(ctx) {
      ctx.fillStyle = '#b8a27f'; ctx.fillRect(0, RAY + 4, W, 34);
      ctx.fillStyle = '#9c8564';
      for (let x = this.katmanX(0, 1, 48) - 48; x < W + 48; x += 48) ctx.fillRect(x, RAY + 6, 26, 14);
      ctx.fillStyle = '#7f8a96'; ctx.fillRect(0, RAY - 2, W, 8);
      ctx.fillStyle = '#c9d2db'; ctx.fillRect(0, RAY - 2, W, 3);
      const g = ctx.createLinearGradient(0, RAY + 38, 0, H); g.addColorStop(0, '#5f9d4f'); g.addColorStop(1, '#4c8641');
      ctx.fillStyle = g; ctx.fillRect(0, RAY + 38, W, H - RAY);
    }
    teker(ctx, x, y, r, aci, renk) {
      ctx.fillStyle = '#2b2b33'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = renk || '#c94b2f'; ctx.beginPath(); ctx.arc(x, y, r * .78, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2b2b33'; ctx.lineWidth = Math.max(2, r * .1);
      for (let i = 0; i < 8; i++) { const a = aci + i * TAU / 8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .78, y + Math.sin(a) * r * .78); ctx.stroke(); }
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(x, y, r * .2, 0, TAU); ctx.fill();
    }
    trenCiz(ctx) {
      const t = this.tren, x = t.x, R = t.renk, a = t.teker;
      // ---- hedef vagon ----
      const vx = x;
      if (t.yuk) this.kasaCiz(ctx, t.yuk, t.yuk.x, t.yuk.y, 0, false);
      this.teker(ctx, vx + 64, RAY - 26, 26, a, '#6b6f78'); this.teker(ctx, vx + 266, RAY - 26, 26, a + .4, '#6b6f78');
      ctx.fillStyle = '#2e2a33'; ctx.fillRect(vx + 12, RAY - 60, VAGON_G - 24, 18);
      ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.moveTo(vx, VAGON_UST); ctx.lineTo(vx + VAGON_G, VAGON_UST); ctx.lineTo(vx + VAGON_G - 14, RAY - 58); ctx.lineTo(vx + 14, RAY - 58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4628'; ctx.fillRect(vx - 4, VAGON_UST - 8, VAGON_G + 8, 12);
      ctx.fillStyle = '#d9a441'; [vx + 8, vx + VAGON_G - 16].forEach(px => ctx.fillRect(px, VAGON_UST + 6, 8, RAY - 66 - VAGON_UST));
      // soru panosu
      ctx.fillStyle = t.cevapYazi ? '#e6f7e3' : '#fff7e3';
      ctx.beginPath(); ctx.roundRect(vx + 22, VAGON_UST + 14, VAGON_G - 44, RAY - 78 - VAGON_UST - 14, 10); ctx.fill();
      ctx.strokeStyle = t.cevapYazi ? '#2f8f4e' : '#c9a46a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#2b2140'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (t.cevapYazi) {
        ctx.font = `800 20px ${GOVDE}`; ctx.fillStyle = '#2f8f4e'; ctx.fillText('Doğru eşleşme', vx + VAGON_G / 2, VAGON_UST + 40);
        ctx.font = `800 26px ${BASLIK}`; ctx.fillStyle = '#1e4a3f';
        const s = sar(ctx, t.cevapYazi, 270, `800 26px ${BASLIK}`).slice(0, 2);
        s.forEach((l, i) => ctx.fillText(l, vx + VAGON_G / 2, VAGON_UST + 76 + i * 28));
      } else if (t.satir.length) {
        ctx.font = `800 ${t.satirFont}px ${GOVDE}`;
        const lh = t.satirFont + 4, top = VAGON_UST + 14 + (RAY - 92 - VAGON_UST - t.satir.length * lh) / 2 + lh / 2;
        t.satir.forEach((l, i) => ctx.fillText(l, vx + VAGON_G / 2, top + i * lh));
      }
      // bağlantılar
      ctx.fillStyle = '#2e2a33'; ctx.fillRect(vx + VAGON_G, RAY - 52, 20, 8); ctx.fillRect(vx + VAGON_G + 150, RAY - 52, 14, 8);
      // ---- kömür vagonu ----
      const kx = vx + VAGON_G + 20;
      this.teker(ctx, kx + 32, RAY - 22, 22, a, '#6b6f78'); this.teker(ctx, kx + 98, RAY - 22, 22, a + .3, '#6b6f78');
      ctx.fillStyle = R.koyu; ctx.beginPath(); ctx.roundRect(kx, RAY - 150, 130, 100, 8); ctx.fill();
      ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.moveTo(kx + 6, RAY - 150); ctx.quadraticCurveTo(kx + 65, RAY - 190, kx + 124, RAY - 150); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d9a441'; ctx.fillRect(kx, RAY - 112, 130, 6);
      // ---- lokomotif ----
      const lx = kx + 130 + 14;
      // kabin
      ctx.fillStyle = R.govde; ctx.beginPath(); ctx.roundRect(lx, RAY - 236, 96, 182, 8); ctx.fill();
      ctx.fillStyle = R.koyu; ctx.beginPath(); ctx.roundRect(lx - 10, RAY - 248, 116, 18, 6); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.roundRect(lx + 18, RAY - 214, 60, 52, 8); ctx.fill();
      ctx.strokeStyle = R.koyu; ctx.lineWidth = 4; ctx.strokeRect(lx + 18, RAY - 214, 60, 52);
      // makinist
      ctx.fillStyle = '#f0c39b'; ctx.beginPath(); ctx.arc(lx + 50, RAY - 182, 13, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1f3d6b'; ctx.fillRect(lx + 36, RAY - 200, 28, 9); ctx.fillRect(lx + 50, RAY - 195, 18, 4);
      // kazan
      const kg = ctx.createLinearGradient(0, RAY - 190, 0, RAY - 106);
      kg.addColorStop(0, shade(R.govde, .25)); kg.addColorStop(.5, R.govde); kg.addColorStop(1, R.koyu);
      ctx.fillStyle = kg; ctx.beginPath(); ctx.roundRect(lx + 90, RAY - 190, 190, 86, 30); ctx.fill();
      ctx.fillStyle = '#d9a441'; [lx + 140, lx + 200].forEach(bx => ctx.fillRect(bx, RAY - 190, 8, 86));
      // duman kutusu ve ön
      ctx.fillStyle = '#2e2a33'; ctx.beginPath(); ctx.roundRect(lx + 250, RAY - 196, 50, 98, 14); ctx.fill();
      ctx.fillStyle = '#ffe57a'; ctx.beginPath(); ctx.arc(lx + 292, RAY - 168, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,229,122,.25)'; ctx.beginPath(); ctx.moveTo(lx + 300, RAY - 176); ctx.lineTo(lx + 420, RAY - 200); ctx.lineTo(lx + 420, RAY - 136); ctx.lineTo(lx + 300, RAY - 160); ctx.fill();
      // baca
      ctx.fillStyle = '#2e2a33'; ctx.fillRect(lx + 236, RAY - 234, 30, 42);
      ctx.beginPath(); ctx.moveTo(lx + 226, RAY - 246); ctx.lineTo(lx + 276, RAY - 246); ctx.lineTo(lx + 266, RAY - 230); ctx.lineTo(lx + 236, RAY - 230); ctx.closePath(); ctx.fill();
      // buhar kubbesi ve çan
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.ellipse(lx + 176, RAY - 192, 20, 16, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx + 118, RAY - 190); ctx.lineTo(lx + 126, RAY - 210); ctx.lineTo(lx + 134, RAY - 190); ctx.fill();
      // şasi
      ctx.fillStyle = '#2e2a33'; ctx.fillRect(lx, RAY - 80, 300, 22);
      ctx.fillStyle = '#c8372d'; ctx.fillRect(lx + 296, RAY - 74, 8, 30);
      // mahmuz (ön ızgara)
      ctx.fillStyle = '#5b5f68'; ctx.beginPath(); ctx.moveTo(lx + 300, RAY - 60); ctx.lineTo(lx + 342, RAY - 6); ctx.lineTo(lx + 300, RAY - 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2e2a33'; ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(lx + 304 + i * 9, RAY - 54 + i * 12); ctx.lineTo(lx + 304 + i * 9, RAY - 6); ctx.stroke(); }
      // tekerlekler ve biyel kolu
      const tk = [lx + 92, lx + 170, lx + 248];
      tk.forEach((cx, i) => this.teker(ctx, cx, RAY - 38, 38, a + i * .5, '#c94b2f'));
      this.teker(ctx, lx + 30, RAY - 20, 20, a, '#c94b2f');
      const pin = cx => [cx + Math.cos(a) * 20, RAY - 38 + Math.sin(a) * 20];
      const [p1x, p1y] = pin(tk[0]), [p3x, p3y] = pin(tk[2]);
      ctx.strokeStyle = '#c9d2db'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(p3x, p3y); ctx.stroke();
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(p3x, p3y); ctx.lineTo(lx + 296, RAY - 52); ctx.stroke();
      ctx.fillStyle = '#5b5f68'; ctx.beginPath(); ctx.roundRect(lx + 270, RAY - 66, 36, 26, 6); ctx.fill();
      // isim plakası
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.roundRect(lx + 108, RAY - 146, 128, 28, 8); ctx.fill();
      ctx.fillStyle = '#2b2140'; ctx.font = `800 18px ${BASLIK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(R.ad || 'DİN EKSPRESİ', lx + 172, RAY - 131);
    }
    zeplinCiz(ctx, z) {
      const x = z.x, y = z.y + (z.yb || 0), d = z.yon;
      // ipler ve yük
      if (z.yuk || z.ipL > 0) {
        const k = this.kasaKonum(z);
        const w2 = z.yuk ? z.yuk.w / 2 - 12 : 30;
        const ux = k.x + Math.cos(z.aci) * 0, uy = k.y - (z.yuk ? z.yuk.h / 2 : 0);
        ctx.strokeStyle = '#5a4532'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 24, y + 52); ctx.lineTo(ux - w2 * Math.cos(z.aci), uy + w2 * Math.sin(z.aci) + (z.yb ? 0 : 0)); ctx.moveTo(x + 24, y + 52); ctx.lineTo(ux + w2 * Math.cos(z.aci), uy - w2 * Math.sin(z.aci)); ctx.stroke();
      }
      // gövde
      ctx.save(); ctx.translate(x, y); ctx.scale(Math.abs(z.yg) < .08 ? .08 * Math.sign(z.yg || 1) : z.yg, 1);
      // kuyruk yüzgeçleri
      ctx.fillStyle = z.koyu;
      ctx.beginPath(); ctx.moveTo(-88, -10); ctx.lineTo(-138, -48); ctx.lineTo(-128, -6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-88, 10); ctx.lineTo(-138, 48); ctx.lineTo(-128, 6); ctx.closePath(); ctx.fill();
      const g = ctx.createLinearGradient(0, -46, 0, 46); g.addColorStop(0, shade(z.renk, .45)); g.addColorStop(.45, z.renk); g.addColorStop(1, z.koyu);
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 122, 46, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 6;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * 40, 0, 12, 50, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(30, -22, 52, 10, -.08, 0, TAU); ctx.fill();
      ctx.fillStyle = z.koyu; ctx.beginPath(); ctx.ellipse(116, 0, 10, 18, 0, 0, TAU); ctx.fill();
      // gondol
      ctx.fillStyle = '#5a4532'; ctx.beginPath(); ctx.roundRect(-36, 38, 72, 22, 10); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; [-22, -2, 18].forEach(wx => { ctx.beginPath(); ctx.arc(wx, 49, 5, 0, TAU); ctx.fill(); });
      // pervane
      ctx.fillStyle = 'rgba(60,60,70,.75)'; const p = Math.abs(Math.sin(z.pervane)) * 20 + 3;
      ctx.beginPath(); ctx.ellipse(-44, 49, 4, p, 0, 0, TAU); ctx.fill();
      ctx.restore();
      if (z.yuk) { const k = this.kasaKonum(z); this.kasaCiz(ctx, z.yuk, k.x, k.y, k.rot, z.ipucu); }
    }
    kasaCiz(ctx, y, x, yy, rot, parla) {
      ctx.save(); ctx.translate(x, yy); ctx.rotate(rot || 0);
      const w = y.w, h = y.h;
      if (parla) { ctx.save(); ctx.globalAlpha = .45 + .35 * Math.sin(this.T * 7); ctx.fillStyle = '#fff36b'; ctx.beginPath(); ctx.roundRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32, 20); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#c98a4b'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 8); ctx.fill();
      ctx.strokeStyle = '#7a4d24'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(122,77,36,.45)'; ctx.lineWidth = 2;
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2 + i * h / 3); ctx.lineTo(w / 2, -h / 2 + i * h / 3); ctx.stroke(); }
      ctx.fillStyle = '#9a6331'; ctx.fillRect(-w / 2, -h / 2, 12, h); ctx.fillRect(w / 2 - 12, -h / 2, 12, h);
      ctx.fillStyle = '#fff7e3'; ctx.beginPath(); ctx.roundRect(-w / 2 + 16, -h / 2 + 8, w - 32, h - 16, 8); ctx.fill();
      ctx.fillStyle = '#2b2140'; ctx.font = `800 ${y.font}px ${BASLIK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const n = y.satir.length, lh = y.font + 3;
      y.satir.forEach((l, i) => ctx.fillText(l, 0, (i - (n - 1) / 2) * lh + 2));
      ctx.restore();
    }
    pankartCiz(ctx) {
      const p = this.pankart, k = p.t / p.sure;
      const s = easeOutBack(Math.min(1, p.t / .35)), a = k > .8 ? (1 - k) / .2 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 420); ctx.scale(s, s);
      ctx.font = `800 96px ${BASLIK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = 16; ctx.strokeStyle = '#2b2140'; ctx.strokeText(p.ust, 0, 0); ctx.fillStyle = '#ffd166'; ctx.fillText(p.ust, 0, 0);
      if (p.alt) { ctx.font = `800 44px ${BASLIK}`; ctx.lineWidth = 10; ctx.strokeText(p.alt, 0, 78); ctx.fillStyle = '#fff'; ctx.fillText(p.alt, 0, 78); }
      ctx.restore();
    }
  }
  DE.Sahne = { Dunya, W, H, RAY, VAGON_G, VAGON_UST, TREN_G, TREN_RENK };
})();
