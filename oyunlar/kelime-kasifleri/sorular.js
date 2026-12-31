/* =====================================================================
   DKAB360 | Kelime Kâşifleri — SORU BANKASI
   ---------------------------------------------------------------------
   Bu dosyayı Not Defteri ile açıp düzenleyebilirsiniz. Kaydederken
   "UTF-8" kodlamasını seçin. Değişiklikten sonra oyunu yeniden açın.

   Her görev şu bilgilerden oluşur:
     cevap    : Hedef kelime. Ders kitabındaki yazımıyla, BÜYÜK harfle.
                Â, Î, Û kullanılabilir (oyuncu A, İ, U hücresine basar).
                Boşluk ( ), kısa çizgi (-) ve kesme işareti (') kutuda
                görünür ve otomatik geçilir.
     ipucu    : Ekranın üstünde görünen kısa tanım.
     aciklama : Kelime çözülünce görünen bir cümlelik açıklama.

   Kurallar:
     • Her konuda en az 3 FARKLI cevap olmalıdır (Karışık Ünite Turu
       her konudan 3 görev seçer).
     • Tabloda olmayan bir harf (ör. Q, W, X) içeren görev oyuna
       alınmaz; oyun başlangıç ekranında uyarı verir.
   ===================================================================== */

window.DKAB_KAYNAK = {
  kitap: "İlkokul Din Kültürü ve Ahlak Bilgisi 4. Sınıf Ders Kitabı",
  yayinevi: "MEB Yayınları (Devlet Kitapları)",
  yil: "2026",
  yazarlar: "Elif Emine Dirlik, Hatice Büşra Paksoy, Hulusi Yiğit, Kübra Kazan, Zehra Erez",
  unite: "2. Ünite: İslam’ı Tanıyalım",
  erisim: "EBA / tymm.meb.gov.tr"
};

window.DKAB_DUA = {
  baslik: "Amentü Duası ve Anlamı",
  bolum: "4. Bir Dua Tanıyorum: Amentü Duası ve Anlamı",
  sayfa: "51",
  giris: "Amentü, “İnandım.” manasına gelir ve imanın şartlarını ifade eder.",
  arapca: [
    "آمَنْتُ بِاللّٰهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ",
    "وَالْيَوْمِ الْآخِرِ وَبِالْقَدَرِ خَيْرِهِ وَشَرِّهِ مِنَ اللّٰهِ تَعَالَى",
    "وَالْبَعْثُ بَعْدَ الْمَوْتِ حَقٌّ",
    "أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ"
  ],
  okunus: [
    "Âmentü billâhi / Ve melâiketihî / Ve kütübihî / Ve rusülihî",
    "Velyevmilâḫiri / Ve bilḳaderi ḫayrihî ve şerrihî minallâhi Teâlâ",
    "Velba‘sü ba‘delmevti haḳḳun",
    "Eşhedü ellâ ilâhe illallâh / Ve eşhedü enne Muḥammeden abdühû ve rasûlüh"
  ],
  anlam: [
    "Allah’a, meleklerine, kitaplarına, peygamberlerine, ahiret gününe, kadere, hayır ve şerrin Allah’tan geldiğine inandım. Öldükten sonra diriliş haktır.",
    "Allah’tan başka ilah olmadığına, Hz. Muhammed’in O’nun kulu ve elçisi olduğuna şahitlik ederim."
  ],
  not: "Arapça ibare, kitaptaki hat görseli yerine bilgisayar yazısıyla gösterilmiştir."
};

