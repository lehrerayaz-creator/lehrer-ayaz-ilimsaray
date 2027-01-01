/* ========================================================================
   KELİME BULMA - OYUN MANTIĞI
   Türkçe karakterler tam desteklenir; harf karşılaştırması, JS'in
   yerelden bağımsız (locale-safe) olması için veri kaynağındaki
   hazır büyük harfler üzerinden birebir yapılır (toUpperCase KULLANILMAZ).
   ======================================================================== */
(function () {
  "use strict";

  var TOPLAM_KELIME = 8;
  var MAX_HATA = 6;

  var el = {
    ipucu: document.getElementById("kbIpucu"),
    gorselAlan: document.getElementById("kbGorselAlan"),
    kelimeSatir: document.getElementById("kbKelimeSatir"),
    klavye: document.getElementById("kbKlavye"),
    kelimeSayaci: document.getElementById("kelimeSayaci"),
    skorGosterge: document.getElementById("skorGosterge"),
    perdeBaslangic: document.getElementById("perdeBaslangic"),
    perdeSonuc: document.getElementById("perdeSonuc"),
    btnBasla: document.getElementById("btnBasla"),
    btnTekrar: document.getElementById("btnTekrar"),
    sonucEmoji: document.getElementById("sonucEmoji"),
    sonucBaslik: document.getElementById("sonucBaslik"),
    sonucMetni: document.getElementById("sonucMetni"),
    sonucYildizlar: document.getElementById("sonucYildizlar")
  };

  var durum = {
    oyunAktif: false,
    kelimeIndex: 0,
    skor: 0,
    kelimeler: [],
    mevcut: null,
    acikHarfler: null,
    hataSayisi: 0,
    gorselTip: "roket"
  };

  var harfDugmeleri = {};

  /* ---------------- Türkçe alfabe klavyesini oluştur (bir kez) ---------------- */
  function klavyeOlustur() {
    el.klavye.innerHTML = "";
    window.TURKCE_ALFABE.forEach(function (harf) {
      var btn = document.createElement("button");
      btn.className = "harf-tus";
      btn.type = "button";
      btn.textContent = harf;
      btn.addEventListener("click", function () { harfSec(harf, btn); });
      el.klavye.appendChild(btn);
      harfDugmeleri[harf] = btn;
    });
  }

  function klavyeSifirla() {
    window.TURKCE_ALFABE.forEach(function (harf) {
      var btn = harfDugmeleri[harf];
      btn.disabled = false;
      btn.classList.remove("dogru-tus", "yanlis-tus");
    });
  }

  /* ---------------- Görsel alan: roket ya da çiçek ---------------- */
  function gorselOlustur() {
    if (durum.gorselTip === "roket") {
      el.gorselAlan.innerHTML =
        '<div class="roket-govde">🚀</div>' +
        '<div class="roket-yakit-cerceve"><div class="roket-yakit-dolu" id="roketYakit" style="height:100%"></div></div>';
    } else {
      var yapraklar = "";
      for (var i = 0; i < MAX_HATA; i++) {
        var aci = Math.round((360 / MAX_HATA) * i);
        yapraklar += '<div class="yaprak" data-i="' + i + '" style="--aci:' + aci + 'deg"></div>';
      }
      el.gorselAlan.innerHTML =
        '<div class="cicek-alan">' + yapraklar + '<div class="cicek-merkez">🌼</div></div>';
    }
  }

  function gorseliGuncelle() {
    if (durum.gorselTip === "roket") {
      var yakit = document.getElementById("roketYakit");
      if (yakit) {
        var yuzde = Math.max(0, 100 - (durum.hataSayisi / MAX_HATA) * 100);
        yakit.style.height = yuzde + "%";
      }
    } else {
      var yapraklar = el.gorselAlan.querySelectorAll(".yaprak");
      yapraklar.forEach(function (y, i) {
        if (i < durum.hataSayisi) y.classList.add("solmus");
        else y.classList.remove("solmus");
      });
    }
  }

  /* ---------------- Kelime kutularını çiz ---------------- */
  function kelimeSatiriCiz() {
    el.kelimeSatir.innerHTML = "";
    var harfler = durum.mevcut.kelime.split("");
    harfler.forEach(function (ch) {
      var kutu = document.createElement("div");
      if (ch === " ") {
        kutu.className = "harf-kutu bosluk";
      } else {
        kutu.className = "harf-kutu";
        if (durum.acikHarfler.has(ch)) {
          kutu.textContent = ch;
          kutu.classList.add("acildi");
        }
      }
      el.kelimeSatir.appendChild(kutu);
    });
  }

  function guncelleGosterge() {
    el.skorGosterge.textContent = String(durum.skor);
    el.kelimeSayaci.textContent = Math.min(durum.kelimeIndex, TOPLAM_KELIME) + "/" + TOPLAM_KELIME;
  }

  /* ---------------- Yeni kelime başlat ---------------- */
  function yeniKelime() {
    durum.mevcut = durum.kelimeler[durum.kelimeIndex];
    durum.acikHarfler = new Set();
    durum.hataSayisi = 0;
    durum.gorselTip = (durum.kelimeIndex % 2 === 0) ? "roket" : "cicek";

    el.ipucu.textContent = durum.mevcut.ipucu;
    gorselOlustur();
    kelimeSatiriCiz();
    klavyeSifirla();
    guncelleGosterge();
  }

  /* ---------------- Harf seçimi ---------------- */
  function harfSec(harf, btn) {
    if (!durum.oyunAktif || btn.disabled) return;

    var harfler = durum.mevcut.kelime.split("");
    var bulundu = harfler.indexOf(harf) !== -1;

    btn.disabled = true;

    if (bulundu) {
      btn.classList.add("dogru-tus");
      durum.acikHarfler.add(harf);
      kelimeSatiriCiz();
      DinOyun.Ses.dogru();

      var tamamlandiMi = harfler.every(function (ch) {
        return ch === " " || durum.acikHarfler.has(ch);
      });
      if (tamamlandiMi) {
        kelimeyiTamamla(true);
      }
    } else {
      btn.classList.add("yanlis-tus");
      durum.hataSayisi += 1;
      DinOyun.Ses.yanlis();
      DinOyun.sarsintiEkle(el.gorselAlan, "sarsili");
      gorseliGuncelle();

      if (durum.hataSayisi >= MAX_HATA) {
        kelimeyiTamamla(false);
      }
    }
  }

  function tumHarfleriAc() {
    durum.mevcut.kelime.split("").forEach(function (ch) {
      if (ch !== " ") durum.acikHarfler.add(ch);
    });
    kelimeSatiriCiz();
  }

  function kelimeyiTamamla(basarili) {
    durum.oyunAktif = false;

    if (basarili) {
      durum.skor += 1;
      guncelleGosterge();
      DinOyun.Ses.kazandi();
      DinOyun.konfetiPatlat(40);
    } else {
      tumHarfleriAc();
      DinOyun.Ses.bitti();
    }

    setTimeout(ilerle, basarili ? 1200 : 1600);
  }

  function ilerle() {
    durum.kelimeIndex += 1;
    guncelleGosterge();
    if (durum.kelimeIndex >= TOPLAM_KELIME) {
      oyunuBitirSonuc();
    } else {
      durum.oyunAktif = true;
      yeniKelime();
    }
  }

  function oyunuBitirSonuc() {
    var oran = durum.skor / TOPLAM_KELIME;
    var yildizSayisi = oran >= 0.85 ? 3 : (oran >= 0.5 ? 2 : (oran > 0 ? 1 : 0));

    el.sonucEmoji.textContent = yildizSayisi >= 2 ? "🏆" : "🌟";
    el.sonucBaslik.textContent = "Kelime Bulma Tamamlandı!";
    el.sonucMetni.textContent = "Skorun: " + durum.skor + " / " + TOPLAM_KELIME;
    if (window.Sampiyon) Sampiyon.bitir({ ham: 1000 * durum.skor / TOPLAM_KELIME, dogru: durum.skor, yanlis: TOPLAM_KELIME - durum.skor });

    var yildizlar = "";
    for (var i = 0; i < 3; i++) yildizlar += (i < yildizSayisi) ? "⭐" : "☆";
    el.sonucYildizlar.textContent = yildizlar;

    if (yildizSayisi >= 2) DinOyun.konfetiPatlat(70);

    el.perdeSonuc.classList.remove("gizli");
  }

  function oyunuBaslat() {
    durum.skor = 0;
    durum.kelimeIndex = 0;
    durum.kelimeler = DinOyun.rastgeleSec(window.KELIME_HAVUZU, TOPLAM_KELIME);
    durum.oyunAktif = true;

    el.perdeBaslangic.classList.add("gizli");
    el.perdeSonuc.classList.add("gizli");

    guncelleGosterge();
    yeniKelime();
  }

  /* ---------------- Fiziksel klavye ile de harf seçilebilsin ---------------- */
  document.addEventListener("keydown", function (e) {
    if (!durum.oyunAktif) return;
    var tus = e.key;
    if (!tus || tus.length !== 1) return;
    var harf = tus.toLocaleUpperCase("tr-TR");
    if (harfDugmeleri[harf] && !harfDugmeleri[harf].disabled) {
      harfSec(harf, harfDugmeleri[harf]);
    }
  });

  /* ---------------- Düğmeler ---------------- */
  el.btnBasla.addEventListener("click", function () {
    DinOyun.Ses.tikla();
    oyunuBaslat();
  });
  el.btnTekrar.addEventListener("click", function () {
    DinOyun.Ses.tikla();
    oyunuBaslat();
  });

  DinOyun.sesDugmesiKur("btnSes");
  DinOyun.tamEkranDugmesiKur("btnTamEkran");

  klavyeOlustur();
})();
