// Her oyunun puani 1000 uzerinden hesaplanir: 1000 x (oyundan gelen deger / tam), en cok 1000.
// sinir: gercekci en yuksek deger (asan kayit incelemeye duser). enAzSn: bir oyunun bitebilecegi en kisa sure.
export type Oyun = { ad: string; tam: number; sinir: number; enAzSn: number; grup: boolean; kural: string };
const o = (ad: string, tam: number, sinir: number, enAzSn: number, kural: string): Oyun => ({ ad, tam, sinir, enAzSn, grup: false, kural });
const g = (ad: string, kural: string): Oyun => ({ ad, tam: 1, sinir: 1000000, enAzSn: 30, grup: true, kural });

export const OYUNLAR: Record<string, Oyun> = {
  "bereket-bahcesi": o("Bereket Bahçesi", 1500, 20000, 20, "Oyundaki puan; 1500 puan tam sayılır."),
  "bilge-balikci": o("Bilge Balıkçı", 1000, 1000, 15, "10 soruda oyun puanı; hatasız av tam sayılır."),
  "bilge-kurbaga": o("Bilge Kurbağa", 1000, 1000, 15, "Bitişe yaklaşma 600 + doğru cevap oranı 400."),
  "bilgi-arenasi": o("Bilgi Arenası", 200, 1000, 60, "Arena ve soru puanı toplamı; 200 puan tam sayılır."),
  "bilgi-carkifelegi": o("Bilgi Çarkıfeleği", 1000, 1000, 20, "Seçeneklerden doğru işaretlenen sorular; en az 10 soru üzerinden oranlanır."),
  "bilgi-ekspresi-3d": o("Bilgi Ekspresi 3D", 1000, 1000, 20, "Doğru cevap oranı; tek kişilikte en az 10, iki kişilikte kişi başı en az 5 soru üzerinden."),
  "bilgi-futbolu": o("Bilgi Futbolu", 1000, 1000, 40, "Bilgi sorularındaki başarı 600 + maç sonucu 400 (beraberlik 200)."),
  "bilgi-kulesi": o("Bilgi Kulesi", 1000, 1000, 30, "Bölümdeki ilk denemede doğrular 600 + bölümü bitirme 400."),
  "bilgi-zuma": o("Bilgi Zuma 3D", 1000, 1000, 20, "Bölümü bitirme 500 + hiç can kaybetmeme 200 + soru başarısı 300."),
  "buyuk-risk": g("Büyük Risk 3D", "Grup yarışması; puanlar Gruplar tablosunda yer alır."),
  "buyuk-risk-klasik": g("Büyük Risk Klasik", "Grup yarışması; puanlar Gruplar tablosunda yer alır."),
  "can-dostum-3d": o("Can Dostum 3D", 1000, 1000, 20, "Bakım görevleri: besleme, su, sevgi, oyun 200'er + her top yakalama 40 (en çok 5)."),
  "cuval-yarisi": o("Çuval Yarışı", 1000, 1000, 20, "Doğru cevap oranı 600 + sıralama (1. 400, 2. 250, 3. 150)."),
  "din-kulturu-testi": o("Din Kültürü Testi", 1000, 1000, 10, "Doğru cevap oranı; en az 10 soru üzerinden hesaplanır."),
  "dini-ifadeler": o("Dinî İfadeler Oyunları", 1000, 1000, 10, "Doğru sayısının toplam soruya oranı."),
  "dkab-turbo-pro": o("DKAB Turbo Pro", 1000, 1000, 30, "Doğru cevap oranı 500 + yarış sırası (1. 500, 2. 400, 3. 300, 4. 200, diğer 100)."),
  "fikih-arenasi": g("Fıkıh Arenası", "Grup yarışması; puanlar Gruplar tablosunda yer alır."),
  "fikih-yarismasi": g("Fıkıh Yarışması", "Grup yarışması; puanlar Gruplar tablosunda yer alır."),
  "hadis-tamamlama": g("Hadis Tamamlama", "Grup yarışması; puanlar Gruplar tablosunda yer alır."),
  "ilim-yolculugu": o("İlim Yolculuğu", 1500, 10000, 20, "Oyundaki puan; 1500 puan (İlimsaray Bilgesi) tam sayılır."),
  "istanbul-kartallari-3d": o("İstanbul Kartalları 3D", 1000, 20000, 30, "Oyundaki puan; 1000 puan tam sayılır."),
  "kelime-kasifleri": o("Kelime Kâşifleri", 1000, 1000, 15, "Çözülen kelime oranı; yarışta ipucusuz çözüm daha değerlidir."),
  "pervane-son-hat": o("Pervane: Son Hat", 1500, 30000, 30, "Oyundaki puan; 1500 puan tam sayılır."),
  "sehri-kurtar-3d": o("Şehri Kurtar 3D", 1000, 1000, 20, "Bir görevden alınan puan (süre, hasar, sağlık ve trafik kuralları)."),
  "yengec-istilasi-3d": o("Yengeç İstilası 3D", 2000, 200000, 15, "Bir oyunda (en az bir dalga temizlenince) kazanılan puan; 2000 puan tam sayılır."),
};
