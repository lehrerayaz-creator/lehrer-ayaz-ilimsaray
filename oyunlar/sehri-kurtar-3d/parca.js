/* GitHub'ın 100 MB dosya sınırı için parçalanmış dosyaları indirip birleştirir. */
function parcaListesi(kok){return fetch(kok+"parcalar.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw Error("Dosya listesi alınamadı ("+r.status+")");return r.json();});}
function parcaBirlestir(klasor,bilgi,tur,ac,ilerle){
  if(ac&&!window.DecompressionStream)return Promise.reject(Error("Tarayıcınız eski. Lütfen güncel Chrome, Edge veya Safari kullanın."));
  var i=0,okur=null,alinan=0;
  function sonraki(k){
    if(!okur){
      if(i>=bilgi.parca.length){if(alinan!==bilgi.boyut)throw Error("İndirme eksik kaldı, sayfayı yenileyin.");k.close();return;}
      return fetch(klasor+bilgi.parca[i++]+"?v="+bilgi.sha256.slice(0,12)).then(function(r){if(!r.ok)throw Error("Dosya indirilemedi ("+r.status+")");okur=r.body.getReader();return sonraki(k);});
    }
    return okur.read().then(function(o){if(o.done){okur=null;return sonraki(k);}alinan+=o.value.length;ilerle(o.value.length);k.enqueue(o.value);});
  }
  var akis=new ReadableStream({pull:sonraki});
  if(ac)akis=akis.pipeThrough(new DecompressionStream("gzip"));
  return new Response(akis,{headers:{"Content-Type":tur}}).blob();
}
