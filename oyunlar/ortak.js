/* Oyun sayfalarına "İlimsaray Kitabına Dön" düğmesi ekler; oyunu kapatmaması için 12 sn sonra gizlenir. */
(function(){
  if (window.top !== window) return;
  function ekle(){
    var a = document.createElement('a');
    var kok = (document.querySelector('script[src*="ortak.js"]') || {}).src || '/oyunlar/ortak.js';
    a.href = new URL('../casebook.html', kok).href;
    a.textContent = '← İlimsaray Kitabına Dön';
    a.tabIndex = -1;
    a.id = 'ilimsaray-don';
    a.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483000;padding:9px 14px;border-radius:999px;background:rgba(28,15,7,.82);border:1px solid rgba(201,164,106,.6);color:#f7efe4;text-decoration:none;font:700 12px/1 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .5s';
    document.body.appendChild(a);
    setTimeout(function(){ a.style.opacity = '0'; a.style.pointerEvents = 'none'; }, 12000);
  }
  if (document.body) ekle(); else document.addEventListener('DOMContentLoaded', ekle);
})();
/* Sunucu yoğunken (429/503) bir dosya inmezse oyun yarım açılır: açılışın ilk 10 saniyesinde sayfayı en çok 4 kez yeniler. */
(function(){
  var ad = 'ilimsaray-yenile:' + location.pathname, son = Date.now() + 10000;
  function bak(){
    var eksik = performance.getEntriesByType('resource').some(function(k){ return (k.responseStatus === 429 || k.responseStatus === 503) && k.name.indexOf('/oyun/veri/') < 0 && !/yengec-istilasi-3d\/.*\.bin$/.test(k.name); }); /* İstanbul Kartalları ve Yengeç İstilası veri dosyalarını kendisi yeniden dener */
    try {
      var n = +sessionStorage.getItem(ad) || 0;
      if (eksik && n < 4) { sessionStorage.setItem(ad, n + 1); setTimeout(function(){ location.reload(); }, 1000 * (n + 1)); return; }
      if (Date.now() < son) setTimeout(bak, 1000); else sessionStorage.removeItem(ad);
    } catch (e) {}
  }
  if (document.readyState === 'complete') bak(); else addEventListener('load', bak);
})();
/* Şampiyonlar: oyuncu girişi ve puan kaydı (bütün oyunlarda ortak modül) */
(function(){
  if (window.top !== window) return;
  var s = document.createElement('script');
  s.src = new URL('sampiyon.js', document.currentScript ? document.currentScript.src : location.origin + '/oyunlar/ortak.js').href;
  document.head.appendChild(s);
})();
