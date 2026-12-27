/*
 * DKAB360 | Bilgi Arenası — Soru Bankası
 * Kapsam: 4. sınıf Din Kültürü ve Ahlak Bilgisi, 2. ünite "İslam'ı Tanıyalım"
 * Kazanımlar:
 *   4.2.1 İslam'ın altı inanç esası
 *   4.2.2 İslam'ın beş şartı
 *   4.2.3 Kur'an-ı Kerim, ayet, sure ve cüz
 *   4.2.4 Âmentü duası ve anlamı
 *
 * Alanlar: id, kazanim, tur ("bilgi" | "gunluk"), zorluk (1 | 2), soru, secenekler (4 adet),
 *          dogru (doğru seçeneğin 0-3 arası sırası), aciklama
 * İki yarışmacıya aynı anda farklı sorular çıkar; oyun bunları aynı kazanımdan, "tur", "zorluk" ve
 * uzunluğu yakın olanlardan eşleştirir.
 * Bu dosya düz metin olarak düzenlenebilir. Oyun, şıkları her gösterimde karıştırır;
 * doğru cevap eşleşmesi seçenek metnine bağlı kalır.
 */
window.DKAB360_SORULAR = [
  // ───────────── 4.2.1 İslam'ın altı inanç esası ─────────────
  {
    id: "K1-01", kazanim: "4.2.1", tur: "bilgi", zorluk: 1,
    soru: "İslam'da kaç tane inanç esası vardır?",
    secenekler: ["Üç", "Altı", "Sekiz", "On"],
    dogru: 1,
    aciklama: "İslam'ın inanç esasları altıdır: Allah'a, meleklere, kitaplara, peygamberlere, ahirete ve kadere iman."
  },
  {
    id: "K1-02", kazanim: "4.2.1", tur: "bilgi", zorluk: 2,
    soru: "Aşağıdakilerden hangisi İslam'ın inanç esaslarından biridir?",
    secenekler: ["Zekât vermek", "Hacca gitmek", "Meleklere iman", "Oruç tutmak"],
    dogru: 2,
    aciklama: "Meleklere iman bir inanç esasıdır. Zekât, hac ve oruç ise İslam'ın şartlarındandır."
  },
  {
    id: "K1-03", kazanim: "4.2.1", tur: "bilgi", zorluk: 1,
    soru: "Allah'ın emirlerini Hz. Muhammed'e (sav) getiren melek hangisidir?",
    secenekler: ["Cebrail", "Hz. Âdem", "Hz. Nuh", "Hz. İbrahim"],
    dogru: 0,
    aciklama: "Cebrail, Allah'ın emirlerini peygamberlere getiren melektir. Diğerleri peygamberdir."
  },
  {
    id: "K1-04", kazanim: "4.2.1", tur: "gunluk", zorluk: 1,
    soru: "Ayşe, Kur'an-ı Kerim ile birlikte Tevrat, Zebur ve İncil'in de Allah tarafından gönderildiğine inanır. Ayşe'nin bu inancı hangi inanç esasıyla ilgilidir?",
    secenekler: ["Kadere iman", "Meleklere iman", "Ahirete iman", "Kitaplara iman"],
    dogru: 3,
    aciklama: "Allah'ın gönderdiği kitaplara inanmak, kitaplara imandır."
  },
  {
    id: "K1-05", kazanim: "4.2.1", tur: "gunluk", zorluk: 1,
    soru: "Yusuf, Allah'ın insanlara doğru yolu göstermek için elçiler gönderdiğine inanır. Yusuf'un bu inancı hangi inanç esasıdır?",
    secenekler: ["Peygamberlere iman", "Kitaplara iman", "Kadere iman", "Ahirete iman"],
    dogru: 0,
    aciklama: "Allah'ın seçtiği elçilere, yani peygamberlere inanmak peygamberlere imandır."
  },
  {
    id: "K1-06", kazanim: "4.2.1", tur: "gunluk", zorluk: 1,
    soru: "Elif, bir gün herkesin yaptıklarının karşılığını göreceğine ve sonsuz bir hayatın başlayacağına inanır. Bu inanç hangi inanç esasıyla ilgilidir?",
    secenekler: ["Meleklere iman", "Ahirete iman", "Kitaplara iman", "Peygamberlere iman"],
    dogru: 1,
    aciklama: "Ölümden sonra yeniden dirilmeye ve sonsuz hayata inanmak ahirete imandır."
  },
  {
    id: "K1-07", kazanim: "4.2.1", tur: "gunluk", zorluk: 2,
    soru: "Ali, Güneş'in her gün doğudan doğduğunu ve mevsimlerin sırayla geldiğini fark eder. Her şeyin bir ölçü ve düzenle yaratıldığına inanır. Bu inanç hangi inanç esasıyla ilgilidir?",
    secenekler: ["Kitaplara iman", "Peygamberlere iman", "Kadere iman", "Meleklere iman"],
    dogru: 2,
    aciklama: "Allah'ın her şeyi bir ölçü ve düzen içinde yarattığına inanmak kadere imandır."
  },
  {
    id: "K1-08", kazanim: "4.2.1", tur: "bilgi", zorluk: 1,
    soru: "Allah'ın var ve bir olduğuna inanmak hangi inanç esasıdır?",
    secenekler: ["Ahirete iman", "Kitaplara iman", "Meleklere iman", "Allah'a iman"],
    dogru: 3,
    aciklama: "Allah'ın var ve bir olduğuna inanmak, inanç esaslarının ilki olan Allah'a imandır."
  },
  {
    id: "K1-09", kazanim: "4.2.1", tur: "gunluk", zorluk: 1,
    soru: "Can'ın kardeşi \"Melekleri neden göremiyoruz?\" diye sordu. Can kardeşine hangi cevabı vermelidir?",
    secenekler: [
      "Melekler gözle görülmeyen varlıklardır.",
      "Melekler sadece gece dışarı çıkar.",
      "Melekler çok uzak bir şehirde yaşar.",
      "Melekler yalnızca kitaplarda resim olarak vardır."
    ],
    dogru: 0,
    aciklama: "Melekler Allah'ın yarattığı, gözle görülmeyen ve O'nun emirlerine uyan varlıklardır."
  },
  {
    id: "K1-10", kazanim: "4.2.1", tur: "bilgi", zorluk: 1,
    soru: "Allah'ın gönderdiği son peygamber kimdir?",
    secenekler: ["Hz. Musa", "Hz. Muhammed (sav)", "Hz. Âdem", "Hz. Nuh"],
    dogru: 1,
    aciklama: "Hz. Muhammed (sav) son peygamberdir. Peygamberlere iman, onların hepsine inanmayı içerir."
  },

  // ───────────── 4.2.2 İslam'ın beş şartı ─────────────
  {
    id: "K2-01", kazanim: "4.2.2", tur: "bilgi", zorluk: 1,
    soru: "İslam'ın şartları kaç tanedir?",
    secenekler: ["Beş", "Üç", "Yedi", "On"],
    dogru: 0,
    aciklama: "İslam'ın şartları beştir: Kelime-i şehadet getirmek, namaz kılmak, oruç tutmak, zekât vermek ve hacca gitmek."
  },
  {
    id: "K2-02", kazanim: "4.2.2", tur: "bilgi", zorluk: 2,
    soru: "Aşağıdakilerden hangisi İslam'ın şartlarından biridir?",
    secenekler: ["Meleklere inanmak", "Kadere inanmak", "Oruç tutmak", "Ahirete inanmak"],
    dogru: 2,
    aciklama: "Oruç tutmak İslam'ın şartlarındandır. Diğerleri inanç esaslarıdır."
  },
  {
    id: "K2-03", kazanim: "4.2.2", tur: "bilgi", zorluk: 2,
    soru: "\"Eşhedü en lâ ilâhe illallah ve eşhedü enne Muhammeden abdühû ve rasûlüh\" sözünü söylemek İslam'ın hangi şartıdır?",
    secenekler: ["Namaz kılmak", "Kelime-i şehadet getirmek", "Zekât vermek", "Hacca gitmek"],
    dogru: 1,
    aciklama: "Bu söz kelime-i şehadettir. Kelime-i şehadet getirmek İslam'ın ilk şartıdır."
  },
  {
    id: "K2-04", kazanim: "4.2.2", tur: "bilgi", zorluk: 1,
    soru: "Zekât ibadetini kimler yerine getirir?",
    secenekler: [
      "Yalnızca okula giden çocuklar",
      "Sadece hacca gitmiş olanlar",
      "Yalnızca cami görevlileri",
      "Zengin olan Müslümanlar"
    ],
    dogru: 3,
    aciklama: "Zekât, belli bir zenginliğe sahip olan Müslümanların malının bir kısmını ihtiyaç sahiplerine vermesidir."
  },
  {
    id: "K2-05", kazanim: "4.2.2", tur: "gunluk", zorluk: 1,
    soru: "Ramazan ayında Selin'in ailesi sahurdan sonra akşam ezanı okununcaya kadar hiçbir şey yiyip içmiyor. Bu ibadetin adı nedir?",
    secenekler: ["Oruç", "Hac", "Zekât", "Kurban"],
    dogru: 0,
    aciklama: "Ramazan ayında sahurdan akşama kadar yiyip içmemek oruç ibadetidir."
  },
  {
    id: "K2-06", kazanim: "4.2.2", tur: "gunluk", zorluk: 1,
    soru: "Zengin olan Hasan Bey, her yıl malının belli bir kısmını ihtiyaç sahiplerine veriyor. Hasan Bey hangi ibadeti yerine getiriyor?",
    secenekler: ["Hac", "Oruç", "Zekât", "Namaz"],
    dogru: 2,
    aciklama: "Malın belli bir kısmını her yıl ihtiyaç sahiplerine vermek zekâttır."
  },
  {
    id: "K2-07", kazanim: "4.2.2", tur: "gunluk", zorluk: 1,
    soru: "Fatma Hanım'ın sağlığı ve maddi durumu yerinde olduğu için Mekke'ye gidip Kâbe'yi ziyaret ederek ibadet etti. Fatma Hanım hangi ibadeti yerine getirdi?",
    secenekler: ["Zekât", "Hac", "Oruç", "Kelime-i şehadet"],
    dogru: 1,
    aciklama: "Gücü yeten Müslümanın Mekke'ye gidip Kâbe'yi ziyaret ederek yaptığı ibadet hacdır."
  },
  {
    id: "K2-08", kazanim: "4.2.2", tur: "bilgi", zorluk: 1,
    soru: "Hac ibadeti hangi şehirde yerine getirilir?",
    secenekler: ["İstanbul", "Bağdat", "Semerkant", "Mekke"],
    dogru: 3,
    aciklama: "Hac ibadeti, Kâbe'nin bulunduğu Mekke şehrinde yerine getirilir."
  },
  {
    id: "K2-09", kazanim: "4.2.2", tur: "bilgi", zorluk: 2,
    soru: "Kelime-i şehadet getiren kişi neyi söylemiş olur?",
    secenekler: [
      "Allah'ın bir olduğunu ve Hz. Muhammed'in (sav) O'nun kulu ve elçisi olduğunu",
      "Ramazan ayının başladığını ve oruç tutacağını",
      "Kur'an-ı Kerim'i baştan sona okuduğunu",
      "Hacca gitmek için yola çıktığını"
    ],
    dogru: 0,
    aciklama: "Kelime-i şehadet, Allah'tan başka ilah olmadığına ve Hz. Muhammed'in (sav) O'nun kulu ve elçisi olduğuna şahitlik etmektir."
  },
  {
    id: "K2-10", kazanim: "4.2.2", tur: "gunluk", zorluk: 1,
    soru: "Ömer, cuma günü babasıyla camiye gitti ve cemaatle birlikte ibadet etti. Ömer hangi ibadeti yerine getirdi?",
    secenekler: ["Oruç", "Zekât", "Namaz", "Hac"],
    dogru: 2,
    aciklama: "Camide cemaatle kılınan cuma namazı, namaz ibadetidir. Müslümanlar günde beş vakit namaz kılar."
  },

  // ───────────── 4.2.3 Kur'an-ı Kerim, ayet, sure ve cüz ─────────────
  {
    id: "K3-01", kazanim: "4.2.3", tur: "bilgi", zorluk: 2,
    soru: "Kur'an-ı Kerim'de ayetlerden oluşan bölümlerin adı nedir?",
    secenekler: ["Cüz", "Hadis", "Dua", "Sure"],
    dogru: 3,
    aciklama: "Ayetlerden oluşan bölümlere sure denir. Kur'an-ı Kerim'de 114 sure vardır."
  },
  {
    id: "K3-02", kazanim: "4.2.3", tur: "bilgi", zorluk: 2,
    soru: "Kur'an-ı Kerim'deki surelerin içinde yer alan her bir bölüme ne ad verilir?",
    secenekler: ["Ayet", "Cüz", "Hatim", "Sure"],
    dogru: 0,
    aciklama: "Surelerin içindeki her bir bölüme ayet denir."
  },
  {
    id: "K3-03", kazanim: "4.2.3", tur: "bilgi", zorluk: 1,
    soru: "Kur'an-ı Kerim kaç cüzden oluşur?",
    secenekler: ["Yedi", "On iki", "Otuz", "Yüz on dört"],
    dogru: 2,
    aciklama: "Kur'an-ı Kerim otuz cüzden oluşur. Bir cüz yaklaşık yirmi sayfadır."
  },
  {
    id: "K3-04", kazanim: "4.2.3", tur: "bilgi", zorluk: 1,
    soru: "Kur'an-ı Kerim'de kaç sure vardır?",
    secenekler: ["Altı", "Yüz on dört", "Otuz", "Kırk"],
    dogru: 1,
    aciklama: "Kur'an-ı Kerim'de 114 sure vardır. İlk sure Fâtiha, son sure Nâs Suresi'dir."
  },
  {
    id: "K3-05", kazanim: "4.2.3", tur: "bilgi", zorluk: 1,
    soru: "Kur'an-ı Kerim hangi peygambere indirilmiştir?",
    secenekler: ["Hz. Musa", "Hz. Davut", "Hz. İsa", "Hz. Muhammed (sav)"],
    dogru: 3,
    aciklama: "Kur'an-ı Kerim, Allah tarafından Cebrail aracılığıyla Hz. Muhammed'e (sav) indirilmiştir."
  },
  {
    id: "K3-06", kazanim: "4.2.3", tur: "gunluk", zorluk: 1,
    soru: "Mustafa, Kur'an-ı Kerim'i bölüm bölüm okuyor. Her gün yaklaşık yirmi sayfalık bir bölümü bitiriyor. Bu yaklaşık yirmi sayfalık bölümlere ne ad verilir?",
    secenekler: ["Ayet", "Cüz", "Sure", "Hadis"],
    dogru: 1,
    aciklama: "Kur'an-ı Kerim'in yaklaşık yirmi sayfalık bölümlerine cüz denir."
  },
  {
    id: "K3-07", kazanim: "4.2.3", tur: "gunluk", zorluk: 1,
    soru: "Büşra, Kur'an-ı Kerim'i en baştan okumaya başlamak istiyor. İlk olarak hangi sureyi okumalıdır?",
    secenekler: ["Fâtiha Suresi", "Nâs Suresi", "İhlâs Suresi", "Kevser Suresi"],
    dogru: 0,
    aciklama: "Kur'an-ı Kerim'in ilk suresi Fâtiha Suresi'dir."
  },
  {
    id: "K3-08", kazanim: "4.2.3", tur: "gunluk", zorluk: 1,
    soru: "Yusuf'un babası \"Kur'an-ı Kerim'i başından sonuna kadar okuyup bitirdim.\" dedi. Kur'an-ı Kerim'i baştan sona okuyup bitirmeye ne ad verilir?",
    secenekler: ["Ezan", "İftar", "Hatim", "Sahur"],
    dogru: 2,
    aciklama: "Kur'an-ı Kerim'i baştan sona okuyup bitirmeye hatim denir."
  },
  {
    id: "K3-09", kazanim: "4.2.3", tur: "gunluk", zorluk: 2,
    soru: "Ahmet'in öğretmeni \"Bugün Fâtiha Suresi'nin ilk üç ayetini okuyacağız.\" dedi. Buna göre Fâtiha Suresi neyden oluşur?",
    secenekler: ["Cüzlerden", "Hadislerden", "Kitaplardan", "Ayetlerden"],
    dogru: 3,
    aciklama: "Sureler ayetlerden oluşur. Fâtiha Suresi yedi ayettir."
  },
  {
    id: "K3-10", kazanim: "4.2.3", tur: "bilgi", zorluk: 1,
    soru: "Kur'an-ı Kerim hangi dilde indirilmiştir?",
    secenekler: ["Arapça", "Türkçe", "Farsça", "Yunanca"],
    dogru: 0,
    aciklama: "Kur'an-ı Kerim Arapça olarak indirilmiştir. Anlamını öğrenmek için meallerden yararlanırız."
  },

  // ───────────── 4.2.4 Âmentü duası ve anlamı ─────────────
  {
    id: "K4-01", kazanim: "4.2.4", tur: "bilgi", zorluk: 1,
    soru: "\"Âmentü\" kelimesinin anlamı nedir?",
    secenekler: ["Okudum", "İnandım", "Duydum", "Başladım"],
    dogru: 1,
    aciklama: "\"Âmentü\" kelimesi \"inandım\" anlamına gelir."
  },
  {
    id: "K4-02", kazanim: "4.2.4", tur: "bilgi", zorluk: 1,
    soru: "Âmentü duasında İslam'ın hangi temel konuları sayılır?",
    secenekler: ["Namaz vakitleri", "Sure isimleri", "İnanç esasları", "Bayram günleri"],
    dogru: 2,
    aciklama: "Âmentü duası, İslam'ın altı inanç esasını bir arada dile getirir."
  },
  {
    id: "K4-03", kazanim: "4.2.4", tur: "bilgi", zorluk: 1,
    soru: "Âmentü duasında sözü edilen \"ahiret günü\" hangi inanç esasıyla ilgilidir?",
    secenekler: ["Ahirete iman", "Kitaplara iman", "Meleklere iman", "Kadere iman"],
    dogru: 0,
    aciklama: "Âmentü duasındaki \"ahiret günü\" ifadesi ahirete imanı anlatır."
  },
  {
    id: "K4-04", kazanim: "4.2.4", tur: "bilgi", zorluk: 2,
    soru: "Âmentü duasındaki \"ve melâiketihî\" ifadesi neye inandığımızı anlatır?",
    secenekler: ["Peygamberlere", "Kitaplara", "Ahiret gününe", "Allah'ın meleklerine"],
    dogru: 3,
    aciklama: "\"Ve melâiketihî\" ifadesi \"ve meleklerine\" anlamına gelir; meleklere imanı anlatır."
  },
  {
    id: "K4-05", kazanim: "4.2.4", tur: "bilgi", zorluk: 2,
    soru: "Âmentü duasındaki \"ve kütübihî\" ifadesi neye inandığımızı anlatır?",
    secenekler: ["Allah'ın kitaplarına", "Meleklere", "Kadere", "Ahiret gününe"],
    dogru: 0,
    aciklama: "\"Ve kütübihî\" ifadesi \"ve kitaplarına\" anlamına gelir; kitaplara imanı anlatır."
  },
  {
    id: "K4-06", kazanim: "4.2.4", tur: "bilgi", zorluk: 2,
    soru: "Âmentü duasındaki \"ve rusülihî\" ifadesi neye inandığımızı anlatır?",
    secenekler: ["Kitaplarına", "Peygamberlerine", "Meleklerine", "Kadere"],
    dogru: 1,
    aciklama: "\"Ve rusülihî\" ifadesi \"ve peygamberlerine\" anlamına gelir; peygamberlere imanı anlatır."
  },
  {
    id: "K4-07", kazanim: "4.2.4", tur: "gunluk", zorluk: 1,
    soru: "Zehra, Âmentü duasını ezberledi ve anlamını öğrendi. Bu duayı okuyan bir Müslüman neyi dile getirmiş olur?",
    secenekler: [
      "Günlük ders programını",
      "Bayram tebriğini",
      "İnandığı temel esasları",
      "Yolculuk planını"
    ],
    dogru: 2,
    aciklama: "Âmentü duasını okuyan kişi, İslam'ın inanç esaslarına inandığını dile getirir."
  },
  {
    id: "K4-08", kazanim: "4.2.4", tur: "gunluk", zorluk: 2,
    soru: "Öğretmen, Âmentü duasının sonundaki \"Şahitlik ederim ki Allah'tan başka ilah yoktur...\" sözlerini açıkladı. Bu sözler İslam'ın hangi şartını hatırlatır?",
    secenekler: ["Oruç tutmak", "Zekât vermek", "Hacca gitmek", "Kelime-i şehadet getirmek"],
    dogru: 3,
    aciklama: "Âmentü duasının son bölümü kelime-i şehadettir. Kelime-i şehadet getirmek İslam'ın ilk şartıdır."
  },
  {
    id: "K4-09", kazanim: "4.2.4", tur: "gunluk", zorluk: 1,
    soru: "Kerem, Âmentü duasının \"Âmentü billâhi\" yani \"Allah'a inandım\" bölümünü okudu. Bu bölüm hangi inanç esasını anlatır?",
    secenekler: ["Meleklere iman", "Allah'a iman", "Kadere iman", "Kitaplara iman"],
    dogru: 1,
    aciklama: "\"Âmentü billâhi\" sözü \"Allah'a inandım\" demektir ve Allah'a imanı anlatır."
  },
  {
    id: "K4-10", kazanim: "4.2.4", tur: "gunluk", zorluk: 1,
    soru: "Elif, Âmentü duasında sayılan inanç esaslarını parmaklarıyla tek tek saydı. Elif kaç parmak kullanmıştır?",
    secenekler: ["Dört", "Sekiz", "On", "Altı"],
    dogru: 3,
    aciklama: "Âmentü duasında altı inanç esası sayılır: Allah, melekler, kitaplar, peygamberler, ahiret günü ve kader."
  }
];
