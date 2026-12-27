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
