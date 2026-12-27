/* ========================================================================
   ORTAK YARDIMCI FONKSİYONLAR
   Tüm oyunlarda kullanılan; ses, tam ekran, karıştırma, konfeti gibi
   ortak işlevleri içerir. Hiçbir harici kütüphane veya dosya kullanmaz.
   ======================================================================== */

var DinOyun = (function () {

  /* ---------------- Güvenli yerel depolama ---------------- */
  function depoOku(anahtar, varsayilan) {
    try {
      var deger = window.localStorage.getItem(anahtar);
      if (deger === null) return varsayilan;
      return deger;
    } catch (e) {
      return varsayilan;
    }
  }
  function depoYaz(anahtar, deger) {
    try { window.localStorage.setItem(anahtar, deger); } catch (e) { /* yoksay */ }
  }

  /* ---------------- Ses (Web Audio API ile, dosya kullanmadan) ---------------- */
  var sesAcik = depoOku("din_oyun_ses", "1") !== "0";
  var sesBaglami = null;

  function baglamAl() {
    if (!sesBaglami) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      sesBaglami = new AC();
    }
    if (sesBaglami.state === "suspended") {
      sesBaglami.resume();
    }
    return sesBaglami;
  }

  function biples(frekanslar, sureMs, tip) {
    if (!sesAcik) return;
    var ctx = baglamAl();
    if (!ctx) return;
    var suan = ctx.currentTime;
    frekanslar.forEach(function (f, i) {
      var osc = ctx.createOscillator();
      var kazanc = ctx.createGain();
      osc.type = tip || "sine";
      osc.frequency.value = f;
      var baslangic = suan + i * (sureMs / 1000);
      kazanc.gain.setValueAtTime(0.0001, baslangic);
      kazanc.gain.exponentialRampToValueAtTime(0.28, baslangic + 0.02);
      kazanc.gain.exponentialRampToValueAtTime(0.0001, baslangic + sureMs / 1000);
      osc.connect(kazanc);
      kazanc.connect(ctx.destination);
      osc.start(baslangic);
      osc.stop(baslangic + sureMs / 1000 + 0.02);
    });
  }

  var Ses = {
    dogru: function () { biples([523, 659, 784], 0.13, "sine"); },
    yanlis: function () { biples([220, 160], 0.16, "sawtooth"); },
    tikla: function () { biples([440], 0.05, "square"); },
    kazandi: function () { biples([523, 659, 784, 1046], 0.16, "sine"); },
    bitti: function () { biples([392, 330, 262], 0.22, "triangle"); },
    acikMi: function () { return sesAcik; },
    ayarla: function (acik) {
      sesAcik = !!acik;
      depoYaz("din_oyun_ses", sesAcik ? "1" : "0");
    },
    degistir: function () {
      Ses.ayarla(!sesAcik);
      return sesAcik;
    }
  };

  /* ---------------- Ses düğmesini sayfaya bağla ---------------- */
  function sesDugmesiKur(id) {
    var dugme = document.getElementById(id);
    if (!dugme) return;
    function guncelle() {
      dugme.textContent = Ses.acikMi() ? "🔊" : "🔇";
    }
    guncelle();
    dugme.addEventListener("click", function () {
      Ses.degistir();
      guncelle();
      Ses.tikla();
    });
  }

  /* ---------------- Tam ekran düğmesini sayfaya bağla ---------------- */
  function tamEkranDugmesiKur(id) {
    var dugme = document.getElementById(id);
    if (!dugme) return;
    dugme.addEventListener("click", function () {
      Ses.tikla();
      try {
        if (!document.fullscreenElement) {
          var el = document.documentElement;
          if (el.requestFullscreen) el.requestFullscreen();
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        } else {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
      } catch (e) { /* tam ekran desteklenmiyor olabilir, sorun değil */ }
    });
  }

  /* ---------------- Diziyi karıştır (Fisher-Yates) ---------------- */
  function karistir(dizi) {
    var kopya = dizi.slice();
    for (var i = kopya.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var gecici = kopya[i];
      kopya[i] = kopya[j];
      kopya[j] = gecici;
    }
    return kopya;
  }

  /* ---------------- Havuzdan N adet rastgele eleman seç ---------------- */
  function rastgeleSec(dizi, adet) {
    var karisik = karistir(dizi);
    return karisik.slice(0, Math.min(adet, karisik.length));
  }

  /* ---------------- Soruların cevap sırasını da karıştır ---------------- */
  function soruHazirla(soruNesnesi) {
    var siralar = [0, 1, 2].map(function (i) { return i; });
    var karisikSira = karistir(siralar);
    var yeniSecenekler = karisikSira.map(function (i) { return soruNesnesi.secenekler[i]; });
    var yeniDogruIndex = karisikSira.indexOf(soruNesnesi.dogruIndex);
    return {
      soru: soruNesnesi.soru,
      secenekler: yeniSecenekler,
      dogruIndex: yeniDogruIndex
    };
  }

  /* ---------------- Konfeti / kutlama efekti ---------------- */
  var KONFETI_RENKLERI = ["#ff9f43", "#2ecc71", "#4d96ff", "#a06bff", "#ff6b6b", "#ffd93d"];

  function konfetiPatlat(adet) {
    adet = adet || 60;
    var genislik = window.innerWidth;
    for (var i = 0; i < adet; i++) {
      (function () {
        var parca = document.createElement("div");
        parca.className = "konfeti";
        var sol = Math.random() * genislik;
        var gecikme = Math.random() * 0.4;
        var sure = 1.6 + Math.random() * 1.4;
        var renk = KONFETI_RENKLERI[Math.floor(Math.random() * KONFETI_RENKLERI.length)];
        parca.style.left = sol + "px";
        parca.style.background = renk;
        parca.style.animationDuration = sure + "s";
        parca.style.animationDelay = gecikme + "s";
        parca.style.borderRadius = (Math.random() > 0.5) ? "50%" : "3px";
        document.body.appendChild(parca);
        setTimeout(function () {
          if (parca.parentNode) parca.parentNode.removeChild(parca);
        }, (sure + gecikme) * 1000 + 200);
      })();
    }
  }

  /* ---------------- Basit yardımcı: elemanı kısa süre "sallama" ---------------- */
  function sarsintiEkle(el, sinif) {
    sinif = sinif || "sars";
    el.classList.remove(sinif);
    // reflow tetikle ki animasyon tekrar başlasın
    void el.offsetWidth;
    el.classList.add(sinif);
  }

  return {
    Ses: Ses,
    sesDugmesiKur: sesDugmesiKur,
    tamEkranDugmesiKur: tamEkranDugmesiKur,
    karistir: karistir,
    rastgeleSec: rastgeleSec,
    soruHazirla: soruHazirla,
    konfetiPatlat: konfetiPatlat,
    sarsintiEkle: sarsintiEkle,
    depoOku: depoOku,
    depoYaz: depoYaz
  };
})();