window.DKAB_SORULAR = [
  {
    id: "inanc",
    baslik: "İslam’ın İnanç Esasları",
    kisa: "İnanç Esasları",
    sayfa: "34-40",
    gorevler: [
      { cevap: "İMAN", ipucu: "Allah’ın bildirdiklerini hiç şüphe duymadan kabul etmek.", aciklama: "İman, insanı Yüce Allah’a bağlayan en büyük hazinedir." },
      { cevap: "MELEK", ipucu: "Allah’ın görev verdiği ve gözle göremediğimiz varlık.", aciklama: "Melekler Allah’ı daima anar ve O’nun izniyle insanları korur." },
      { cevap: "VAHİY", ipucu: "Allah’ın peygamberlerine gönderdiği ilahi bilgi ve mesaj.", aciklama: "Vahiy, insanlara doğru yolu ve neyden sakınacaklarını öğretir." },
      { cevap: "AHİRET", ipucu: "Ölümden sonra başlayacak olan sonsuz hayat.", aciklama: "Ahirette herkes dünyada yaptıklarının karşılığını alır." },
      { cevap: "KADER", ipucu: "Allah’ın her şeyi önceden bilmesi ve bir ölçüye göre belirlemesi.", aciklama: "Kader sayesinde evrendeki her şey bir ölçü ve düzenle işler." },
      { cevap: "KAZA", ipucu: "Allah’ın belirlediği bir olayın zamanı gelince gerçekleşmesi.", aciklama: "Kader ve kazaya iman, İslam’ın inanç esaslarından biridir." },
      { cevap: "PEYGAMBER", ipucu: "Allah’ın, emirlerini insanlara öğretmesi için seçtiği kişi.", aciklama: "İlk peygamber Hz. Âdem, son peygamber Hz. Muhammed’dir (sav)." },
      { cevap: "TEVHİT", ipucu: "Allah’ın tek ve bir olduğunu anlatan kavram.", aciklama: "İslam dininin temelini tevhit inancı oluşturur." }
    ]
  },
  {
    id: "sartlar",
    baslik: "İslam’ın Şartları",
    kisa: "İslam’ın Şartları",
    sayfa: "40-45",
    gorevler: [
      { cevap: "ŞEHADET", ipucu: "Kelime-i … getirmek İslam’ın beş şartından biridir.", aciklama: "Şehadet “şahitlik etmek” demektir; kalpteki imanın dil ile söylenmesidir." },
      { cevap: "NAMAZ", ipucu: "Müslümanların günde beş vakit kıbleye yönelerek kıldığı ibadet.", aciklama: "Namaz kılan kişi Allah’a şükreder ve gönlü huzur bulur." },
      { cevap: "ORUÇ", ipucu: "Ramazan ayında tutulan ibadet.", aciklama: "Oruç, imsak vaktinde başlar ve güneş batınca sona erer." },
      { cevap: "ZEKÂT", ipucu: "Maddi imkânı olan Müslümanın malının bir bölümünü ihtiyaç sahipleriyle paylaşması.", aciklama: "Zekât, mal ile yapılan bir ibadettir; paylaşmayı ve yardımlaşmayı öğretir." },
      { cevap: "HAC", ipucu: "Kâbe’yi ziyaret etmeyi de içeren, yılın belli günlerinde yapılan ibadet.", aciklama: "Hac, farklı ülkelerden Müslümanları kardeşçe bir araya getirir." },
      { cevap: "KÂBE", ipucu: "Namaz kılarken yöneldiğimiz, Mekke’deki kutsal yapı.", aciklama: "Kâbe, Mekke şehrindedir; Müslümanlar namaz kılarken ona yönelir." },
      { cevap: "KIBLE", ipucu: "Namaz kılarken yöneldiğimiz yön.", aciklama: "Dünyanın her yerindeki Müslümanlar namazda Kâbe’nin bulunduğu yöne döner." },
      { cevap: "İBADET", ipucu: "Namaz, oruç ve hac gibi Allah’a kulluk için yapılan işlerin genel adı.", aciklama: "Namaz kılmak ve oruç tutmak birer ibadettir." }
    ]
  },
  {
    id: "kuran",
    baslik: "Kur’an-ı Kerim",
    kisa: "Kur’an-ı Kerim",
    sayfa: "46-50",
    gorevler: [
      { cevap: "AYET", ipucu: "Kur’an-ı Kerim’in surelerini oluşturan numaralı bölümlerin her biri.", aciklama: "Ayetler, içinde numarası yazan yuvarlak duraklarla birbirinden ayrılır." },
      { cevap: "SURE", ipucu: "Kur’an-ı Kerim’de ayetlerden oluşan 114 bölümden her biri.", aciklama: "Kur’an-ı Kerim’de toplam 114 sure vardır." },
      { cevap: "CÜZ", ipucu: "Kur’an-ı Kerim’in otuz bölümünden her birinin adı.", aciklama: "Kur’an-ı Kerim otuz cüzden oluşur." },
      { cevap: "FATİHA", ipucu: "Kur’an-ı Kerim’in ilk suresi.", aciklama: "Fatiha suresi yedi ayetten oluşur." },
      { cevap: "ARAPÇA", ipucu: "Kur’an-ı Kerim’in indirildiği dil.", aciklama: "Kur’an-ı Kerim Arapça indirilmiştir." },
      { cevap: "NÂS", ipucu: "Kur’an-ı Kerim’in son suresi.", aciklama: "Nâs suresi, Kur’an-ı Kerim’in 114. ve son suresidir." },
      { cevap: "HAFIZ", ipucu: "Kur’an-ı Kerim’in tamamını ezberleyen kişi.", aciklama: "Kur’an-ı Kerim’i baştan sona okumaya ise hatim denir." },
      { cevap: "KUR’AN-I KERİM", ipucu: "Hz. Muhammed’e (sav) yirmi üç yılda indirilen son ilahi kitap.", aciklama: "Kur’an-ı Kerim’in dili Arapçadır ve kıyamete kadar Allah’ın koruması altındadır." }
    ]
  },
  {
    id: "amentu",
    baslik: "Amentü Duası ve Anlamı",
    kisa: "Amentü Duası",
    sayfa: "51",
    gorevler: [
      { cevap: "AMENTÜ", ipucu: "“İnandım.” anlamına gelen ve imanın şartlarını sayan duanın adı.", aciklama: "Bu duayı okuyan mümin, neye inandığını dile getirir." },
      { cevap: "ALLAH", ipucu: "“Âmentü billâhi” sözünün anlamı: “…’a inandım.”", aciklama: "Duada ilk sırada Allah’a iman gelir; O tektir, eşi ve benzeri yoktur." },
      { cevap: "MELEKLER", ipucu: "Dua, gözle göremediğimiz ve Allah’ın görev verdiği hangi varlıkları anar?", aciklama: "Duada “meleklerine inandım” deriz." },
      { cevap: "KİTAPLAR", ipucu: "Allah’ın peygamberlerine gönderdiği ilahi … da Âmentü’de anılır.", aciklama: "Duada “kitaplarına inandım” deriz; son ilahi kitap Kur’an-ı Kerim’dir." },
      { cevap: "AHİRET GÜNÜ", ipucu: "Âmentü’de geçen, ölümden sonraki hayatla ilgili gün.", aciklama: "Duada “ahiret gününe inandım” deriz." },
      { cevap: "HAYIR", ipucu: "Duada geçen ve iyilik anlamına gelen sözcük.", aciklama: "Hayır iyilik, şer kötülük anlamına gelir." },
      { cevap: "DİRİLİŞ", ipucu: "Duanın anlamına göre “Öldükten sonra … haktır.”", aciklama: "Bütün insanlar öldükten sonra ahiret gününde yeniden diriltilecektir." },
      { cevap: "ŞAHİTLİK", ipucu: "Duanın sonunda “Allah’tan başka ilah olmadığına … ederim.” deriz.", aciklama: "Duanın son bölümü kelime-i şehadettir; şehadet şahitlik demektir." }
    ]
  }
];
