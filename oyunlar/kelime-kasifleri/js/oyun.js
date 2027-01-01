"use strict";

const el = id => document.getElementById(id);
const alfabe = [..."ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ"];
const simgeler = [["●", "Daire"], ["◆", "Elmas"], ["★", "Yıldız"], ["■", "Kare"], ["▲", "Üçgen"]];
const harf = metin => metin.toLocaleUpperCase("tr-TR").replaceAll("Â", "A").replaceAll("Î", "İ").replaceAll("Û", "U");
const ayirac = karakter => /[ '\u2019-]/u.test(karakter);
const kimlik = gorev => harf(gorev.cevap).replace(/[ '\u2019-]/gu, "");
const dugme = (yazi, islem, sinif) => {
  const nesne = document.createElement("button");
  nesne.type = "button";
  nesne.className = sinif;
  nesne.textContent = yazi;
  nesne.onclick = islem;
  return nesne;
};

let gecersiz = 0;
const konular = window.DKAB_SORULAR.map(konu => {
  const gorevler = konu.gorevler.filter(gorev => {
    const cevap = kimlik(gorev);
    const gecerli = cevap && [...cevap].every(h => alfabe.includes(h));
    if (!gecerli) gecersiz++;
    return gecerli;
  }).map(gorev => ({ ...gorev, konu }));
  return { ...konu, gorevler };
});

const karistir = liste => {
  const kopya = [...liste];
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
  }
  return kopya;
};
const seciliMod = () => document.querySelector('input[name="mod"]:checked').value;
const tumEkranlar = ["ekranBaslangic", "ekranOyun", "ekranSonuc"];
let tur;
let zamanlayici;
let etkinModal;
let oncekiOdak;
let sesAcik = false;
let sesBaglami;

function sesCal(dogru) {
  if (!sesAcik) return;
  try {
    sesBaglami ||= new AudioContext();
    void sesBaglami.resume();
    const ton = sesBaglami.createOscillator();
    const ses = sesBaglami.createGain();
    const an = sesBaglami.currentTime;
    ton.frequency.value = dogru ? 520 : 220;
    ses.gain.setValueAtTime(.08, an);
    ses.gain.exponentialRampToValueAtTime(.001, an + .12);
    ton.connect(ses).connect(sesBaglami.destination);
    ton.start(an);
    ton.stop(an + .12);
  } catch (hata) {
    console.warn("Oyun sesi başlatılamadı.", hata);
  }
}

function ekranAc(id) {
  tumEkranlar.forEach(ekran => { el(ekran).hidden = ekran !== id; });
}

function tabloKur(id, sec) {
  const tablo = el(id);
  tablo.removeAttribute("role");
  tablo.replaceChildren();
  const kose = document.createElement("span");
  kose.className = "koordinat";
  tablo.append(kose);
  for (let i = 1; i <= 6; i++) {
    const sutun = document.createElement("span");
    sutun.className = "koordinat";
    sutun.textContent = i;
    tablo.append(sutun);
  }
  simgeler.forEach(([simge, ad], satir) => {
    const baslik = document.createElement("span");
    baslik.className = "koordinat satir";
    baslik.textContent = simge;
    baslik.title = ad;
    tablo.append(baslik);
    for (let sutun = 0; sutun < 6; sutun++) {
      const karakter = alfabe[satir * 6 + sutun];
      const hucre = karakter ? dugme(karakter, () => sec(karakter), "harf") : document.createElement("span");
      if (karakter) {
        hucre.dataset.harf = karakter;
        hucre.setAttribute("aria-label", `${karakter}, ${ad} satırı, ${sutun + 1}. sütun`);
      }
      tablo.append(hucre);
    }
  });
}

function koordinat(karakter) {
  const sira = alfabe.indexOf(harf(karakter));
  const [simge, ad] = simgeler[Math.floor(sira / 6)];
  return `${sira % 6 + 1}. sütun · ${simge} ${ad} satırı`;
}

function listeHazirla(konu, mod) {
  const gruplar = konu ? [konu] : konular;
  const kullanilan = new Set();
  const listeler = gruplar.map((grup, indis) => {
    const adet = konu ? (mod === "yaris" ? 8 : Infinity) :
      (mod === "yaris" ? (indis < 2 ? 4 : 2) : 3);
    const sonuc = [];
    for (const gorev of karistir(grup.gorevler)) {
      const anahtar = kimlik(gorev);
      if (sonuc.length === adet) break;
      if (kullanilan.has(anahtar)) continue;
      kullanilan.add(anahtar);
      sonuc.push(gorev);
    }
    return sonuc;
  });
  if (mod !== "yaris") return karistir(listeler.flat());
  const ciftler = listeler.flatMap(liste =>
    Array.from({ length: Math.floor(liste.length / 2) }, (_, i) => liste.slice(i * 2, i * 2 + 2))
  );
  return karistir(ciftler).flat();
}

function menuHazirla() {
  const mod = seciliMod();
  el("oyuncuAyarlari").hidden = mod !== "yaris";
  const konuListesi = el("konuListesi");
  konuListesi.replaceChildren();
  for (const konu of [null, ...konular]) {
    const baslat = dugme(konu ? konu.baslik : "Karışık Ünite Turu", () => {
      const adlar = [1, 2].map(i => el(`oyuncu${i}`).value.trim() || `${i}. Oyuncu`);
      turBaslat(listeHazirla(konu, mod), mod, adlar, konu);
    }, "konu-dugme");
    baslat.disabled = listeHazirla(konu, mod).length === 0;
    konuListesi.append(baslat);
  }
  el("bankaUyari").hidden = !gecersiz;
  el("bankaUyari").textContent = `${gecersiz} görev, cevap harfleri geçersiz olduğu için atlandı.`;
}

function turBaslat(gorevler, mod, adlar, konu) {
  if (!gorevler.length) return;
  clearInterval(zamanlayici);
  tur = { gorevler, asilListe: gorevler, mod, adlar, konu, sira: 0, puanlar: [0, 0], can: 3, kayitlar: [] };
  ekranAc("ekranOyun");
  soruyuAc();
}

function skorGoster() {
  const yaris = tur.mod === "yaris";
  const tablo = el("skorTablosu");
  const sira = el("siraYazi");
  tablo.hidden = sira.hidden = !yaris;
  if (!yaris) return;
  tablo.replaceChildren();
  tur.adlar.forEach((ad, oyuncu) => {
    const kutu = document.createElement("div");
    kutu.className = oyuncu === tur.sira % 2 ? "skor sirada" : "skor";
    const isim = document.createElement("span");
    isim.textContent = `${oyuncu + 1}. ${ad}`;
    const puan = document.createElement("strong");
    puan.textContent = tur.puanlar[oyuncu];
    kutu.append(isim, puan);
    tablo.append(kutu);
  });
  sira.textContent = `Sıra ${tur.sira % 2 + 1}. oyuncuda · ${tur.adlar[tur.sira % 2]}`;
}

function soruyuAc() {
  tur.gorev = tur.gorevler[tur.sira];
  tur.karakterler = [...tur.gorev.cevap];
  tur.konum = tur.karakterler.findIndex(karakter => !ayirac(karakter));
  tur.bitti = tur.hata = tur.ipucu = false;
  tur.sonSecim = null;
  el("kelimePerde").hidden = true;
  el("konuRozet").textContent = tur.gorev.konu.kisa;
  el("ilerlemeYazi").textContent = `${tur.sira + 1} / ${tur.gorevler.length}`;
  el("ilerlemeCubuk").style.width = `${100 * tur.sira / tur.gorevler.length}%`;
  el("tanim").textContent = tur.gorev.ipucu;
  el("geriBildirim").textContent = "";
  el("ipucuYazi").textContent = "";
  el("meydanBilgi").hidden = tur.mod !== "meydan";
  el("btnDua").disabled = tur.mod === "yaris";
  el("tanim").tabIndex = -1;
  skorGoster();
  kutulariGoster();
  el("tanim").focus();

  if (tur.mod === "meydan") {
    tur.sonAn = Date.now() + 45000;
    el("canlar").textContent = `${tur.can} can`;
    saatiGuncelle();
    zamanlayici = setInterval(saatiGuncelle, 200);
  }
}

function kutulariGoster() {
  const kutular = el("cevapKutulari");
  kutular.replaceChildren();
  let kelime = document.createElement("span");
  kelime.className = "cevap-kelime";
  kutular.append(kelime);
  tur.karakterler.forEach((karakter, indis) => {
    if (karakter === " ") {
      kelime = document.createElement("span");
      kelime.className = "cevap-kelime";
      kutular.append(kelime);
      return;
    }
    const kutu = document.createElement("span");
    const gorunur = indis < tur.konum || ayirac(karakter);
    kutu.className = `cevap-harf${indis === tur.konum ? " hedef" : ""}${ayirac(karakter) ? " ayirac" : ""}`;
    kutu.textContent = gorunur ? karakter : "";
    kutu.setAttribute("aria-label", gorunur ? karakter : "Boş harf");
    kelime.append(kutu);
  });
}

function saatiGuncelle() {
  const kalan = Math.max(0, Math.ceil((tur.sonAn - Date.now()) / 1000));
  el("sureYazi").textContent = kalan;
  el("sureHalka").style.strokeDasharray = `${kalan * 97.4 / 45} 97.4`;
  if (!kalan) {
    tur.can--;
    el("canlar").textContent = `${tur.can} can`;
    kelimeSonu("Süre doldu");
  }
}

function harfSec(karakter) {
  if (!tur || tur.bitti || etkinModal || el("ekranOyun").hidden) return;
  const an = performance.now();
  if (tur.sonSecim?.karakter === karakter && an - tur.sonSecim.an < 275) return;
  tur.sonSecim = { karakter, an };
  if (karakter !== harf(tur.karakterler[tur.konum])) {
    tur.hata = true;
    sesCal(false);
    el("geriBildirim").textContent = "Bu harf burada değil. Bir daha dene.";
    if (tur.mod === "meydan") {
      tur.can--;
      el("canlar").textContent = `${tur.can} can`;
      if (!tur.can) kelimeSonu("Canlar bitti");
    }
    return;
  }
  sesCal(true);
  do { tur.konum++; } while (ayirac(tur.karakterler[tur.konum] || ""));
  el("geriBildirim").textContent = "";
  el("ipucuYazi").textContent = "";
  kutulariGoster();
  if (tur.konum === tur.karakterler.length) kelimeSonu("Çözüldü", true);
}

function ipucuGoster() {
  if (!tur || tur.bitti) return;
  tur.ipucu = true;
  el("ipucuYazi").textContent = koordinat(tur.karakterler[tur.konum]);
}

function kelimeSonu(durum, dogru = false) {
  if (tur.bitti) return;
  tur.bitti = true;
  clearInterval(zamanlayici);
  const oyuncu = tur.sira % 2;
  const kazanilan = dogru ? (tur.ipucu ? 1 : 2) : 0;
  tur.kayitlar.push({ gorev: tur.gorev, dogru, tekrar: !dogru || tur.hata || tur.ipucu });
  if (tur.mod === "yaris") {
    tur.puanlar[oyuncu] += kazanilan;
    skorGoster();
  }
  el("kelimeDurum").textContent = dogru && tur.mod === "yaris" ? `${durum} · +${kazanilan} puan` : durum;
  el("kelimeBaslik").textContent = tur.gorev.cevap;
  el("kelimeAciklama").textContent = tur.gorev.aciklama;
  const son = tur.sira + 1 === tur.gorevler.length || !tur.can;
  el("btnSonraki").textContent = son ? "Sonuçları Gör" : tur.mod === "yaris" ? "Sırayı Devret" : "Sonraki Kelime";
  el("kelimePerde").hidden = false;
  el("btnSonraki").focus();
}

function sonuclariGoster() {
  ekranAc("ekranSonuc");
  el("btnDua").disabled = false;
  const yaris = tur.mod === "yaris";
  const [bir, iki] = tur.puanlar;
  if (window.Sampiyon) {
    const dogru = o => tur.kayitlar.filter((k, i) => k.dogru && (o < 0 || i % 2 === o)).length, n = tur.gorevler.length;
    Sampiyon.bitir(yaris ? [0, 1].map(o => ({ ham: 1000 * tur.puanlar[o] / Math.max(6, n), dogru: dogru(o), yanlis: Math.round(n / 2) - dogru(o) })) :
      { ham: 1000 * dogru(-1) / Math.max(5, n), dogru: dogru(-1), yanlis: n - dogru(-1) });
  }
  el("sonucBaslik").textContent = !yaris ? "Tur Sonucu" :
    bir === iki ? "Berabere!" : `${tur.adlar[bir > iki ? 0 : 1]} kazandı!`;
  el("sonucOzet").textContent = yaris ?
    `1. ${tur.adlar[0]} · ${bir} puan | 2. ${tur.adlar[1]} · ${iki} puan` :
    `${tur.kayitlar.filter(kayit => kayit.dogru).length} / ${tur.gorevler.length} kelime çözüldü`;
  const alan = el("sonucKonular");
  alan.replaceChildren();
  const tekrar = tur.kayitlar.filter(kayit => kayit.tekrar).map(kayit => kayit.gorev);
  el("btnTekrarEt").hidden = !tekrar.length;
  el("btnTekrarEt").textContent = yaris ? "Birlikte Tekrar Et" : "Tekrar Et";
  el("btnTekrarEt").onclick = () => turBaslat(tekrar, "sinif", tur.adlar, tur.konu);
  for (const konu of konular) {
    const kayitlar = tur.kayitlar.filter(kayit => kayit.gorev.konu.id === konu.id);
    if (!kayitlar.length) continue;
    const kutu = document.createElement("section");
    kutu.className = "kutu";
    const baslik = document.createElement("h2");
    baslik.textContent = konu.baslik;
    const liste = document.createElement("ul");
    kayitlar.forEach(kayit => {
      const satir = document.createElement("li");
      satir.textContent = `${kayit.gorev.cevap} · ${kayit.tekrar ? "Tekrar et" : "Çözüldü"}`;
      liste.append(satir);
    });
    kutu.append(baslik, liste);
    alan.append(kutu);
  }
  el("sonucBaslik").tabIndex = -1;
  el("sonucBaslik").focus();
}

function menuyeDon() {
  clearInterval(zamanlayici);
  el("kelimePerde").hidden = true;
  el("btnDua").disabled = false;
  ekranAc("ekranBaslangic");
  el("btnAnaMenuLogo").focus();
}

function modalAc(id, kaynak) {
  oncekiOdak = kaynak;
  etkinModal = el(id);
  etkinModal.hidden = false;
  el("uygulama").inert = true;
  etkinModal.querySelector("button").focus();
}

function modalKapat() {
  if (!etkinModal) return;
  etkinModal.hidden = true;
  etkinModal = null;
  el("uygulama").inert = false;
  oncekiOdak?.focus();
}

function duaHazirla() {
  const dua = window.DKAB_DUA;
  el("duaGiris").textContent = dua.giris;
  el("duaArapca").textContent = dua.arapca.join("\n");
  for (const [id, satirlar] of [["duaOkunus", dua.okunus], ["duaAnlam", dua.anlam]]) {
    for (const satir of satirlar) {
      const madde = document.createElement("li");
      madde.textContent = satir;
      el(id).append(madde);
    }
  }
  el("duaKaynak").textContent = `${window.DKAB_KAYNAK.kitap} · 2. ünite · s. ${dua.sayfa}`;
}

tabloKur("tablo", harfSec);
tabloKur("denemeTablo", karakter => {
  el("denemeSonuc").textContent = karakter === "C" ? "Doğru! Bulduğun harf C." : "3. sütun ve daire satırını tekrar kontrol et.";
});
el("denemeSoru").textContent = `Bu koordinattaki harfi seç: ${koordinat("C")}.`;
duaHazirla();
menuHazirla();
ekranAc("ekranBaslangic");

for (const radyo of document.querySelectorAll('input[name="mod"]')) radyo.onchange = menuHazirla;
for (const id of ["btnAnaMenuLogo", "btnMenuyeDon", "btnSonucMenu"]) el(id).onclick = menuyeDon;
for (const id of ["btnYenidenBaslat", "btnYeniTur"]) {
  el(id).onclick = () => turBaslat(tur.asilListe, tur.mod, tur.adlar, tur.konu);
}
for (const dugme of document.querySelectorAll("[data-kapat]")) dugme.onclick = modalKapat;
el("btnYardim").onclick = () => modalAc("modalYardim", el("btnYardim"));
el("btnDua").onclick = () => modalAc("modalDua", el("btnDua"));
el("btnSes").onclick = () => {
  sesAcik = !sesAcik;
  el("btnSes").setAttribute("aria-pressed", sesAcik);
  el("sesIkon").textContent = sesAcik ? "🔊" : "🔇";
  el("sesEtiket").textContent = sesAcik ? "Ses Açık" : "Ses Kapalı";
  if (sesAcik) sesCal(true);
};
el("btnTamEkran").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    el("bildirim").textContent = "Tam ekran için F11 tuşunu kullanabilirsiniz.";
    el("bildirim").hidden = false;
    setTimeout(() => { el("bildirim").hidden = true; }, 3500);
  }
};
document.addEventListener("fullscreenchange", () => {
  el("btnTamEkran").querySelector(".etiket").textContent = document.fullscreenElement ? "Tam Ekrandan Çık" : "Tam Ekran";
});
el("btnIpucu").onclick = ipucuGoster;
el("btnPas").onclick = () => kelimeSonu("Pas geçildi");
el("btnSonraki").onclick = () => {
  tur.sira++;
  if (tur.sira === tur.gorevler.length || !tur.can) {
    el("kelimePerde").hidden = true;
    sonuclariGoster();
  } else {
    soruyuAc();
  }
};

document.addEventListener("keydown", olay => {
  if (etkinModal) {
    if (olay.key === "Escape") modalKapat();
    return;
  }
  if (el("ekranOyun").hidden || tur.bitti || olay.repeat || olay.ctrlKey || olay.altKey || olay.metaKey) return;
  if (olay.key === "?") ipucuGoster();
  else if (olay.target.matches("#tablo .harf") && olay.key.startsWith("Arrow")) {
    const indis = alfabe.indexOf(olay.target.dataset.harf);
    const adim = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[olay.key];
    const yeniHarf = alfabe[indis + adim];
    if (yeniHarf) el("tablo").querySelector(`[data-harf="${yeniHarf}"]`).focus();
    olay.preventDefault();
  } else if (olay.key.length === 1 && alfabe.includes(harf(olay.key))) {
    harfSec(harf(olay.key));
  }
});
