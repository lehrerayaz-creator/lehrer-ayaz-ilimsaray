/*
 * Saha kenarı panoları: ayet ve hadis havuzundan (DK.PanoIcerik, js/veri/pano-ayet-hadis.js) içerik dağıtımı ve
 * bir panonun 2D tuvale çizimi. 3D sahne (sahne3d.js) panoları tek bir doku atlasına, 2D yedek görünüm (cizim.js)
 * ve 2D penaltı sahnesi (penalti.js) doğrudan ekrana bu çizimle basar.
 *
 * Kurallar:
 *  - Metin kaynaktaki hâliyle yazılır; yatay sıkıştırma (fillText maxWidth) yapılmaz. Metin tek satırda, büyük
 *    yazılır; panolar uzun olduğu için havuzdaki her metin en az bir pano türüne tek satır sığar. Dağıtım her
 *    panoya tek satır sığan metni seçer; yalnızca hiçbiri kalmazsa iki satıra bölünür.
 *  - En dar pano (uzak orta pano, 13 m) yalnızca tek satır ve tam boy yazı alır: kısa metin ya da içeriğin doğrulanmış
 *    kısa biçimi (it.kisa, tam metnin kesintisiz parçası; panoda "bölüm" notuyla). Telefonda bu pano küçülmez.
 *  - Kaynak satırı ana metnin altında, ondan küçük ama aynı yüksek kontrastla yazılır. Parça kullanıldıysa
 *    "mealinden bir bölüm" / "hadisten bir bölüm" eklenir.
 *  - İçerik maç başında dağıtılır; ikinci devrede (devre arasında) yeni içerik seçilir. Yanıp sönme ve kayan yazı yoktur.
 *  - Aynı dağıtımda bir içerik iki panoda yer almaz; ikinci yarıda ilk yarıdakiler kullanılmaz.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var FONT = '"Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif';
  var RENK = {
    ayet: { zemin: '#0a4429', zemin2: '#0f5a37', etiket: '#f2c230', etiketYazi: '#14210f', yazi: '#ffffff', kaynak: '#ffe39a', cizgi: '#f2c230' },
    hadis: { zemin: '#0d2a62', zemin2: '#143a82', etiket: '#ffffff', etiketYazi: '#0d2a62', yazi: '#ffffff', kaynak: '#ffe39a', cizgi: '#8fb4ff' }
  };
  // yazı boyları (pano yüksekliğine oranla)
  // tek satır 0,44'ten (dar panoda) 0,36'ya kadar küçülebilir; sığmazsa iki satır 0,30…0,245
  var TEK = 0.44, TEK_ALT = 0.36, IKI_UST = 0.30, IKI_ALT = 0.245, KAYNAK = 0.17;

  var P = DK.Panolar = { secim: [], ilkYari: [], surum: 0, FONT: FONT };

  P.havuz = function () { return DK.PanoIcerik || []; };

  P.kaynakSatiri = function (it) {
    return it.kaynak + (it.bolum ? (it.tur === 'ayet' ? ' · mealinden bir bölüm' : ' · hadisten bir bölüm') : '');
  };

  var olcTuval = null;
  function olcer() {
    if (!olcTuval) olcTuval = (root.document ? root.document.createElement('canvas') : null);
    return olcTuval ? olcTuval.getContext('2d') : null;
  }

  /* İki satıra en dengeli bölme (en uzun satırı en kısa yapan kelime sınırı) */
  function ikiyeBol(g, metin) {
    var k = metin.split(' '), en = null;
    for (var i = 1; i < k.length; i++) {
      var a = k.slice(0, i).join(' '), b = k.slice(i).join(' ');
      var w = Math.max(g.measureText(a).width, g.measureText(b).width);
      if (!en || w < en.w) en = { s: [a, b], w: w };
    }
    return en || { s: [metin], w: g.measureText(metin).width };
  }

  /* Bir panonun iç yerleşimi (birim: piksel). w × h panonun tamamı. Etiket + metin bir grup olarak ortalanır. */
  var onbellek = {}, onbellekN = 0;
  P.yerlesim = function (g, it, w, h) {
    var key = it.id + '|' + Math.round(w) + '|' + Math.round(h);
    if (onbellek[key]) return onbellek[key];
    if (++onbellekN > 400) { onbellek = {}; onbellekN = 0; }
    return (onbellek[key] = yerlesimHesap(g, it, w, h));
  };
  function yerlesimHesap(g, it, w, h) {
    var etiketW = h * 0.95, ara = h * 0.28, kenar = h * 0.25;
    var alan = w - etiketW - ara - 2 * kenar;
    var ks = Math.round(h * KAYNAK);
    g.font = '600 ' + ks + 'px ' + FONT;
    var kaynakW = g.measureText(P.kaynakSatiri(it)).width;
    var fs, satir = null, metinW;
    for (fs = Math.round(h * TEK); fs >= Math.round(h * TEK_ALT); fs--) {
      g.font = '700 ' + fs + 'px ' + FONT;
      metinW = g.measureText(it.metin).width;
      if (metinW <= alan) { satir = [it.metin]; break; }
    }
    if (!satir) {
      for (fs = Math.round(h * IKI_UST); fs >= Math.round(h * IKI_ALT); fs--) {
        g.font = '700 ' + fs + 'px ' + FONT;
        var b = ikiyeBol(g, it.metin);
        if (b.w <= alan) { satir = b.s; metinW = b.w; break; }
      }
    }
    var icW = Math.max(metinW || 0, kaynakW);
    var grupW = Math.min(w - 2 * kenar, etiketW + ara + icW);
    return { sigdi: !!satir && kaynakW <= alan, tekSatir: !!satir && satir.length === 1, tamBoy: !!satir && satir.length === 1 && fs === Math.round(h * TEK), satir: satir, fs: fs, ks: ks,
      etiketW: etiketW, ara: ara, gx: (w - grupW) / 2, icW: icW, alan: alan, kaynakW: kaynakW };
  }

  /* Metin bu oranlı (en/boy) bir panoya kurallara uygun sığar mı? kip 2: tek satır tam boy, 1: tek satır, 0: iki satır da olur */
  P.sigar = function (it, oran, kip) {
    var g = olcer(); if (!g) return it.metin.length <= oran * (kip ? 3.2 : 5.5);
    var L = P.yerlesim(g, it, 200 * oran, 200);
    return L.sigdi && (!kip || L.tekSatir) && (kip !== 2 || L.tamBoy);
  };

  /* Panoyu çizer: (x, y) sol üst, w × h boyut (piksel). hiza: 0 ortala, −1 sola, +1 sağa yasla (kenardan bir pano boyu içeride) */
  P.ciz = function (g, it, x, y, w, h, hiza) {
    var r = RENK[it.tur] || RENK.ayet;
    var L = P.yerlesim(g, it, w, h);
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    var gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, r.zemin2); gr.addColorStop(1, r.zemin);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    // üst ve alt ince renk şeridi
    var sh = Math.max(1, h * 0.045);
    g.fillStyle = r.cizgi; g.fillRect(x, y, w, sh); g.fillRect(x, y + h - sh, w, sh);
    // etiket bloğu (metnin hemen solunda)
    var grupW = L.etiketW + L.ara + L.icW, ic = h * 1.0;
    var ex = x + (hiza < 0 ? Math.min(L.gx, ic) : hiza > 0 ? Math.max(L.gx, w - ic - grupW) : L.gx);
    g.fillStyle = r.etiket; g.fillRect(ex, y, L.etiketW, h);
    g.fillStyle = r.etiketYazi; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 ' + Math.round(h * 0.2) + 'px ' + FONT;
    var em = ex + L.etiketW / 2;
    if (it.tur === 'ayet') { g.fillText('ÂYET', em, y + h * 0.37); g.fillText('MEALİ', em, y + h * 0.64); }
    else g.fillText('HADİS', em, y + h * 0.51);
    // ana metin
    var cx = ex + L.etiketW + L.ara + L.icW / 2;
    var satir = L.satir, fs = L.fs;
    if (!satir) {   // güvenlik: hiçbir boyda sığmadıysa en küçük boyda iki satır (dağıtım bunu önler)
      fs = Math.round(h * IKI_ALT); g.font = '700 ' + fs + 'px ' + FONT; satir = ikiyeBol(g, it.metin).s;
    }
    g.fillStyle = r.yazi;
    g.font = '700 ' + fs + 'px ' + FONT;
    if (satir.length === 1) g.fillText(satir[0], cx, y + h * 0.41);
    else { g.fillText(satir[0], cx, y + h * 0.24); g.fillText(satir[1], cx, y + h * 0.55); }
    // kaynak satırı
    g.font = '600 ' + L.ks + 'px ' + FONT;
    g.fillStyle = r.kaynak;
    g.fillText(P.kaynakSatiri(it), cx, y + h * (satir.length === 1 ? 0.78 : 0.83));
    g.restore();
    return L;
  };

  function karistir(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /*
   * İçerik dağıtımı. oranlar: her panonun en/boy oranı (aynı sıra). yari: 0 = maç başı, 1 = ikinci yarı.
   * Dönüş: her panoya bir içerik; aynı dağıtımda tekrar yok. İkinci yarıda ilk yarıdakiler mümkünse kullanılmaz.
   * Komşu panolarda ayet ve hadis sırayla gelir. Önce en dar panolar doldurulur; her panoya önce tek satır sığan,
   * yoksa iki satır sığan, o da yoksa en kısa metin verilir. En dar panoya sığan kısa metinler geniş panolara verilmez.
   */
  /* Kısa biçim (it.kisa): tam metnin doğrulanmış, kesintisiz parçası; yalnızca dar panoda, tam metin oraya tam boyda
     sığmadığında kullanılır. Panoda her zaman "bölüm" notuyla yazılır. ana: asıl içeriğin kimliği (tekrar denetimi). */
  var kisaOnbellek = {};
  P.kisaBicim = function (it) {
    if (!it.kisa) return null;
    return kisaOnbellek[it.id] || (kisaOnbellek[it.id] = { id: it.id + '~k', ana: it.id, tur: it.tur, konu: it.konu, metin: it.kisa, bolum: true, kisaBicim: true, kaynak: it.kaynak });
  };
  P.anaKimlik = function (it) { return it.ana || it.id; };
  /* Bu panoya konacak biçim: tam metin uygunsa o; dar panoda tam boy sığmıyorsa ve kısa biçim tam boy sığıyorsa kısa biçim */
  function bicim(it, oran, kip, dar) {
    if (P.sigar(it, oran, kip)) return it;
    var k = dar ? P.kisaBicim(it) : null;
    return k && P.sigar(k, oran, 2) ? k : null;
  }

  P.dagit = function (oranlar, yari, rnd) {
    rnd = rnd || Math.random;
    var hv = P.havuz().slice();
    if (!hv.length) return [];
    var haric = yari ? P.ilkYari : [];
    var aday = hv.filter(function (it) { return haric.indexOf(it.id) < 0; });
    if (aday.length < oranlar.length) aday = hv.slice();
    var tur = { ayet: karistir(aday.filter(function (x) { return x.tur === 'ayet'; }), rnd),
      hadis: karistir(aday.filter(function (x) { return x.tur === 'hadis'; }), rnd) };
    var sira = oranlar.map(function (o, i) { return i; }).sort(function (a, b) { return oranlar[a] - oranlar[b]; });
    var sonuc = new Array(oranlar.length), kul = {};
    // En dar panoya (uzak orta pano) tek satır ve TAM BOY sığan metinler (ya da kısa biçimleri) ayrılır: geniş panolara
    // ancak başka seçenek kalmazsa verilir. Dar panoda metin küçülmez ve iki satıra bölünmez; tam boy seçenek varsa
    // yalnızca o kullanılır (ikinci yarıda ilk yarıdakiler hariç, gerekirse havuzun tamamından).
    var dar = Math.min.apply(null, oranlar), kisa = {};
    hv.forEach(function (it) { if (bicim(it, dar, 2, true)) kisa[it.id] = 1; });
    function bul(L, oran, kip, ayir, darPano) {
      for (var j = 0; j < L.length; j++) {
        if (kul[L[j].id] || (ayir && kisa[L[j].id])) continue;
        var b = bicim(L[j], oran, kip, darPano);
        if (b) return b;
      }
      return null;
    }
    for (var k = 0; k < sira.length; k++) {
      var i = sira[k], o = oranlar[i];
      var once = (i % 2 === 0) ? ['ayet', 'hadis'] : ['hadis', 'ayet'];
      var sec = null;
      var genis = o > dar * 1.15;
      if (!genis) sec = bul(tur[once[0]], o, 2, false, true) || bul(tur[once[1]], o, 2, false, true) || bul(hv, o, 2, false, true);
      for (var kip = 2; kip >= 0 && !sec; kip--) {
        if (genis && kip > 0) sec = bul(tur[once[0]], o, kip, true) || bul(tur[once[1]], o, kip, true);
        sec = sec || bul(tur[once[0]], o, kip, false, !genis) || bul(tur[once[1]], o, kip, false, !genis) || (kip === 0 ? bul(hv, o, 0, false, !genis) : null);
      }
      if (!sec) sec = hv.filter(function (x) { return !kul[x.id]; }).sort(function (a, b) { return a.metin.length - b.metin.length; })[0] || hv[0];
      kul[P.anaKimlik(sec)] = 1; sonuc[i] = sec;
    }
    if (!yari) P.ilkYari = sonuc.map(P.anaKimlik);
    P.secim = sonuc; P.surum++;
    return sonuc;
  };
})(typeof window !== 'undefined' ? window : globalThis);
