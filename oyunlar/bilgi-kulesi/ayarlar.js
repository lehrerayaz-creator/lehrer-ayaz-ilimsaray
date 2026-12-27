// DKAB360 Bilgi Kulesi - oyun ayarları (tek ayar dosyası)
// Bu dosya bir metin düzenleyiciyle değiştirilebilir; yeniden derleme gerekmez.
// Değerleri değiştirdikten sonra oyunu yeniden açın.
window.BK_AYARLAR = {
  puan: {
    engel: 20,            // Bir parkur engelini güvenli biçimde ilk kez tamamlamak
    katTemiz: 50,         // Bir kattaki ana engelleri düşmeden tamamlamak (bonus)
    ilkDenemeDogru: 100,  // Bilgi kapısında ilk denemede doğru cevap
    sonradanDogru: 40,    // Yanlış cevaptan sonra doğru cevap
    bonusRota: 30,        // İsteğe bağlı zor rotanın ödülü (oturumda bir kez)
    // Keşif ödülleri: her biri yarışmacı başına bir kez (eve yeniden girmek puanı yenilemez)
    evSandigi: 30,        // Evdeki gizli bonus sandığı
    evGorevi: 40,         // Evdeki kısa keşif görevi (ör. üç parlayan kitabı bul)
    halka: 5,             // Su altı parkurunda geçilen her halka
    suAltiParkur: 40,     // Su altı parkurunun bütün halkalarını geçip çıkışa ulaşmak
    inci: 10,             // Havuzun dibindeki her inci midyesi
    seyirNoktasi: 20,     // Dağ sırtındaki her seyir noktasına ilk kez ulaşmak
    vadiOdulu: 30,        // Dağların ardındaki vadilerde bulunan her keşif ödülü
    canavar: 50,          // 3. bölüm: gizli keşif "Canavar"ı bulmak (yarışmacı başına bir kez)
  },
  seriEsik: 3,            // Art arda düşmeden aşılan engel sayısı -> seri kutlaması

  // Oyuncu hareketi
  oyuncu: {
    kosmaHizi: 6.0,       // m/s
    yurumeHizi: 2.2,
    ziplamaHizi: 9.4,     // ilk dikey hız (yaklaşık 1,85 m yükseklik)
    yercekimi: 24,
    yuzmeHizi: 3.0,
    dalisHizi: 2.3,       // "Dal" basılıyken iniş hızı (m/s)
    yukselHizi: 2.7,      // "Yüksel" basılıyken çıkış hızı (m/s)
  },

  // Su altı nefesi (saniye). Uyarı: nefesin bu oranının altına inince.
  nefes: { sure: 24, uyari: 0.35, dolma: 2.5 },

  // Parkur zamanlamaları (sınıf için yavaşlatılabilir: 1 = normal, 0.8 = %20 yavaş)
  parkurHizCarpani: 1.0,

  // Görüntü: "otomatik" | "yuksek" | "performans"
  kalite: 'otomatik',

  // Bilgi kartları (haram ve günah, Allah'a sığınma duası, namaz ve huzur,
  // Fâtiha) öğretmen tarafından okunup onaylanmalıdır. Onaylayan öğretmenin
  // adını tırnak içine yazın, ör. bilgiKartiOnay: 'Ayşe Öğretmen, 2026-12'.
  // Boş bırakılırsa kartların altında "Öğretmen onayı bekliyor" yazar.
  bilgiKartiOnay: '',

  // 6. bölüm (Kale Savunması) ekipman tezgâhı. Ekipmanlar bu sırayla açılır:
  // enerji kılıcı, ışık yayı, enerji atıcı, seri atış modülü, alan etkili
  // enerji kapsülü. Satın alma harcanabilir bakiyeden düşer; toplam kazanılan
  // puan değişmez. odul: durdurulan robot ve dalga sonunda ayakta kalan her
  // merkez için savunma puanı. soruAra: hazırlıkta ve her arada sorulan soru
  // sayısı (oyuncu başına). hazirBekle: sorular bitince dalganın kendiliğinden
  // başlaması için beklenen saniye.
  kale: {
    fiyat: { kilic: 150, yay: 250, atici: 350, seri: 400, kapsul: 500 },
    odul: { gozcu: 15, agir: 40, ana: 250, dalgaMerkez: 30 },
    soruAra: 2,
    hazirBekle: 45,
  },
};
window.BK_AYARLAR.ogrenciPaketi = true;
