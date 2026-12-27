/* ========================================================================
   SORU VE KELİME HAVUZU
   ------------------------------------------------------------------------
   Bu dosyadaki listeleri değiştirerek soruları/cevapları/kelimeleri
   kolayca güncelleyebilirsiniz. Başka hiçbir dosyayı değiştirmenize
   gerek yoktur.

   1) SORU_HAVUZU  -> Araba Yarışı ve Uçak Oyunu için çoktan seçmeli sorular
      Her soru şu alanlara sahiptir:
        soru        : Ekranda gösterilecek soru metni
        secenekler  : 3 elemanlı cevap dizisi
        dogruIndex  : Doğru cevabın secenekler dizisindeki sırası (0,1,2)

   2) KELIME_HAVUZU -> Kelime Bulma oyunu için kelime + ipucu listesi
      Kelimeler BÜYÜK HARF ve Türkçe karakterlerle yazılmalıdır.
      Boşluk içeren ifadeler kullanılabilir (boşluklar otomatik açılır).

   3) TURKCE_ALFABE -> Kelime Bulma oyununda gösterilecek harf tuşları
   ======================================================================== */

window.SORU_HAVUZU = [
  { soru: "Besmele hangi ifade ile başlar?",
    secenekler: ["Bismillah", "Elhamdülillah", "Sübhanallah"], dogruIndex: 0 },

  { soru: "Yemekten sonra hangi ifade söylenir?",
    secenekler: ["Maşallah", "Elhamdülillah", "Bismillah"], dogruIndex: 1 },

  { soru: "Gelecekte yapılması düşünülen bir iş için hangi ifade kullanılır?",
    secenekler: ["Maşallah", "Sübhanallah", "İnşallah"], dogruIndex: 2 },

  { soru: "Güzel bir şey görüldüğünde ne söylenir?",
    secenekler: ["Estağfirullah", "Maşallah", "Allahu ekber"], dogruIndex: 1 },

  { soru: "Birisi iyilik yaptığında hangi ifade söylenebilir?",
    secenekler: ["Allah razı olsun", "Allah'a emanet ol", "İnşallah"], dogruIndex: 0 },

  { soru: "Allah'ın büyüklüğünü ifade eden söz hangisidir?",
    secenekler: ["Sübhanallah", "Elhamdülillah", "Allahu ekber"], dogruIndex: 2 },

  { soru: "Şaşırma ve hayranlık durumunda hangi ifade kullanılabilir?",
    secenekler: ["Sübhanallah", "Estağfirullah", "Allahu ekber"], dogruIndex: 0 },

  { soru: "Bir işe başlarken hangi ifade söylenir?",
    secenekler: ["İnşallah", "Bismillah", "Elhamdülillah"], dogruIndex: 1 },

  { soru: "“Allah dilerse” anlamına gelen ifade hangisidir?",
    secenekler: ["Maşallah", "Allah razı olsun", "İnşallah"], dogruIndex: 2 },

  { soru: "“Allah'a şükür” anlamına gelen ifade hangisidir?",
    secenekler: ["Elhamdülillah", "Sübhanallah", "Bismillah"], dogruIndex: 0 },

  { soru: "Birinden ayrılırken onu Allah'a bırakarak söylenen ifade hangisidir?",
    secenekler: ["Allah razı olsun", "Allah'a emanet ol", "Estağfirullah"], dogruIndex: 1 },

  { soru: "Hata yaptığımızda Allah'tan bağışlanma dilemek için hangi ifade söylenir?",
    secenekler: ["Sübhanallah", "Estağfirullah", "Amin"], dogruIndex: 1 },

  { soru: "Karşılaştığımız kişiye İslami selam verirken ne deriz?",
    secenekler: ["Selamün aleyküm", "Aleyküm selam", "Hoş geldin"], dogruIndex: 0 },

  { soru: "Verilen selamı alırken ne söyleriz?",
    secenekler: ["Selamün aleyküm", "Aleyküm selam", "Maşallah"], dogruIndex: 1 },

  { soru: "Yapılan bir duanın sonunda hangi kelime söylenir?",
    secenekler: ["Amin", "İnşallah", "Elhamdülillah"], dogruIndex: 0 },

  { soru: "Yemeğe başlarken hangi ifade söylenir?",
    secenekler: ["Elhamdülillah", "Afiyet olsun", "Bismillah"], dogruIndex: 2 },

  { soru: "Yemek yiyen birine ne dileriz?",
    secenekler: ["Afiyet olsun", "Elhamdülillah", "Maşallah"], dogruIndex: 0 },

  { soru: "Hasta olan birine hangi dileği söyleriz?",
    secenekler: ["Geçmiş olsun", "Allah razı olsun", "Maşallah"], dogruIndex: 0 },

  { soru: "Yeni bir eve veya işe başlayan birine ne dileriz?",
    secenekler: ["Hayırlı olsun", "Allah razı olsun", "Maşallah"], dogruIndex: 0 },

  { soru: "Namazda secdeye giderken hangi ifade söylenir?",
    secenekler: ["Sübhanallah", "Elhamdülillah", "Allahu ekber"], dogruIndex: 2 },

  { soru: "Birisi ibadetini tamamladığında ona ne deriz?",
    secenekler: ["Allah kabul etsin", "Hayırlı olsun", "Allah razı olsun"], dogruIndex: 0 },

  { soru: "Kur'an-ı Kerim okumaya başlarken hangi ifadeyle başlarız?",
    secenekler: ["Elhamdülillah", "Amin", "Bismillah"], dogruIndex: 2 },

  { soru: "Şaşırtıcı bir haber duyduğumuzda Allah'ın kudretine hayranlığımızı hangi ifadeyle belirtiriz?",
    secenekler: ["Sübhanallah", "Maşallah", "Estağfirullah"], dogruIndex: 0 },

  { soru: "Kesin konuşmak yerine gelecekle ilgili sözlere hangi ifadeyi ekleriz?",
    secenekler: ["Maşallah", "Bismillah", "İnşallah"], dogruIndex: 2 }
];

