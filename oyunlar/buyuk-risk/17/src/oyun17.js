"use strict";
function cevapNotu(q) {
  return '<div class="not15"><p>'+esc(q.aciklama || "Açıklama eklenmedi.")+'</p><small>'+esc(q.kaynak || "Kaynak belirtilmedi.")+'</small></div>';
}
function cevapAc(q) {
  if (!q || Modal.acik) return;
  Modal.ac({ust:"CEVAP VE KAYNAK",baslik:q.siklar[q.dogru],genislik:1330,
    html:'<div class="bilgi15">'+esc(q.soru)+cevapNotu(q)+'</div>'});
}
