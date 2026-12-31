"use strict";
// Editörde ve toplu aktarımda, küçük sözcük değişiklikleriyle yinelenen soruları ayıkla.
function benzerSoru(a,b){
 const duz=s=>s.normalize('NFC').toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşüâîû0-9]+/g,' ').trim();
 const x=duz(a.soru),y=duz(b.soru);
 if(x===y)return true;
 const kelimeler=s=>new Set(s.split(" ").filter(t=>t.length>2&&!["bir","için","hangi","göre","olan","olarak","nasıl"].includes(t)));
 const A=kelimeler(x),B=kelimeler(y);
 if(Math.min(A.size,B.size)<4)return false;
 let ortak=0;
 A.forEach(k=>{if(B.has(k))ortak++});
 const oran=2*ortak/(A.size+B.size);
 return oran>=.86 || (oran>=.68 && duz(a.siklar[a.dogru])===duz(b.siklar[b.dogru]));
}
