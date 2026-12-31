"use strict";
function cevapNotu(q) {
  return '<div class="not15"><p>'+esc(q.aciklama || "Açıklama eklenmedi.")+'</p><small>'+esc(q.kaynak || "Kaynak belirtilmedi.")+'</small></div>';
}
function cevapAc(q) {
  if (!q || Modal.acik) return;
  Modal.ac({ust:"CEVAP VE KAYNAK",baslik:q.siklar[q.dogru],genislik:1330,
    html:'<div class="bilgi15">'+esc(q.soru)+cevapNotu(q)+'</div>'});
}
const Hamle = {
  uygun(tur) {
    return !!(Q && Q.asama==="cevap" && Q.ti===Q.ilk && !Q.kilitSayi && !Q.hamle &&
      !Q.riskli && !Q.efekt && !Object.keys(Q.joker).length && AYAR[tur] && !OYUN.takimlar[Q.ti][tur]);
  },
  ac(tur) {
    if(!Hamle.uygun(tur) || Modal.acik) return;
    const q=Q;
    function onay(ortak) {
      if(q!==Q || !Hamle.uygun(tur)) return;
      OYUN.takimlar[q.ti][tur]=true;
      q.hamle=tur;
      if(tur==="ittifak"){
        q.ortak=ortak;
        q.denedi[ortak]=true;
      }
      Modal.kapat();
      Ses.cal("sira");
      Soru.ciz();
    }
    if(tur==="cesaret") {
      Modal.ac({ust:tAd(q.ilk),baslik:"CESARET · +200",html:"Doğru cevapta kutuya 200 puan eklenir. Yanlış cevapta normal cezaya 100 puan eklenir. Ceza kapalıysa veya süreniz dolarsa sadece 100 puan kaybedersiniz. Pas ve joker kapanır.",
        butonlar:[{etiket:"VAZGEÇ"},{etiket:"RİSKİ AL",sinif:"ana",fn:()=>onay()}]});
      return;
    }
    const d=el("div"),g=el("div","buyuk-secim");
    d.appendChild(el("p","ortak15","Ortak seçince hak kullanılır. Birlikte düşünün ve tek cevap verin. Doğruda kutu sizin, ayrıca iki takıma da 100’er puan. Yanlışta ceza yalnız sizin. Ortak bu soruda tekrar cevaplayamaz. Pas ve joker kapanır."));
    OYUN.takimlar.forEach((t,i)=>{
      if(i===q.ti)return;
      const b=el("button","bs",t.ad);
      b.style.color=renk(i).hex;b.onclick=()=>onay(i);g.appendChild(b);
    });
    d.appendChild(g);
    Modal.ac({ust:tAd(q.ilk),baslik:"İTTİFAK · ORTAK SEÇ",genislik:1350,dugum:d,butonlar:[{etiket:"VAZGEÇ"}]});
  },
  aktif(){return Q && Q.ti===Q.ilk && Q.hamle;},
  ekle(dug) {
    if(Hamle.uygun("ittifak"))dug("İTTİFAK","ittifak",()=>Hamle.ac("ittifak"));
    if(Hamle.uygun("cesaret"))dug("CESARET","cesaret",()=>Hamle.ac("cesaret"));
    if(Hamle.aktif()){
      const ortak=Q.hamle==="ittifak";
      Soru.durum('<em>'+esc(tAd(Q.ti))+'</em><small>'+ (ortak?"İTTİFAK · "+esc(tAd(Q.ortak))+" · İKİ TAKIMA +100":"CESARET · DOĞRU +"+(Q.puan+200)+" · YANLIŞ −"+(AYAR.ceza?Q.puan+100:100)+(AYAR.sure?" · SÜRE DOLARSA −100":""))+'</small>');
    }
  },
  bonus(){
    if(Hamle.aktif()==="ittifak"){puanEkle(Q.ortak,100);return 100;}
    return Hamle.aktif()==="cesaret"?200:0;
  }
};