window.KELIME_HAVUZU = [
  { kelime: "BİSMİLLAH", ipucu: "Bir işe başlarken söylenen ifade" },
  { kelime: "ELHAMDÜLİLLAH", ipucu: "Allah'a şükür anlamına gelen ifade" },
  { kelime: "İNŞALLAH", ipucu: "Allah dilerse anlamına gelen ifade" },
  { kelime: "MAŞALLAH", ipucu: "Güzel bir şey görüldüğünde söylenen ifade" },
  { kelime: "SÜBHANALLAH", ipucu: "Şaşırma ve hayranlık ifade eden söz" },
  { kelime: "ESTAĞFİRULLAH", ipucu: "Allah'tan bağışlanma dilemek için söylenen ifade" },
  { kelime: "ALLAHU EKBER", ipucu: "Allah'ın büyüklüğünü ifade eden söz" },
  { kelime: "ALLAH RAZI OLSUN", ipucu: "Birine yaptığı iyilik için edilen dua" },
  { kelime: "SELAMÜN ALEYKÜM", ipucu: "Müslümanların birbirine verdiği selam" },
  { kelime: "ALEYKÜM SELAM", ipucu: "Verilen selamın alınma şekli" },
  { kelime: "AFİYET OLSUN", ipucu: "Yemek yiyen birine söylenen güzel dilek" },
  { kelime: "GEÇMİŞ OLSUN", ipucu: "Hasta olan birine söylenen dilek" },
  { kelime: "HAYIRLI OLSUN", ipucu: "Yeni bir işe veya eve başlayan birine söylenen dilek" },
  { kelime: "AMİN", ipucu: "Dua bittikten sonra söylenen kelime" }
];

window.TURKCE_ALFABE = [
  "A","B","C","Ç","D","E","F","G","Ğ","H","I","İ","J","K","L","M",
  "N","O","Ö","P","R","S","Ş","T","U","Ü","V","Y","Z"
];
