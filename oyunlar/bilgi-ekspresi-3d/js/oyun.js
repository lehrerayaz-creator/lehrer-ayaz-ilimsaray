/* =========================================================================
   DİN EKSPRESİ — Oyun akışı, modlar, puanlama ve arayüz
   ========================================================================= */
(function () {
  'use strict';
  const DE = window.DE;
  const { Dunya, W, H } = DE.Sahne;
  const A = DE.Ayarlar, ayar = A.ayar, Ses = DE.Ses;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const karistir = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const PUAN_DOGRU = 100, PUAN_YANLIS = 25, PUAN_SERI = 50, YANLIS_HAK = 3;
  const TAKIMLAR = [
    { anahtar: 'kirmizi', renk: '#c8372d' }, { anahtar: 'mavi', renk: '#2a62b8' },
    { anahtar: 'yesil', renk: '#2f8f4e' }, { anahtar: 'sari', renk: '#e0a91b' }
  ];
  const MOD_AD = { macera: 'Tek Oyunculu Macera', zaman: 'Zamana Karşı', duello: 'İki Takım Düellosu', turnuva: 'Takım Turnuvası', ogrenme: 'Süresiz Öğrenme' };
  const IKON = {
    muzik: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    efekt: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
  };

  /* ---------- Ölçekleme ---------- */
  const stage = $('stage'), canvas = $('oyun'), ctx = canvas.getContext('2d');
  let rs = 1;
  function sigdir() {
    const vw = innerWidth, vh = innerHeight, o = Math.min(vw / W, vh / H);
    stage.style.transform = `translate(${(vw - W * o) / 2}px,${(vh - H * o) / 2}px) scale(${o})`;
    rs = Math.min(1.25, Math.max(.5, o * (devicePixelRatio || 1)));
    canvas.width = Math.round(W * rs); canvas.height = Math.round(H * rs);
  }
  addEventListener('resize', sigdir); sigdir();

  const dunya = new Dunya();
  Ses.efektAyarla(ayar.efekt); Ses.muzikAyarla(ayar.muzik);

  const G = { ekran: 'menu', mod: null, takimlar: [], sira: 0, soruNo: 0, toplam: 0, istasyon: 1, yanlis: 0, soru: null, havuz: [], kabul: false, sure: 0, yarisKalan: 0, bekleyenGoster: false, oturum: 0, gecmis: [], sonCuf: 0 };

  function toast(m, sn) { const t = $('toast'); t.textContent = m; t.classList.add('goster'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('goster'), (sn || 2.4) * 1000); }
  function serit(tip, baslik, metin, sn) {
    const s = $('serit'); s.className = 'bildirim-serit goster ' + tip;
    $('seritIkon').textContent = tip === 'iyi' ? '✓' : tip === 'kotu' ? '✕' : '!';
    $('seritBaslik').textContent = baslik; $('seritMetin').textContent = metin || '';
    clearTimeout(serit.t); if (sn) serit.t = setTimeout(() => s.classList.remove('goster'), sn * 1000);
  }
  function seritGizle() { $('serit').classList.remove('goster'); }
  function zamanla(sn, fn) { const o = G.oturum; setTimeout(() => { if (o === G.oturum) fn(); }, sn * 1000); }

  /* ---------- Menü ---------- */
  function cipCiz() {
    const z = $('zorlukCip'); z.innerHTML = '';
    Object.entries(A.ZORLUK).forEach(([k, v]) => { const b = document.createElement('button'); b.className = 'cip' + (ayar.zorluk === k ? ' secili' : ''); b.textContent = v.ad; b.onclick = () => { Ses.baslat(); Ses.tik(); ayar.zorluk = k; A.kaydet(); cipCiz(); }; z.appendChild(b); });
    const k = $('konuCip'); k.innerHTML = '';
    [['hepsi', 'Hepsi'], ...Object.entries(A.KONULAR)].forEach(([id, ad]) => {
      const n = A.sorular().filter(q => id === 'hepsi' || q.konu === id).length;
      const b = document.createElement('button'); b.className = 'cip' + (ayar.konu === id ? ' secili' : ''); b.textContent = `${ad} (${n})`;
      b.onclick = () => { Ses.baslat(); Ses.tik(); ayar.konu = id; A.kaydet(); cipCiz(); }; k.appendChild(b);
    });
  }
  document.querySelectorAll('.mod').forEach(b => b.onclick = () => { Ses.baslat(); Ses.tik(); oyunBaslat(b.dataset.mod); });
  $('menuNasil').onclick = () => { Ses.baslat(); Ses.tik(); $('ekranNasil').hidden = false; };
  $('nasilTamam').onclick = () => { Ses.tik(); $('ekranNasil').hidden = true; };
  $('menuOgretmen').onclick = () => { Ses.baslat(); DE.Ogretmen && DE.Ogretmen.ac(); };

  /* menüde arka planda demo: tren gezer, zeplinler örnek yük taşır */
  function demoKur() {
    dunya.faz = 'seyir'; dunya.dusen = null; dunya.tren.gorunur = true; dunya.zeplinler = []; dunya.konfeti = [];
    dunya.zeplinTaban = 70;
    const ornek = karistir(A.sorular().slice()).slice(0, 4);
    dunya.soruKur('Doğru yükü bul, vagona bırak!', ornek.map((q, i) => ({ metin: q.cevap, dogru: false, id: i })), 'tek');
    dunya.tren.x = 980; dunya.seyirBaslat(110);
  }

  /* ---------- Oyun ---------- */
  function havuzHazirla() {
    const l = A.sorular().filter(q => ayar.konu === 'hepsi' || q.konu === ayar.konu);
    return karistir(l.slice());
  }
  function oyunBaslat(mod) {
    const havuz = ['duello','turnuva','zaman'].includes(mod) ? DE.unitDeck(2,60).flat() : havuzHazirla();
    if (havuz.length < 1) { toast('Bu konuda soru yok. Öğretmen panelinden soru ekleyin.'); return; }
    G.oturum++;
    G.mod = mod; G.havuz = havuz; G.kullanilan = 0; G.soruNo = 0; G.istasyon = 1; G.gecmis = [];
    const n = mod === 'duello' ? 2 : mod === 'turnuva' ? ayar.takimSayisi : 1;
    G.takimlar = [];
    for (let i = 0; i < n; i++) {
      const tk = n === 1 ? { anahtar: 'tek', renk: '#2f6f5e' } : TAKIMLAR[i];
      G.takimlar.push({ ad: n === 1 ? 'Puan' : (ayar.takimIsimleri[i] || TAKIMLAR[i].anahtar), anahtar: tk.anahtar, renk: tk.renk, puan: 0, dogru: 0, yanlis: 0, seri: 0, enSeri: 0, iska: 0 });
    }
    G.sira = 0;
    G.toplam = mod === 'zaman' ? Infinity : (n > 1 ? ayar.takimSoru * n : ayar.soruSayisi);
    G.yarisKalan = ayar.yarisSure;
    const z = A.ZORLUK[ayar.zorluk];
    dunya.zeplinTaban = z.zeplin * ayar.zeplinHiz;
    G.trenHiz = z.tren * ayar.trenHiz;
    // ekran
    $('ekranMenu').hidden = true; $('ekranSonuc').hidden = true; $('hud').hidden = false;
    G.ekran = 'oyun'; seritGizle();
    Ses.muzikBaslat();
    // tren ilk istasyona girer
    dunya.zeplinler.forEach(z => z.durum = 'git'); dunya.dusen = null; dunya.tren.yuk = null; dunya.konfeti = [];
    $('bantSoru').textContent = 'Tren ilk istasyona yaklaşıyor…'; $('bantIstasyon').textContent = '1. İstasyon';
    $('bantKonu').textContent = ''; $('bantSira').hidden = true;
    hudGuncelle(); haklarCiz(); sayacGoster();
    dunya.istasyonGecis(1, konuAdi(), G.takimlar[0].anahtar, () => soruAc());
  }
  function konuAdi() { return ayar.konu === 'hepsi' ? 'Günlük Hayat ve Din' : A.KONULAR[ayar.konu]; }
  function aktifTakim() { return G.takimlar[G.sira]; }

  function soruAc() {
    if (G.ekran !== 'oyun') return;
    if (G.kullanilan >= G.havuz.length) { G.havuz = karistir(G.havuz); G.kullanilan = 0; toast('Bütün sorular soruldu, sorular yeniden karıştırıldı.'); }
    const q = G.havuz[G.kullanilan++];
    G.soru = q; G.yanlis = 0; G.bekleyenGoster = false;
    const sec = karistir([{ metin: q.cevap, dogru: true }, ...q.yanlislar.map(m => ({ metin: m, dogru: false }))]).map((s, i) => Object.assign(s, { id: i }));
    const tk = aktifTakim();
    dunya.soruKur(q.soru, sec, tk.anahtar);
    dunya.seyirBaslat(G.trenHiz);
    $('bantIstasyon').textContent = `${G.istasyon}. İstasyon`;
    $('bantKonu').textContent = A.KONULAR[q.konu] || '';
    $('bantSoru').textContent = q.soru;
    const bs = $('bantSira');
    if (G.takimlar.length > 1) { bs.hidden = false; bs.textContent = `Sıra: ${tk.ad}`; bs.style.background = tk.renk; $('soruBant').style.borderColor = tk.renk; }
    else { bs.hidden = true; $('soruBant').style.borderColor = '#fff'; }
    G.sure = (G.mod === 'ogrenme' || G.mod === 'zaman' || !ayar.sure) ? 0 : ayar.sure;
    G.sonSaniye = Math.ceil(G.sure);
    G.kabul = true;
    hudGuncelle(); haklarCiz(); sayacGoster();
    serit('bilgi', 'Doğru yükü taşıyan zeplini seç', 'Hedef vagon altına gelmeden hemen önce dokun: sandık düşerken tren ilerler.', 4);
  }

  /* dokunma / tıklama */
  canvas.addEventListener('pointerdown', e => {
    Ses.baslat();
    if (G.ekran !== 'oyun' || !G.kabul || !$('ogretmen').hidden) return;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H;
    const z = dunya.tikla(px, py);
    if (z) dunya.birak(z);
  });

  dunya.olay = (tip, v) => {
    if (G.ekran !== 'oyun') { return; }
    switch (tip) {
      case 'birak': Ses.birak(); Ses.dusus(); if (!v.dogru) v.kaynak.durum = 'git'; break;
      case 'cufcuf': { const s = performance.now(); if (s - G.sonCuf > 120) { G.sonCuf = s; Ses.cufcuf(v); } break; }
      case 'duduk': Ses.duduk(); break;
      case 'zil': Ses.zil(); break;
      case 'vagon': Ses.vagona(); if (v.otomatik) gosterildi(); else dogruEslesme(v); break;
      case 'sek': Ses.sek(); yanlisEslesme(v, true); break;
      case 'yer':
        Ses.kirilma();
        if (v.dogru) {
          const z = v.kaynak; z.bekleyenYuk = dunya.kasaYap(v.metin, true, v.id); z.yukT = 1.4;
          aktifTakim().iska++;
          serit('bilgi', 'Iskaladın!', 'Doğru yükü seçtin ama vagon altında değildi. Zeplin yeni sandık indiriyor.', 3);
          dunya.yaziUcur(v.x, 900, 'Iska!', '#ffd166', 54);
        } else if (!v.cezali) yanlisEslesme(v, false);
        if (G.bekleyenGoster) { G.bekleyenGoster = false; zamanla(.3, dogruyuGoster); }
        break;
    }
  };

  function dogruEslesme(f) {
    if (!G.kabul && !G.soru) return;
    G.kabul = false;
    const tk = aktifTakim();
    tk.dogru++; tk.seri++; tk.enSeri = Math.max(tk.enSeri, tk.seri);
    let kazanc = PUAN_DOGRU; tk.puan += PUAN_DOGRU;
    const vx = dunya.tren.x + f.relx;
    dunya.yaziUcur(vx, 700, `+${PUAN_DOGRU}`, '#7cf29a', 66);
    if (tk.seri % 3 === 0) { tk.puan += PUAN_SERI; kazanc += PUAN_SERI; zamanla(.5, () => { Ses.bonus(); dunya.yaziUcur(vx, 610, `Seri +${PUAN_SERI}`, '#ffd166', 56); }); }
    Ses.dogru(); dunya.konfetiYagdir(120);
    G.gecmis.push({ soru: G.soru, sonuc: 'dogru', takim: G.sira });
    serit('iyi', `Doğru eşleşme! +${kazanc}`, `${G.soru.cevap}: ${G.soru.aciklama}`, 0);
    hudGuncelle();
    zamanla(2.2, sonraki);
  }
  function yanlisEslesme(f, vagonaCarpti) {
    if (!G.soru || G.ekran !== 'oyun') return;
    const tk = aktifTakim();
    tk.yanlis++; tk.seri = 0; tk.puan = Math.max(0, tk.puan - PUAN_YANLIS);
    G.yanlis++;
    Ses.yanlis();
    dunya.yaziUcur(f.x, vagonaCarpti ? 690 : 900, `−${PUAN_YANLIS}`, '#ff6b6b', 60);
    $('soruBant').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-12px)' }, { transform: 'translateX(12px)' }, { transform: 'translateX(0)' }], { duration: 320 });
    hudGuncelle(); haklarCiz();
    const kalan = YANLIS_HAK - G.yanlis;
    if (kalan <= 0) { G.kabul = false; G.gecmis.push({ soru: G.soru, sonuc: 'yanlis', takim: G.sira }); serit('kotu', '3 yanlış hak bitti', `Doğru cevap: ${G.soru.cevap}. ${G.soru.aciklama}`, 0); zamanla(1.2, dogruyuGoster); return; }
    if (G.mod === 'ogrenme') { dunya.ipucu(true); serit('kotu', `"${f.metin}" bu soruya uymuyor (−${PUAN_YANLIS})`, `Parlayan sandığı dene. ${G.soru.aciklama}`, 0); }
    else serit('kotu', `Yanlış yük: "${f.metin}" (−${PUAN_YANLIS})`, `Bu soruda ${kalan} yanlış hakkın kaldı.`, 4);
  }
  /* 3 yanlıştan ya da süre bitince: doğru yük gösterilir, puan verilmez */
  function dogruyuGoster() {
    if (G.ekran !== 'oyun') return;
    if (dunya.dusen) { G.bekleyenGoster = true; return; }
    aktifTakim().seri = 0;
    if (!dunya.otomatikTeslim()) {
      dunya.ipucu(true); dunya.tren.cevapYazi = G.soru.cevap;
      zamanla(2.6, sonraki);
    }
  }
  function gosterildi() { zamanla(2.2, sonraki); }

  function sonraki() {
    if (G.ekran !== 'oyun') return;
    G.soruNo++; G.istasyon++; G.yanlis = 0;
    dunya.ipucu(false);
    if (G.soruNo >= G.toplam) { bitir(); return; }
    if (G.takimlar.length > 1) G.sira = (G.sira + 1) % G.takimlar.length;
    seritGizle(); hudGuncelle(); haklarCiz(); sayacGoster();
    $('bantSoru').textContent = 'Sıradaki istasyona gidiliyor…';
    dunya.istasyonGecis(G.istasyon, konuAdi(), aktifTakim().anahtar, () => soruAc());
  }

  function bitir(sureBitti) {
    G.kabul = false; G.ekran = 'sonuc'; G.oturum++;
    $('hud').hidden = true; seritGizle();
    dunya.zeplinler.forEach(z => z.durum = 'git');
    Ses.muzikDuzey(true);
    const tak = G.takimlar.slice().sort((a, b) => b.puan - a.puan || b.dogru - a.dogru);
    const tek = G.takimlar.length === 1, t0 = G.takimlar[0];
    const yildiz = n => [0, 1, 2].map(i => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2 6.1 20.5l1.4-6.6-5-4.5 6.6-.7z" fill="${i < n ? '#ffd166' : '#eee8f4'}" stroke="${i < n ? '#c98a06' : '#d6cde3'}" stroke-width="1.4"/></svg>`).join('');
    const kupa = '<svg viewBox="0 0 64 64"><path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="#ffd166" stroke="#c98a06" stroke-width="2.5"/><path d="M18 12H9a9 9 0 0 0 10 13M46 12h9a9 9 0 0 1-10 13" stroke="#c98a06" stroke-width="3"/><path d="M28 36h8v9h-8z" fill="#e8b33a"/><rect x="20" y="45" width="24" height="9" rx="2" fill="#7a4b12"/><path d="M32 13l2.5 5 5.5.6-4 3.8 1.1 5.4L32 25l-5 2.8 1-5.4-4-3.8 5.6-.6z" fill="#fff"/></svg>';
    let baslik, alt, n;
    if (tek) {
      const oran = t0.dogru / Math.max(1, G.soruNo);
      n = G.mod === 'zaman' ? (t0.dogru >= 10 ? 3 : t0.dogru >= 5 ? 2 : 1) : (oran >= .8 ? 3 : oran >= .5 ? 2 : 1);
      baslik = G.mod === 'zaman' ? (sureBitti ? 'Süre doldu!' : 'Yarış bitti!') : (n === 3 ? 'Harika yolculuk!' : n === 2 ? 'Güzel yolculuk!' : 'Yolculuk tamamlandı');
      alt = G.mod === 'zaman' ? `${t0.dogru} istasyona ulaştın, ${t0.puan} puan topladın.` : `${G.soruNo} sorudan ${t0.dogru} tanesini doğru eşleştirdin. Puanın: ${t0.puan}`;
      $('sonucTablo').innerHTML = `<tr><th>Doğru</th><th>Yanlış yük</th><th>Iska</th><th>En uzun seri</th><th class="sayi">Puan</th></tr><tr class="ilk"><td>${t0.dogru}</td><td>${t0.yanlis}</td><td>${t0.iska}</td><td>${t0.enSeri}</td><td class="sayi"><b>${t0.puan}</b></td></tr>`;
      $('sonucKupa').innerHTML = n === 3 ? kupa : '';
    } else {
      const ilk = tak[0], es = tak.filter(t => t.puan === ilk.puan && t.dogru === ilk.dogru);
      baslik = es.length > 1 ? 'Berabere!' : (G.mod === 'turnuva' ? `Şampiyon: ${ilk.ad}` : `${ilk.ad} kazandı!`);
      alt = es.length > 1 ? `${es.map(t => t.ad).join(' ve ')} eşit puanla bitirdi.` : `${G.soruNo} istasyonluk yarış tamamlandı.`;
      n = 3;
      $('sonucTablo').innerHTML = '<tr><th></th><th>Takım</th><th class="sayi">Doğru</th><th class="sayi">Yanlış yük</th><th class="sayi">Iska</th><th class="sayi">Puan</th></tr>' +
        tak.map((t, i) => `<tr class="${i === 0 ? 'ilk' : ''}"><td>${i + 1}.</td><td><span class="renk" style="background:${t.renk}"></span>${esc(t.ad)}</td><td class="sayi">${t.dogru}</td><td class="sayi">${t.yanlis}</td><td class="sayi">${t.iska}</td><td class="sayi"><b>${t.puan}</b></td></tr>`).join('');
      $('sonucKupa').innerHTML = kupa;
    }
    $('sonucBaslik').textContent = baslik; $('sonucAlt').textContent = alt; $('sonucYildiz').innerHTML = yildiz(n);
    $('ekranSonuc').hidden = false;
    if (window.Sampiyon) tek ? Sampiyon.bitir({ ham: 1000 * t0.dogru / Math.max(10, G.soruNo), dogru: t0.dogru, yanlis: t0.yanlis }) : Sampiyon.grup(tak.map(t => ({ ad: t.ad, puan: t.puan, dogru: t.dogru, yanlis: t.yanlis })));
    dunya.konfetiYagdir(260);
    if (n >= 2) Ses.kazanan(); else Ses.bitti();
    if (sureBitti) Ses.sureBitti();
  }
  $('sonucTekrar').onclick = () => { Ses.tik(); oyunBaslat(G.mod); };
  $('sonucMenu').onclick = () => { Ses.tik(); menuyeDon(); };

  function menuyeDon() {
    G.oturum++; G.ekran = 'menu'; G.kabul = false;
    $('hud').hidden = true; $('ekranSonuc').hidden = true; $('ekranMenu').hidden = false; seritGizle();
    Ses.muzikDuzey(true);
    cipCiz(); demoKur();
  }

  /* ---------- HUD ---------- */
  function hudGuncelle() {
    const p = $('puanlar'); p.innerHTML = '';
    G.takimlar.forEach((t, i) => {
      const d = document.createElement('div'); d.className = 'puan-kart' + (G.takimlar.length > 1 && i === G.sira ? ' aktif' : '');
      const seri = t.seri >= 2 ? `<span class="seri">Seri ×${t.seri}</span>` : '';
      d.innerHTML = `<i class="renk" style="background:${t.renk}"></i><div style="flex:1;min-width:0"><div class="ad">${esc(t.ad)}</div>${G.takimlar.length === 1 ? `<div class="alt">${MOD_AD[G.mod]}</div>` : ''}${seri}</div><div class="deger">${t.puan}</div>`;
      p.appendChild(d);
    });
    if (G.takimlar.length === 1) {
      const d = document.createElement('div'); d.className = 'puan-kart';
      d.innerHTML = `<div style="flex:1"><div class="alt">${G.mod === 'zaman' ? 'Ulaşılan istasyon' : 'Soru'}</div></div><div class="deger" style="font-size:32px">${G.mod === 'zaman' ? G.takimlar[0].dogru : Math.min(G.soruNo + 1, G.toplam) + '/' + G.toplam}</div>`;
      p.appendChild(d);
    }
  }
  function haklarCiz() {
    const h = $('haklar'); h.innerHTML = '';
    for (let i = 0; i < YANLIS_HAK; i++) { const e = document.createElement('i'); if (i < G.yanlis) e.className = 'gitti'; h.appendChild(e); }
    h.setAttribute('aria-label', `${YANLIS_HAK - G.yanlis} yanlış hakkı kaldı`);
  }
  function sayacGoster() {
    const zaman = G.mod === 'zaman';
    $('sayac').hidden = !(zaman || G.sure > 0);
    sayacCiz(zaman ? G.yarisKalan : G.sure, zaman ? ayar.yarisSure : ayar.sure);
  }
  function sayacCiz(kalan, toplam) {
    $('sayacSayi').textContent = Math.max(0, Math.ceil(kalan));
    $('sayacYay').setAttribute('stroke-dashoffset', (270.2 * (1 - Math.max(0, kalan) / Math.max(1, toplam))).toFixed(1));
    $('sayac').classList.toggle('az', kalan <= 5);
  }
  function sesIkonlari() {
    $('dugmeMuzik').innerHTML = IKON.muzik; $('dugmeMuzik').classList.toggle('kapali', !ayar.muzik); $('dugmeMuzik').title = ayar.muzik ? 'Müziği kapat' : 'Müziği aç';
    $('dugmeEfekt').innerHTML = IKON.efekt; $('dugmeEfekt').classList.toggle('kapali', !ayar.efekt); $('dugmeEfekt').title = ayar.efekt ? 'Ses efektlerini kapat' : 'Ses efektlerini aç';
  }
  sesIkonlari();
  $('dugmeMuzik').onclick = () => { ayar.muzik = !ayar.muzik; A.kaydet(); Ses.muzikAyarla(ayar.muzik); sesIkonlari(); };
  $('dugmeEfekt').onclick = () => { ayar.efekt = !ayar.efekt; A.kaydet(); Ses.efektAyarla(ayar.efekt); sesIkonlari(); Ses.tik(); };
  $('dugmeTam').onclick = tamEkran;
  $('dugmeOgretmen').onclick = () => DE.Ogretmen && DE.Ogretmen.ac();
  $('dugmeMenu').onclick = () => { $('onay').hidden = false; };
  $('onayEvet').onclick = () => { $('onay').hidden = true; Ses.tik(); menuyeDon(); };
  $('onayHayir').onclick = () => { $('onay').hidden = true; Ses.tik(); };
  function tamEkran() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Tam ekran açılamadı. F11 tuşunu deneyin.')); } catch (e) { toast('Tam ekran açılamadı. F11 tuşunu deneyin.'); } }
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; if (e.key === 'f' || e.key === 'F') tamEkran(); });

  /* ---------- Döngü ---------- */
  function duraklat() { return !$('ogretmen').hidden || !$('onay').hidden; }
  function sureGuncelle(dt) {
    if (G.ekran !== 'oyun') return;
    if (G.mod === 'zaman') {
      if (G.kabul) G.yarisKalan -= dt;   // istasyon geçişlerinde süre durur sayacCiz(G.yarisKalan, ayar.yarisSure);
      const s = Math.ceil(G.yarisKalan); if (s < (G.sonYaris || 1e9)) { G.sonYaris = s; if (s <= 5 && s > 0) Ses.uyari(); }
      if (G.yarisKalan <= 0) { bitir(true); }
      return;
    }
    if (G.kabul && G.sure > 0) {
      G.sure -= dt; sayacCiz(G.sure, ayar.sure);
      const s = Math.ceil(G.sure); if (s < G.sonSaniye) { G.sonSaniye = s; if (s <= 5 && s > 0) Ses.uyari(); }
      if (G.sure <= 0) {
        G.sure = 0;
        if (dunya.dusen) return;   // havadaki sandığın sonucu beklenir
        G.kabul = false; G.sure = 0; Ses.sureBitti(); aktifTakim().seri = 0;
        G.gecmis.push({ soru: G.soru, sonuc: 'sure', takim: G.sira });
        serit('kotu', 'Süre doldu', `Doğru cevap: ${G.soru.cevap}. ${G.soru.aciklama}`, 0);
        zamanla(.6, dogruyuGoster);
      }
    }
  }
  let son = performance.now();
  function dongu(n) {
    const dt = Math.min(.05, (n - son) / 1000); son = n;
    if (!$('astra').hidden) { requestAnimationFrame(dongu); return; }
    try {
      if (!duraklat()) { sureGuncelle(dt); dunya.guncelle(dt); }
      ctx.setTransform(rs, 0, 0, rs, 0, 0); dunya.ciz(ctx);
    } catch (e) { console.error(e); }
    requestAnimationFrame(dongu);
  }
  cipCiz(); demoKur();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (G.ekran === 'menu') demoKur(); });
  requestAnimationFrame(dongu);

  DE.Oyun = { G, dunya, toast, cipCiz, sesIkonlari, havuzHazirla, karistir, esc, tamEkran, PUAN_DOGRU, TAKIMLAR, test: { oyunBaslat, menuyeDon, bitir } };
})();
