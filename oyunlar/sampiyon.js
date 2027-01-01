/* İlimsaray Şampiyonları — bütün oyunların ortak modülü.
   Yeni oyun eklemek: 1) sayfaya ../ortak.js ekle (bu dosyayı kendisi yükler)  2) sp/oyunlar.ts listesine oyunu yaz
   3) oyun bitince çağır:  window.Sampiyon && Sampiyon.bitir({ham:850, dogru:8, yanlis:2})
   İki kişilik: Sampiyon.bitir([{ham:..},{ham:..}])   Grup: Sampiyon.grup([{ad:'1. Grup',puan:120}, ...]) */
(function(){
  if (window.Sampiyon) return;
  var YOL = (location.pathname.match(/\/oyunlar\/([^/]+)\//) || [])[1] || '';
  var GRUP = ['buyuk-risk','buyuk-risk-klasik','fikih-arenasi','fikih-yarismasi','hadis-tamamlama'];
  var IKILI = ['bereket-bahcesi','bilgi-arenasi','bilgi-futbolu','bilgi-kulesi','cuval-yarisi','dkab-turbo-pro','istanbul-kartallari-3d','kelime-kasifleri','pervane-son-hat','yengec-istilasi-3d'];
  var KOK = new URL('../', (document.currentScript && document.currentScript.src) || location.href).href;
  var API = new URL('/wp-json/spacepress/v1/actions/', KOK).href;
  var A = 'ilimsaray-oyuncu', LISTE = 'ilimsaray-oyuncular', KATILMA = 'ilimsaray-katilma', KUYRUK = 'ilimsaray-kuyruk';
  function oku(d, k, y){ try { var v = JSON.parse(d.getItem(k)); return v === null ? y : v; } catch (e) { return y; } }
  function yaz(d, k, v){ try { if (v === null) d.removeItem(k); else d.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function rast(n){ var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }

  /* ---------- Oyuncu ---------- */
  // Ortak cihazda yalnız sekme belleğine (sessionStorage) yazılır; sekme kapanınca silinir.
  function oyuncu(no){ return oku(sessionStorage, A + (no > 1 ? no : ''), null) || (no > 1 ? null : oku(localStorage, A, null)); }
  function oyuncuYaz(no, p, kalici){ yaz(sessionStorage, A + (no > 1 ? no : ''), p); if (!(no > 1) && (kalici || !p)) yaz(localStorage, A, p); }
  function guncelle(p){ [[sessionStorage, A], [sessionStorage, A + 2], [sessionStorage, A + 3], [sessionStorage, A + 4], [localStorage, A]].forEach(function(x){ var o = oku(x[0], x[1], null); if (o && o.kimlik === p.kimlik) yaz(x[0], x[1], p); });
    var L = oku(localStorage, LISTE, []), i = L.findIndex(function(o){ return o.kimlik === p.kimlik; }); if (i >= 0) { L[i] = p; yaz(localStorage, LISTE, L); } }
  function buyut(s){ return s.trim().replace(/\s+/g, ' ').split(/([ -])/).map(function(w){ return w ? w[0].toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr') : w; }).join(''); }
  function gorunen(p){ return p.gorunen || p.ad + ' ' + p.soyad[0] + '.'; }
  var ESLE = {'ı':'i','ş':'s','ğ':'g','ü':'u','ö':'o','ç':'c','â':'a','î':'i','û':'u','0':'o','1':'i','3':'e','4':'a','5':'s','@':'a','$':'s'};
  // Son denetim sunucudadır (sp/ortak.ts); buradaki kısa liste yalnız öğrenciyi baştan uyarır.
  var KOTU = /(^|[^a-z])(am|aq|amk|mk|oc|sik|got|pic|mal|it|pust|ibne|bok|kaka|sex|asd|qwe|test|admin|salak|aptal|gerizekali|esek|kopek|domuz|seytan|allah)([^a-z]|$)|amcik|amina|orospu|siktir|sikim|sikis|yarrak|yarak|pezevenk|kahpe|kaltak|fahise|gavat|serefsiz|porno|fuck|bitch|penis|vajina/;
  function kotu(s){ return KOTU.test(s.toLocaleLowerCase('tr').replace(/./g, function(h){ return ESLE[h] || h; })); }

  /* ---------- Sunucu ve çevrimdışı kuyruk ---------- */
  var jeton = null, jetonZamani = 0, baslangic = Date.now(), gonderiliyor = false;
  function cagir(ad, v){ return fetch(API + ad, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(v), keepalive:true}).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) { var e = new Error(j.detail || 'Sunucu hatası'); e.durum = r.status; e.kod = j.code; throw e; } return j.data; }); }); }
  function jetonAl(){ jeton = null; var t = Date.now(); baslangic = t; if (!YOL || oku(sessionStorage, KATILMA, 0)) return; cagir('sampiyonBaslat', {oyun:YOL}).then(function(d){ if (baslangic === t) { jeton = d.jeton; jetonZamani = t; } }).catch(function(){}); }
  function kuyruklar(){ return [sessionStorage, localStorage]; }
  function kuyrugaEkle(v, kalici){ var d = kalici ? localStorage : sessionStorage, q = oku(d, KUYRUK, []); q = q.filter(function(x){ return !v.ara || x.ara !== v.ara; }); q.push(v); yaz(d, KUYRUK, q.slice(-60)); }
  function kuyruktanSil(id){ kuyruklar().forEach(function(d){ yaz(d, KUYRUK, oku(d, KUYRUK, []).filter(function(x){ return x.gonderim !== id; })); }); }
  function bekleyen(){ var s = []; kuyruklar().forEach(function(d){ s = s.concat(oku(d, KUYRUK, [])); }); return s.filter(function(x){ return !x.ara || x.ara !== araAnahtari; }); }
  function gonder(){
    if (gonderiliyor || navigator.onLine === false) return;
    var v = bekleyen()[0]; if (!v) return;
    gonderiliyor = true;
    var g = {}; ['gonderim','jeton','yer','oyun','mod','tur','kimlik','anahtar','ad','soyad','ham','dogru','yanlis','sure'].forEach(function(k){ if (v[k] !== undefined && v[k] !== null) g[k] = v[k]; });
    cagir('sampiyonGonder', g).then(function(d){
      gonderiliyor = false; kuyruktanSil(v.gonderim);
      if (!d.tekrar && v.tur !== 'grup') { guncelle({kimlik:v.kimlik, anahtar:v.anahtar, ad:v.ad, soyad:v.soyad, kod:d.kod, gorunen:d.gorunen, rozetler:d.rozetler}); sonucGoster(v, d); }
      gonder();
    }).catch(function(e){
      gonderiliyor = false;
      if (e.durum >= 400 && e.durum < 500 && e.durum !== 429 && e.durum !== 408) { // düzelmeyecek kayıt kuyrukta bekletilmez
        kuyruktanSil(v.gonderim);
        if (e.kod === 'ad_uygunsuz' || e.kod === 'ad_gecersiz') { oyuncuYaz(v.yer, null); pencere(v.yer, e.message); }
        gonder();
      }
    });
  }
  addEventListener('online', function(){ if (!jeton) jetonAl(); gonder(); });
  setInterval(gonder, 20000);

  /* ---------- Oyunların çağırdığı işlevler ---------- */
  var araAnahtari = null, araSon = null;
  function kayit(v, no, p){ var o = {gonderim:rast(16), jeton:jeton || '', yer:no, oyun:YOL, mod:v.mod || 'tek', kimlik:p.kimlik, anahtar:p.anahtar, ad:p.ad, soyad:p.soyad,
      ham:Math.max(0, Math.round(+v.ham || 0)), dogru:Math.max(0, Math.round(+v.dogru || 0)), yanlis:Math.max(0, Math.round(+v.yanlis || 0)), sure:Math.round(v.sure || (Date.now() - baslangic) / 1000)}; return o; }
  function bitir(v){
    var L = Array.isArray(v) ? v : [v], ikili = L.length > 1;
    if (araSon) kuyruktanSil(araSon.gonderim); // kesin sonuç geldi, ara kayıt gereksiz
    araAnahtari = null; araSon = null;
    if (oku(sessionStorage, KATILMA, 0) || !YOL) { jetonAl(); return; }
    var j = jeton, b = baslangic, kalici = !!oku(localStorage, A, null);
    (function sirala(i){
      if (i >= L.length || i > 3) { jetonAl(); gonder(); return; }
      var p = oyuncu(i + 1);
      if (!p) { pencere(i + 1, '', function(ok){ if (ok) sirala(i); else sirala(i + 1); }); return; }
      if (ikili) L[i].mod = 'ikili';
      var k = kayit(L[i], i + 1, p); k.jeton = j || ''; if (!L[i].sure) k.sure = Math.round((Date.now() - b) / 1000);
      kuyrugaEkle(k, kalici); sirala(i + 1);
    })(0);
  }
  /* Belirli bir sonu olmayan oyunlar: o ana kadarki başarı saklanır, sayfadan çıkınca tek sonuç olarak gönderilir. */
  function ara(v){
    var p = oyuncu(1); if (!p || oku(sessionStorage, KATILMA, 0)) return;
    if (!araAnahtari) araAnahtari = rast(6);
    var eski = araSon; araSon = kayit(v, 1, p); araSon.ara = araAnahtari; if (eski) { araSon.gonderim = eski.gonderim; araSon.jeton = eski.jeton || araSon.jeton; } kuyrugaEkle(araSon, !!oku(localStorage, A, null));
  }
  function araBitir(){ if (!araAnahtari) return; araAnahtari = null; araSon = null; gonder(); jetonAl(); }
  addEventListener('pagehide', araBitir);
  document.addEventListener('visibilitychange', function(){ if (document.hidden) araBitir(); });

  /* ---------- Pencereler (oyunların biçiminden etkilenmesin diye gölge ağaçta) ---------- */
  var ev, kok, acik = false, sonra = null;
  var CSS = ':host{all:initial}*{box-sizing:border-box;margin:0}' +
    '.ort{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(18,9,3,.72);font-family:"Open Sans",system-ui,"Segoe UI",sans-serif;overflow:auto;animation:gir .3s}' +
    '.kart{width:min(470px,100%);margin:auto;background:linear-gradient(#fbf3e2,#f3e5c9);color:#2c1d12;border-radius:16px;border:2px solid #c9a46a;box-shadow:0 24px 70px rgba(0,0,0,.6),inset 0 0 0 5px rgba(201,164,106,.22);padding:24px 26px 20px;text-align:center}' +
    '.kupa{width:58px;height:58px;display:block;margin:0 auto 6px}h2{font:900 27px/1.15 "Source Serif 4",Georgia,serif;color:#4a2a10}.alt{font-size:15px;color:#7a4b22;font-weight:700;margin:6px 0 16px}' +
    'label{display:block;text-align:left;font-size:13px;font-weight:800;color:#5b4331;margin:10px 0 4px}input[type=text]{width:100%;font:600 18px/1.2 "Open Sans",system-ui,sans-serif;padding:12px 13px;border-radius:10px;border:2px solid #cdb188;background:#fffdf8;color:#2c1d12;outline:none}input[type=text]:focus{border-color:#b5792c;box-shadow:0 0 0 3px rgba(201,164,106,.35)}' +
    '.sec{display:flex;gap:9px;align-items:center;margin-top:13px;font-size:13.5px;font-weight:600;color:#5b4331;text-align:left;cursor:pointer}.sec input{width:20px;height:20px;accent-color:#b5792c;flex:none}' +
    '.ana{width:100%;margin-top:16px;padding:15px;border:0;border-radius:12px;background:linear-gradient(#edc06a,#c4852e);color:#2a1504;font:900 18px/1 "Open Sans",system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;box-shadow:0 7px 18px rgba(120,70,15,.35)}.ana:hover{filter:brightness(1.06)}' +
    '.ikinci{margin-top:10px;padding:10px 14px;border-radius:10px;border:1.5px solid #c9a46a;background:transparent;color:#6f431e;font:700 13.5px/1.2 "Open Sans",system-ui,sans-serif;cursor:pointer}.iki{display:flex;gap:10px}.iki button{flex:1}' +
    '.bilgi{margin-top:13px;font-size:12px;line-height:1.5;color:#70543b}.hata{margin-top:10px;font-size:13.5px;font-weight:700;color:#a3261a;min-height:1.2em}' +
    '.hap{position:fixed;left:10px;bottom:54px;z-index:2147483000;display:flex;gap:8px;align-items:center;padding:8px 8px 8px 13px;border-radius:999px;background:rgba(28,15,7,.86);border:1px solid rgba(201,164,106,.6);color:#f7efe4;font:700 12px/1 system-ui,sans-serif;transition:opacity .5s}.hap button{border:0;border-radius:999px;padding:7px 10px;background:#c9a46a;color:#2a1504;font:800 11.5px/1 system-ui,sans-serif;cursor:pointer}' +
    '.son{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483500;width:min(430px,94vw);padding:15px 18px;border-radius:15px;background:linear-gradient(#4a2a16,#2a170b);border:2px solid #c9a46a;color:#f9efdf;text-align:center;font:600 14px/1.45 "Open Sans",system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.55);animation:in .5s cubic-bezier(.2,1.3,.4,1)}' +
    '.son b{display:block;font:900 20px/1.2 "Source Serif 4",Georgia,serif;color:#ffd98a}.son .p{font-size:16px;margin:3px 0}.son a,.son button{display:inline-block;margin:9px 4px 0;padding:8px 13px;border-radius:999px;border:1px solid #c9a46a;background:transparent;color:#ffe2ab;font:700 12.5px/1 system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
    '.par{position:absolute;top:50%;left:50%;width:9px;height:9px;border-radius:2px;animation:sac 1.5s ease-out forwards}.tac{font-size:30px;display:inline-block;animation:tac 1.3s ease-in-out infinite}' +
    '.gr{display:flex;gap:8px;align-items:center;margin-top:8px}.gr span{flex:none;min-width:74px;text-align:right;font-weight:800;color:#8a5628}' +
    '@keyframes gir{from{opacity:0}}@keyframes in{from{transform:translate(-50%,-130%)}}@keyframes sac{to{transform:translate(var(--x),var(--y)) rotate(500deg);opacity:0}}@keyframes tac{50%{transform:translateY(-5px) rotate(5deg)}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}@media(max-height:520px){.kart{padding:12px 20px}.kupa{display:none}.alt{margin:2px 0 6px}.cift{display:flex;gap:12px}.cift>div{flex:1}}';
  var KUPA = '<svg class="kupa" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="#ffd166" stroke="#a66a12" stroke-width="2.5"/><path d="M18 12H9a9 9 0 0 0 10 13M46 12h9a9 9 0 0 1-10 13" fill="none" stroke="#a66a12" stroke-width="3"/><path d="M28 36h8v9h-8z" fill="#e8b33a"/><rect x="20" y="45" width="24" height="9" rx="2" fill="#7a4b12"/><path d="M32 12l2.5 5 5.5.6-4 3.8 1.1 5.4L32 24l-5 2.8 1-5.4-4-3.8 5.6-.6z" fill="#fff"/></svg>';
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function hazirla(){
    if (ev) { var yer = document.fullscreenElement && document.fullscreenElement !== document.documentElement && !/CANVAS|VIDEO/.test(document.fullscreenElement.tagName) ? document.fullscreenElement : document.body; if (ev.parentNode !== yer) yer.appendChild(ev); return; }
    ev = document.createElement('div'); ev.id = 'ilimsaray-sampiyon'; kok = ev.attachShadow({mode:'open'}); kok.innerHTML = '<style>' + CSS + '</style><div id="s"></div><div id="h"></div><div id="p"></div>';
    // Penceredeki dokunuş ve tuşlar oyuna geçmesin
    ['pointerdown','pointerup','pointermove','mousedown','mouseup','click','touchstart','touchend','touchmove','wheel','contextmenu'].forEach(function(t){ ev.addEventListener(t, function(e){ e.stopPropagation(); }, {passive:true}); });
    document.body.appendChild(ev);
  }
  ['keydown','keyup','keypress'].forEach(function(t){ addEventListener(t, function(e){ if (!acik) return; e.stopImmediatePropagation(); if (t === 'keydown' && e.key === 'Enter') { var b = kok.querySelector('#p .ana'); if (b && !(kok.activeElement && kok.activeElement.tagName === 'BUTTON')) { e.preventDefault(); b.click(); } } }, true); });
  function kapat(ok){ acik = false; kok.getElementById('p').innerHTML = ''; var f = sonra; sonra = null; if (f) f(ok); hap(); }

  function pencere(no, hata, bitince){
    hazirla(); acik = true; sonra = bitince || null;
    if (document.pointerLockElement) document.exitPointerLock();
    var P = kok.getElementById('p'), iki = no > 1;
    P.innerHTML = '<div class="ort" role="dialog" aria-modal="true" aria-labelledby="b"><div class="kart">' + KUPA +
      '<h2 id="b">' + (iki ? no + '. Oyuncu, Hoş Geldin!' : "İlimsaray'a Hoş Geldin!") + '</h2><p class="alt">Adını yaz, bilgini göster, zirveye yüksel!</p>' +
      '<div class="cift"><div><label for="ad">Adı</label><input type="text" id="ad" maxlength="30" autocomplete="off" autocapitalize="words" spellcheck="false"></div><div><label for="soyad">Soyadı</label><input type="text" id="soyad" maxlength="30" autocomplete="off" autocapitalize="words" spellcheck="false"></div></div>' +
      (iki ? '' : '<label class="sec"><input type="checkbox" id="ortak"><span>Bu ortak bir cihaz (okul, akıllı tahta): adımı burada saklama</span></label>' + (IKILI.indexOf(YOL) >= 0 ? '<label class="sec"><input type="checkbox" id="cift"><span>2 kişi oynayacağız (ikinci oyuncunun adı da sorulur)</span></label>' : '')) +
      '<div class="hata" role="alert">' + esc(hata || '') + '</div><button class="ana" type="button">OYUNA BAŞLA</button><button class="ikinci" type="button" id="katilma">' + (iki ? no + '. oyuncuyu kaydetme' : 'Sıralamaya katılmadan oyna') + '</button>' +
      '<p class="bilgi">Puanın Şampiyonlar tablosunda <b>“Ahmet Y.”</b> biçiminde görünür. Tam adını yalnız öğretmenin görür. Kaydını istediğin zaman sildirebilirsin.</p></div></div>';
    var ad = P.querySelector('#ad'), soyad = P.querySelector('#soyad'), h = P.querySelector('.hata');
    setTimeout(function(){ if (!('ontouchstart' in window)) ad.focus(); }, 60);
    P.querySelector('#katilma').onclick = function(){ if (!iki) yaz(sessionStorage, KATILMA, 1); kapat(false); };
    P.querySelector('.ana').onclick = function(){
      var a = buyut(ad.value), s = buyut(soyad.value), HARF = /^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû'’ -]{2,30}$/;
      if (!HARF.test(a)) { h.textContent = 'Lütfen adını yaz (yalnız harf).'; ad.focus(); return; }
      if (!HARF.test(s)) { h.textContent = 'Lütfen soyadını yaz (yalnız harf).'; soyad.focus(); return; }
      if (kotu(a + ' ' + s)) { h.textContent = 'Lütfen gerçek adını yaz.'; return; }
      var ortak = iki ? !oku(localStorage, A, null) : P.querySelector('#ortak').checked;
      var esit = oku(localStorage, LISTE, []).filter(function(x){ return x.ad === a && x.soyad === s; });
      for (var n = 1; n < no; n++) { var d = oyuncu(n); if (d) esit = esit.filter(function(x){ return x.kimlik !== d.kimlik; }); }
      if (esit.length && !ortak) return sor(P, esit[esit.length - 1], function(eski){ bitti(eski || yeni(a, s)); });
      bitti(yeni(a, s));
      function bitti(p){
        yaz(sessionStorage, KATILMA, null); oyuncuYaz(no, p, !ortak);
        if (!iki && ortak) yaz(localStorage, A, null);
        if (!ortak && !esit.some(function(x){ return x.kimlik === p.kimlik; })) yaz(localStorage, LISTE, oku(localStorage, LISTE, []).concat(p).slice(-40));
        if (!jeton) jetonAl(); var c = P.querySelector('#cift'), ikinci = c && c.checked && !sonra; kapat(true); if (ikinci) { oyuncuYaz(2, null); pencere(2); }
      }
    };
  }
  function yeni(a, s){ return {kimlik:rast(16), anahtar:rast(24), ad:a, soyad:s}; }
  /* Aynı adla ikinci kez girilince birleştirme kendiliğinden yapılmaz; öğrenciye sorulur. */
  function sor(P, eski, geri){
    var k = P.querySelector('.kart'); k.innerHTML = KUPA + '<h2>' + esc(eski.ad + ' ' + eski.soyad) + '</h2><p class="alt">Bu cihazda bu adla daha önce oynanmış. O sen misin?</p><button class="ana" type="button">Evet, benim</button><button class="ikinci" type="button">Hayır, adaşıyım (yeni kayıt aç)</button>';
    k.querySelector('.ana').onclick = function(){ geri(eski); }; k.querySelector('.ikinci').onclick = function(){ geri(null); };
  }
  function hap(){
    hazirla(); var H = kok.getElementById('h'), p = oyuncu(1), yok = oku(sessionStorage, KATILMA, 0); if (GRUP.indexOf(YOL) >= 0 || (!p && !yok)) { H.innerHTML = ''; return; }
    H.innerHTML = '<div class="hap"><span>' + (p && !yok ? '🏆 ' + esc(gorunen(p)) : 'Sıralama kapalı') + '</span><button type="button">Oyuncu Değiştir</button></div>';
    H.querySelector('button').onclick = function(){ degistir(); };
    var e = H.firstChild; setTimeout(function(){ e.style.opacity = 0; e.style.pointerEvents = 'none'; }, 12000);
  }
  function degistir(){ yaz(sessionStorage, KATILMA, null); [1, 2, 3, 4].forEach(function(n){ oyuncuYaz(n, null); }); pencere(1); }

  var ROZET = {ilk:'🌱 İlk Adım', avci:'⭐ Bilgi Avcısı', kusursuz:'🎯 Kusursuz Başarı', rekor:'🔥 Rekor Kıran', gun:'🥇 Günün Şampiyonu', hafta:'👑 Haftanın Sultanı', usta:'💎 İlim Ustası', efsane:'🏆 İlimsaray Efsanesi'};
  var sonuclar = [], sonucT = 0;
  function sonucGoster(v, d){ sonuclar.push([v, d]); if (sonuclar.length === 1) siradaki(); }
  function siradaki(){
    hazirla(); var S = kok.getElementById('s'), x = sonuclar[0]; clearTimeout(sonucT); if (!x) { S.innerHTML = ''; return; }
    var d = x[1], bas = d.durum === 'inceleme' ? 'Puanın alındı' : d.rekor === 'oyun' ? 'YENİ OYUN REKORU!' : d.rekor === 'kisisel' ? 'Yeni kişisel rekor!' : 'Puanın kaydedildi';
    S.innerHTML = '<div class="son" role="status">' + (d.rekor ? '<span class="tac">👑</span>' : '') + '<b>' + bas + '</b><div class="p">' + esc(d.gorunen) + ' · <strong>' + d.puan + '</strong> / 1000</div>' +
      (d.durum === 'inceleme' ? '<div>Öğretmen onayından sonra sıralamaya girecek.</div>' : '<div>Bu oyundaki sıran: <strong>' + d.sira + '.</strong> · Genel puanın: <strong>' + d.genel + '</strong></div>') +
      (d.yeniRozet ? '<div>Yeni rozet: ' + d.yeniRozet.split(',').map(function(r){ return ROZET[r] || ''; }).join(' · ') + '</div>' : '') +
      '<a href="' + KOK + 'index.html?oyun=' + YOL + '#sampiyonlar" target="_blank" rel="noopener">Sıralamayı Gör</a><button type="button">Kapat</button></div>';
    if (d.rekor) for (var i = 0; i < 26; i++) { var c = document.createElement('i'); c.className = 'par'; c.style.cssText = '--x:' + Math.round(Math.cos(i * .7) * (90 + i * 6)) + 'px;--y:' + Math.round(Math.sin(i * .9) * 70 + 90) + 'px;background:' + ['#ffd166','#ef6f6c','#5ec2b7','#fff3d6'][i % 4]; S.firstChild.appendChild(c); }
    var gec = function(){ sonuclar.shift(); siradaki(); }; S.querySelector('button').onclick = gec; sonucT = setTimeout(gec, sonuclar.length > 1 ? 5000 : 10000);
  }
  /* Grup yarışması: adlar kişisel veri içermesin diye kaydetmeden önce gösterilir. */
  function grup(L){
    L = L.filter(function(x){ return x.puan > 0; }).slice(0, 8); if (!L.length || acik) return; hazirla(); acik = true;
    var P = kok.getElementById('p'), j = jeton; P.innerHTML = '<div class="ort" role="dialog" aria-modal="true"><div class="kart">' + KUPA + '<h2>Grup Puanları</h2><p class="alt">Gruplar tablosuna kaydedilsin mi?</p>' +
      L.map(function(x, i){ return '<div class="gr"><input type="text" maxlength="30" aria-label="Grup adı" data-i="' + i + '" value="' + esc(x.ad || (i + 1) + '. Grup') + '"><span>' + Math.round(x.puan) + ' puan</span></div>'; }).join('') +
      '<div class="hata" role="alert"></div><button class="ana" type="button">KAYDET</button><button class="ikinci" type="button">Kaydetme</button><p class="bilgi">Öğrenci adı yerine grup veya sınıf adı yaz (ör. 9-A Yıldızlar).</p></div></div>';
    P.querySelector('.ikinci').onclick = function(){ kapat(false); jetonAl(); };
    P.querySelector('.ana').onclick = function(){
      var ad = Array.from(P.querySelectorAll('[data-i]'), function(e){ return e.value.trim(); });
      if (ad.some(function(a){ return !a || kotu(a); })) { P.querySelector('.hata').textContent = 'Lütfen uygun grup adları yaz.'; return; }
      var K = oku(localStorage, 'ilimsaray-gruplar', {});
      ad.forEach(function(a, i){ var n = a.toLocaleLowerCase('tr'), p = K[n] || (K[n] = {kimlik:rast(16), anahtar:rast(24)}); p.ad = a; p.soyad = undefined; var k = kayit({ham:L[i].puan, dogru:L[i].dogru, yanlis:L[i].yanlis}, i + 1, p); k.tur = 'grup'; k.mod = 'grup'; k.jeton = j || ''; kuyrugaEkle(k, true); });
      yaz(localStorage, 'ilimsaray-gruplar', K); kapat(true); jetonAl(); gonder();
    };
  }
  /* Unity ve Godot oyunları kayıtlarını tarayıcı veritabanında dosya olarak tutar; değişince haber verir. */
  function dosyaIzle(db, desen, islev){
    var son = {}, tarandi = false; // ilk taramadan sonra oluşan dosya boş kayıttan başlamış sayılır
    function bak(){
      Promise.resolve(indexedDB.databases ? indexedDB.databases() : []).then(function(L){
        if (!L.some(function(x){ return x.name === db; })) { tarandi = true; return; }
        var r = indexedDB.open(db); r.onsuccess = function(){
          var d = r.result; if (!d.objectStoreNames.contains('FILE_DATA')) { d.close(); return; }
          var c = d.transaction('FILE_DATA').objectStore('FILE_DATA').openCursor();
          c.onsuccess = function(){ var i = c.result; if (!i) { tarandi = true; d.close(); return; }
            if (desen.test(i.key) && i.value && i.value.contents) { try { var t = new TextDecoder().decode(i.value.contents); if (son[i.key] !== t) { var e = son[i.key]; son[i.key] = t; islev(JSON.parse(t), e === undefined ? (tarandi ? {} : null) : JSON.parse(e), i.key); } } catch (x) {} }
            i.continue(); };
          c.onerror = function(){ d.close(); };
        };
      }).catch(function(){});
    }
    bak(); setInterval(bak, 3000);
  }
  function kaydimiSil(){ var p = oyuncu(1); if (!p) return Promise.resolve(false); return cagir('sampiyonKaydimiSil', {kimlik:p.kimlik, anahtar:p.anahtar}).then(function(d){ if (!d.bitti) return kaydimiSil();
    kuyruklar().forEach(function(q){ yaz(q, KUYRUK, oku(q, KUYRUK, []).filter(function(x){ return x.kimlik !== p.kimlik; })); }); yaz(localStorage, LISTE, oku(localStorage, LISTE, []).filter(function(x){ return x.kimlik !== p.kimlik; })); oyuncuYaz(1, null); return true; }); }

  window.Sampiyon = {bitir:bitir, ara:ara, araBitir:araBitir, grup:grup, dosyaIzle:dosyaIzle, degistir:degistir, kaydimiSil:kaydimiSil, oyuncu:function(no){ var p = oyuncu(no || 1); return p && {ad:p.ad, soyad:p.soyad, gorunen:gorunen(p), kod:p.kod || '', rozetler:p.rozetler || ''}; }, basla:jetonAl, ROZET:ROZET, _bekleyen:bekleyen};
  function ac(){ jetonAl(); gonder(); if (YOL && GRUP.indexOf(YOL) < 0) { if (oyuncu(1) || oku(sessionStorage, KATILMA, 0)) hap(); else pencere(1); } }
  if (document.body) ac(); else document.addEventListener('DOMContentLoaded', ac);
})();
