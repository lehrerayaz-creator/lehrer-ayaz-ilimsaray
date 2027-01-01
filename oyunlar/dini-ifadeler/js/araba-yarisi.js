/* ========================================================================
   ARABA YARIŞI - OYUN MANTIĞI
   ======================================================================== */
(function () {
  "use strict";

  var TOPLAM_SORU = 10;
  var CAN_BASLANGIC = 3;
  var TUR_SURESI_MS = 4200;   // tabelaların yukarıdan aşağı inme süresi
  var KONTROL_ORANI = 0.74;   // tabelaların arabaya ulaştığı an (oran)

  var el = {
    yol: document.getElementById("yol"),
    araba: document.getElementById("araba"),
    soruMetni: document.getElementById("soruMetni"),
    soruNo: document.getElementById("soruNo"),
    soruSayaci: document.getElementById("soruSayaci"),
    canGosterge: document.getElementById("canGosterge"),
    skorGosterge: document.getElementById("skorGosterge"),
    perdeBaslangic: document.getElementById("perdeBaslangic"),
    perdeSonuc: document.getElementById("perdeSonuc"),
    btnBasla: document.getElementById("btnBasla"),
    btnTekrar: document.getElementById("btnTekrar"),
    btnSol: document.getElementById("btnSol"),
    btnSag: document.getElementById("btnSag"),
    sonucEmoji: document.getElementById("sonucEmoji"),
    sonucBaslik: document.getElementById("sonucBaslik"),
    sonucMetni: document.getElementById("sonucMetni"),
    sonucYildizlar: document.getElementById("sonucYildizlar")
  };

  var durum = {
    serit: 1,
    can: CAN_BASLANGIC,
    skor: 0,
    soruIndex: 0,
    sorular: [],
    oyunAktif: false,
    turZamanlayici: null,
    turTimeout: null,
    devamTimeout: null
  };

  function guncelleGosterge() {
    el.canGosterge.textContent = "❤️".repeat(Math.max(durum.can, 0)) + "🖤".repeat(CAN_BASLANGIC - Math.max(durum.can, 0));
    el.skorGosterge.textContent = String(durum.skor);
    el.soruSayaci.textContent = Math.min(durum.soruIndex, TOPLAM_SORU) + "/" + TOPLAM_SORU;
  }

  function araciYerlestir(serit) {
    durum.serit = Math.max(0, Math.min(2, serit));
    var yuzde = durum.serit * 33.333 + 16.6665;
    el.araba.style.left = yuzde + "%";
  }

  function eskiTabelalariTemizle() {
    var eskiler = el.yol.querySelectorAll(".tabela");
    eskiler.forEach(function (t) { t.parentNode.removeChild(t); });
  }

  function yeniTur() {
    if (!durum.oyunAktif) return;

    if (durum.soruIndex >= TOPLAM_SORU) {
      oyunuBitir();
      return;
    }

    eskiTabelalariTemizle();

    var soru = durum.sorular[durum.soruIndex];
    el.soruMetni.textContent = soru.soru;
    el.soruNo.textContent = String(durum.soruIndex + 1);
    guncelleGosterge();

    var seritler = [0, 1, 2];
    soru.secenekler.forEach(function (metin, i) {
      var tabela = document.createElement("div");
      tabela.className = "tabela";
      tabela.textContent = metin;
      tabela.style.left = "calc(" + (seritler[i] * 33.333) + "% + 8px)";
      tabela.dataset.serit = String(seritler[i]);
      tabela.dataset.dogru = (i === soru.dogruIndex) ? "1" : "0";
      el.yol.appendChild(tabela);

      // Bir sonraki frame'de animasyonu başlat (geçiş uygulanabilsin diye)
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          tabela.style.transitionDuration = (TUR_SURESI_MS / 1000) + "s";
          tabela.style.top = "112%";
        });
      });
    });

    var kontrolMs = TUR_SURESI_MS * KONTROL_ORANI;
    durum.turTimeout = setTimeout(function () {
      kontrolEt(soru);
    }, kontrolMs);
  }

  function kontrolEt(soru) {
    if (!durum.oyunAktif) return;

    var tabelalar = el.yol.querySelectorAll(".tabela");
    var dogruTabela = null;
    tabelalar.forEach(function (t) {
      if (t.dataset.dogru === "1") dogruTabela = t;
      if (parseInt(t.dataset.serit, 10) === durum.serit) {
        t.classList.add(t.dataset.dogru === "1" ? "dogru-vurgula" : "yanlis-vurgula");
      }
    });

    var dogruSerit = dogruTabela ? parseInt(dogruTabela.dataset.serit, 10) : -1;

    if (durum.serit === dogruSerit) {
      durum.skor += 1;
      DinOyun.Ses.dogru();
    } else {
      durum.can -= 1;
      DinOyun.Ses.yanlis();
      DinOyun.sarsintiEkle(el.araba, "sarsili");
    }

    guncelleGosterge();
    durum.soruIndex += 1;

    if (durum.can <= 0) {
      durum.devamTimeout = setTimeout(oyunuBitir, 500);
      return;
    }

    durum.devamTimeout = setTimeout(yeniTur, 650);
  }

  function oyunuBitir() {
    durum.oyunAktif = false;
    eskiTabelalariTemizle();
    clearTimeout(durum.turTimeout);
    clearTimeout(durum.devamTimeout);

    var basarili = durum.can > 0;
    el.sonucEmoji.textContent = basarili ? "🏆" : "🚧";
    el.sonucBaslik.textContent = basarili ? "Yarışı Tamamladın!" : "Yarış Bitti!";
    el.sonucMetni.textContent = "Skorun: " + durum.skor + " / " + TOPLAM_SORU;
    if (window.Sampiyon) Sampiyon.bitir({ ham: 1000 * durum.skor / TOPLAM_SORU, dogru: durum.skor, yanlis: TOPLAM_SORU - durum.skor });

    var oran = durum.skor / TOPLAM_SORU;
    var yildizSayisi = oran >= 0.9 ? 3 : (oran >= 0.6 ? 2 : (oran > 0 ? 1 : 0));
    var yildizlar = "";
    for (var i = 0; i < 3; i++) yildizlar += (i < yildizSayisi) ? "⭐" : "☆";
    el.sonucYildizlar.textContent = yildizlar;

    if (basarili && yildizSayisi >= 2) {
      DinOyun.Ses.kazandi();
      DinOyun.konfetiPatlat(70);
    } else {
      DinOyun.Ses.bitti();
    }

    el.perdeSonuc.classList.remove("gizli");
  }

  function oyunuBaslat() {
    durum.serit = 1;
    durum.can = CAN_BASLANGIC;
    durum.skor = 0;
    durum.soruIndex = 0;
    durum.sorular = DinOyun.rastgeleSec(window.SORU_HAVUZU, TOPLAM_SORU).map(DinOyun.soruHazirla);
    durum.oyunAktif = true;

    araciYerlestir(1);
    guncelleGosterge();
    el.perdeBaslangic.classList.add("gizli");
    el.perdeSonuc.classList.add("gizli");

    yeniTur();
  }

  /* ---------------- Kontroller ---------------- */
  document.addEventListener("keydown", function (e) {
    if (!durum.oyunAktif) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      araciYerlestir(durum.serit - 1);
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      araciYerlestir(durum.serit + 1);
    }
  });

  el.yol.querySelectorAll(".serit-alan").forEach(function (alan) {
    alan.addEventListener("click", function () {
      if (!durum.oyunAktif) return;
      araciYerlestir(parseInt(alan.dataset.serit, 10));
    });
  });

  el.btnSol.addEventListener("click", function () {
    if (!durum.oyunAktif) return;
    araciYerlestir(durum.serit - 1);
  });
  el.btnSag.addEventListener("click", function () {
    if (!durum.oyunAktif) return;
    araciYerlestir(durum.serit + 1);
  });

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

  araciYerlestir(1);
  guncelleGosterge();
})();
