/* Yengeç İstilası 3D web yükleyicisi: paketleri gerçek bayt yüzdesiyle indirir, ekran kartı programlarını
   indirme sürerken arka planda derletir, sonra Godot motorunu başlatır. Bölüm / savaşçı paketleri oyun istedikçe iner. */
(function(){
'use strict';
var B=window.YENGEC_BILGI,LS=null;try{LS=window.localStorage;}catch(e){}
var $=function(i){return document.getElementById(i);};
/* Bu oyunda alan ışığı ve ışık haritası yok: gölgelendiriciden çıkarılınca derleme yaklaşık 9 kat hızlanır, görüntü değişmez */
var WP=window.WebGL2RenderingContext&&WebGL2RenderingContext.prototype;
if(WP){var ss=WP.shaderSource;WP.shaderSource=function(s,t){
  t=ekle(t);
  return ss.call(this,s,t);};}
function ekle(t){
  if(/#define BASE_PASS/.test(t.slice(0,600))&&!/#define DISABLE_LIGHT_AREA/.test(t.slice(0,1200)))t=t.replace('#define BASE_PASS','#define BASE_PASS\n#define DISABLE_LIGHT_AREA\n#define DISABLE_LIGHTMAP');
  /* Parçacık türbülansı 36 satır içi gürültü çağrısı yerine aynı matematikle döngüde: 27 sn'lik derleme kısalır */
  return t.replace(/vec3 m_x0=m_noise_3x\([\s\S]*?return normalize\(vec3\(m_x, m_y, m_z\)\);/,DONGU);
}
var DONGU='vec3 m_top=vec3(0.0);uint m_adet=18u+(random_seed==4294967295u?1u:0u);\nfor(uint m_i=0u;m_i<m_adet;m_i++){uint m_e=m_i/6u,m_k=m_i%3u;float m_isr=((m_i/3u)%2u==0u)?-1.0:1.0;\nvec3 m_ek=vec3(m_e==0u?1.0:0.0,m_e==1u?1.0:0.0,m_e==2u?1.0:0.0);\nfloat m_g=m_noise(m_p+vec4(m_ek*(m_epsilon*m_isr),m_k==0u?0.0:(m_k==1u?1.0:-1.0)*(1.73205077648163*2048.33325195312)));\nm_top+=m_isr*cross(m_ek,vec3(m_k==0u?m_g:0.0,m_k==1u?m_g:0.0,m_k==2u?m_g:0.0));}\nreturn normalize(m_top);';

/* ---- indirme ---- */
var bekle=function(ms){return new Promise(function(r){setTimeout(r,ms);});},asil=window.fetch.bind(window),IS={},P=window.YengecPaket={hata:false};
function indir(ad){
  if(IS[ad])return IS[ad].soz;
  var b=B.paket[ad],i=IS[ad]={inen:0,toplam:b.boy,durum:'',veri:null};
  i.soz=(async function(){
    var parcalar=[];
    for(var n=0;n<b.dosya.length;n++)for(var d=0;;d++){
      var once=i.inen,l=[];
      try{
        var r=await asil(b.dosya[n]);if(!r.ok)throw Error(r.status);
        var o=r.body.getReader();
        for(;;){var x=await o.read();if(x.done)break;l.push(x.value);i.inen+=x.value.length;P.hata=false;}
        if(i.inen-once!==b.parca[n])throw Error('eksik');
        parcalar=parcalar.concat(l);break;
      }catch(e){i.inen=once;P.hata=true;if(d>=B.deneme&&!P.basladi)throw Error('İnternet bağlantısı kurulamadı.');await bekle(Math.min(1500*(d+1),10000));}
    }
    i.veri=new Uint8Array(await new Response(new Blob(parcalar).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return i;
  })();
  return i.soz;
}
P.liste=function(a){return (B.liste[a]||[]).join(',');};
P.iste=function(ad){indir(ad).catch(function(){});};
P.durum=function(ad){
  var i=IS[ad];if(!i)return '0';
  if(i.durum==='ok')return 'ok';
  if(i.veri){motor.copyToFS('/'+ad+'.pck',i.veri);i.veri=null;i.durum='ok';return 'ok';}
  return String(Math.min(.99,i.inen/i.toplam));
};
P.kaydet=function(bolum,secim){try{LS.setItem('yengecBolum',bolum);LS.setItem('yengecSecim',secim);}catch(e){}};

/* ---- ekran kartı programlarını arka planda derletme ----
   Tarayıcının program önbelleği küçük: motorun sırası izlenir, hep en çok ONDE kadar program önden hazırlanır. */
var ONDE=45,golgeVeri=null,G={n:0,oran:0,bas:0,bitti:true};
if(WP){
  var as=WP.attachShader,lp=WP.linkProgram,s2=WP.shaderSource;
  WP.shaderSource=function(h,t){if(G.yer&&this.canvas.id==='canvas')h._k=G.kno.get(ekle(t));return s2.call(this,h,t);};
  WP.attachShader=function(p,h){if(h._k!==undefined)(p._k=p._k||[]).push(h._k);return as.call(this,p,h);};
  WP.linkProgram=function(p){if(p._k&&G.yer){var y=G.yer.get(p._k.slice().sort().join());if(y!==undefined&&!G.alinan[y]){G.alinan[y]=true;G.biten++;}}return lp.call(this,p);};
}
P.golge=function(n){
  if(G.n===n)return G;
  if(G.kapat)G.kapat();
  var g=G={n:n,oran:0,bas:performance.now(),biten:0,alinan:[],tamam:[],bitti:false};
  (async function(){
    if(!B.paket.golge)throw 0;
    if(!golgeVeri)golgeVeri=indir('golge').then(function(i){return JSON.parse(new TextDecoder().decode(i.veri));});
    var v=await golgeVeri,no=v.b[n]||[],c=document.createElement('canvas').getContext('webgl2',{antialias:false}),u=c&&c.getExtension('KHR_parallel_shader_compile');
    if(!u||!no.length)throw 0;
    /* önbellek anahtarı etkin eklentilere bağlı: motorun (Emscripten) açtıklarının aynısını aç */
    B.eklenti.forEach(function(e){c.getExtension(e);});
    var kaynak=function(k){return v.k[k].map(function(s){return v.s[s];}).join('\n');},yer=new Map(),kno=new Map();
    no.forEach(function(x,i){var p=v.p[x];yer.set([p[0],p[1]].sort().join(),i);[p[0],p[1]].forEach(function(k){kno.set(ekle(kaynak(k)),k);});});
    g.kno=kno;g.yer=yer;
    var agir=0,q=[],sira=0,ilk=Math.min(ONDE,no.length);
    var z=setInterval(function(){
      if(c.isContextLost())return g.kapat();
      q=q.filter(function(e){if(!c.getProgramParameter(e[0],u.COMPLETION_STATUS_KHR))return true;c.getProgramParameter(e[0],c.LINK_STATUS);g.tamam[e[1]]=true;return false;});
      for(var i=0;i<6&&sira<no.length&&sira<g.biten+ONDE;i++,sira++){
        var x=v.p[no[sira]],p;
        if(x[3]){if(q.length||performance.now()-agir<250)break;agir=performance.now();}   /* parçacık programları ekranı tutar: birer birer, arada kare çizilsin */
        p=c.createProgram();
        [[c.VERTEX_SHADER,x[0]],[c.FRAGMENT_SHADER,x[1]]].forEach(function(e){var s=c.createShader(e[0]);c.shaderSource(s,kaynak(e[1]));c.compileShader(s);c.attachShader(p,s);});
        x[2].forEach(function(e){c.bindAttribLocation(p,e[0],e[1]);});if(x[3])c.transformFeedbackVaryings(p,x[3][0],x[3][1]);
        c.linkProgram(p);q.push([p,sira]);
      }
      if(g.oran<1){for(var t=0,k=0;k<ilk;k++)if(g.tamam[k])t++;g.oran=t/ilk;}
      if(!q.length&&sira>=no.length)g.kapat();
    },30);
    g.kapat=function(){if(g.bitti)return;g.bitti=true;g.oran=1;clearInterval(z);var k=c.getExtension('WEBGL_lose_context');if(k)k.loseContext();};
  })().catch(function(e){if(e)console.warn('golge',e);g.oran=1;g.bitti=true;});
  return g;
};
/* Derleme 2 dakikada bitmezse oyun yine de başlar */
P.golgeDurum=function(n){var g=P.golge(n);return performance.now()-g.bas>120000?1:g.oran;};
/* Motorun sıradaki programları hazır mı (oyun, ısınmada buna göre kare kare bekler) */
P.golgeYakin=function(m){if(G.bitti||!G.yer)return true;for(var i=0;i<G.yer.size&&m>0;i++)if(!G.alinan[i]){if(!G.tamam[i])return false;m--;}return true;};
P.golgeKapat=function(){if(G.kapat)G.kapat();};

/* ---- yükleme ekranı: %0-70 indirme, %70-85 görüntü hazırlığı, %85-100 oyunun kendi adımları ---- */
var son=0;
function goster(y,m){son=Math.max(son,y);var t=Math.floor(son);$('yk-dolu').style.width=son+'%';$('yk-yuzde').textContent='%'+t;$('yk').setAttribute('aria-valuenow',t);if(m)$('yk-yazi').textContent=m;}
window.yukleIlerle=function(o,m){
  if(!$('yk'))return;
  goster(85+15*o,m);
  if(o>=1){var e=$('yk');e.style.opacity=0;setTimeout(function(){e.remove();},400);console.log('YENGEC acildi '+Math.round(performance.now())+' ms');}
};
function mb(x){return (x/1e6).toFixed(1).replace('.',',');}
var motor=null;
async function basla(){
  var eksik=Engine.getMissingFeatures({threads:false});
  if(eksik.length||!window.DecompressionStream)throw Error('Bu tarayıcı oyunu çalıştıramıyor. Güncel Chrome veya Edge ile dene. '+eksik.join(', '));
  var bolum=1,ek=[];try{bolum=Math.min(7,Math.max(1,parseInt(LS.getItem('yengecBolum')||'1',10)||1));ek=(LS.getItem('yengecSecim')||'').split(',');}catch(e){}
  var ad=['motor','temel'];['bolum_'+bolum].concat(ek).forEach(function(a){(B.liste[a]||[]).forEach(function(p){if(ad.indexOf(p)<0)ad.push(p);});});
  var top=ad.reduce(function(a,p){return a+B.paket[p].boy;},0),g=P.golge(bolum),bitti=false;
  var z=setInterval(function(){
    var i=ad.reduce(function(a,p){return a+(IS[p]?IS[p].inen:0);},0);
    if(!bitti)goster(70*i/top,(P.hata?'Bağlantı bekleniyor, yeniden deneniyor: ':'Oyun indiriliyor: ')+mb(i)+' / '+mb(top)+' MB');
    else goster(70+15*P.golgeDurum(bolum),'Görüntüler hazırlanıyor');
  },120);
  try{
    for(var n=0;n<ad.length;n++)await indir(ad[n]);
    bitti=true;
    while(P.golgeDurum(bolum)<1)await bekle(100);
  }finally{clearInterval(z);}
  console.log('YENGEC dosyalar hazir '+Math.round(performance.now())+' ms');
  goster(85,'Oyun başlatılıyor');await bekle(60);
  window.fetch=function(u,o){
    var s=String(u&&u.url||u),a=/index\.wasm$/.test(s)?'motor':/index\.pck$/.test(s)?'temel':null;
    if(!a||!IS[a].veri)return asil(u,o);
    var v=IS[a].veri;IS[a].veri=null;
    return Promise.resolve(new Response(v,{status:200,headers:{'Content-Type':a==='motor'?'application/wasm':'application/octet-stream'}}));
  };
  P.basladi=true;
  motor=new Engine(B.godot);
  await motor.startGame({});
}
function hata(e){console.error(e);$('yk-yazi').textContent=e&&e.message||String(e);var b=$('yk-tekrar');b.hidden=false;b.onclick=function(){location.reload();};}
basla().catch(hata);
})();
