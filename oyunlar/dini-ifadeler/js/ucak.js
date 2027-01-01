/* ========================================================================
   UÇAK OYUNU - OYUN MANTIĞI
   Canvas tabanlı; klavye, fare ve dokunmatik ekran desteklenir.
   ======================================================================== */
(function () {
  "use strict";

  var TOPLAM_SORU = 10;
  var CAN_BASLANGIC = 3;
  var BUBBLE_HIZ = 130;        // px / saniye
  var KARSILASMA_KORUMA_MS = 550;
  var UCAK_YUMUSATMA = 0.14;   // hedefY'ye yaklaşma katsayısı
  var KLAVYE_HIZI = 420;       // px / saniye

  var canvas = document.getElementById("canvas");
  var ctx = canvas.getContext("2d");

  var el = {
    soruMetni: document.getElementById("soruMetni"),
    soruNo: document.getElementById("soruNo"),
    soruSayaci: document.getElementById("soruSayaci"),
    canGosterge: document.getElementById("canGosterge"),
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

  var cssW = 0, cssH = 0;

  var durum = {
    oyunAktif: false,
    soruIndex: 0,
    skor: 0,
    can: CAN_BASLANGIC,
    yanlisSayisi: 0,
    sorular: [],
    baloncuklar: [],
    korumaBitis: 0,
    sonZaman: 0
  };

  var ucak = { x: 0, y: 0, hedefY: 0, egim: 0 };

  var bulutlar = [];

  /* ---------------- Canvas boyutlandırma ---------------- */
  function boyutlandir() {
    var dpr = window.devicePixelRatio || 1;
    var kutu = canvas.parentElement.getBoundingClientRect();
    cssW = kutu.width;
    cssH = kutu.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ucak.x = cssW * 0.16;
    if (ucak.y === 0) { ucak.y = cssH / 2; ucak.hedefY = cssH / 2; }
    ucak.y = Math.min(Math.max(ucak.y, 40), cssH - 40);
    ucak.hedefY = Math.min(Math.max(ucak.hedefY, 40), cssH - 40);
  }
  window.addEventListener("resize", boyutlandir);
  window.addEventListener("orientationchange", boyutlandir);

  /* ---------------- Arka plan bulutları ---------------- */
  function bulutlariHazirla() {
    bulutlar = [];
    for (var i = 0; i < 6; i++) {
      bulutlar.push({
        x: Math.random() * 1000,
        y: 30 + Math.random() * 500,
        boy: 40 + Math.random() * 50,
        hiz: 18 + Math.random() * 20
      });
    }
  }

  function bulutCiz(b) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.boy, b.boy * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(b.x + b.boy * 0.6, b.y + 6, b.boy * 0.7, b.boy * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(b.x - b.boy * 0.6, b.y + 8, b.boy * 0.6, b.boy * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- Uçağı çiz ---------------- */
  function ucakCiz() {
    ctx.save();
    ctx.translate(ucak.x, ucak.y);
    ctx.rotate(ucak.egim);

    // kanat
    ctx.fillStyle = "#e8862a";
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-34, -26);
    ctx.lineTo(-22, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(-34, 26);
    ctx.lineTo(-22, 6);
    ctx.closePath();
    ctx.fill();

    // gövde
    ctx.fillStyle = "#ff9f43";
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(-6, -12);
    ctx.lineTo(-26, -8);
    ctx.lineTo(-26, 8);
    ctx.lineTo(-6, 12);
    ctx.closePath();
    ctx.fill();

    // kokpit
    ctx.fillStyle = "#4d96ff";
    ctx.beginPath();
    ctx.ellipse(8, -1, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // kuyruk
    ctx.fillStyle = "#e8862a";
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(-34, -20);
    ctx.lineTo(-20, -9);
    ctx.closePath();
    ctx.fill();

    // pervane
    ctx.strokeStyle = "#5b5f66";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(33, -9);
    ctx.lineTo(33, 9);
    ctx.stroke();

    ctx.restore();
  }

  /* ---------------- Baloncuk (cevap) çizimi ---------------- */
  function baloncukGenislik(text) {
    ctx.font = "bold 19px 'Trebuchet MS', Verdana, Arial, sans-serif";
    var m = ctx.measureText(text);
    return Math.max(120, m.width + 46);
  }

  function baloncukCiz(b) {
    var w = b.genislik, h = 56;
    ctx.save();
    ctx.translate(b.x, b.y);

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = b.renk;
    ctx.lineWidth = 4;
    yuvarlatilmisDikdortgen(-w / 2, -h / 2, w, h, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2b2b3a";
    ctx.font = "bold 19px 'Trebuchet MS', Verdana, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.metin, 0, 2);

    ctx.restore();
  }

  function yuvarlatilmisDikdortgen(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------- Soru / baloncuk hazırlama ---------------- */
  var RENKLER = ["#4d96ff", "#2ecc71", "#a06bff"];

  function baloncuklariOlustur(soru) {
    var bantlar = DinOyun.karistir([cssH * 0.24, cssH * 0.5, cssH * 0.76]);
    var yeni = [];
    soru.secenekler.forEach(function (metin, i) {
      yeni.push({
        metin: metin,
        dogru: i === soru.dogruIndex,
        x: cssW + 60 + i * 90 + Math.random() * 60,
        y: bantlar[i],
        genislik: baloncukGenislik(metin),
        renk: RENKLER[i % RENKLER.length]
      });
    });
    return yeni;
  }

  function guncelleGosterge() {
    el.canGosterge.textContent = "❤️".repeat(Math.max(durum.can, 0)) + "🖤".repeat(CAN_BASLANGIC - Math.max(durum.can, 0));
    el.skorGosterge.textContent = String(durum.skor);
    el.soruSayaci.textContent = Math.min(durum.soruIndex, TOPLAM_SORU) + "/" + TOPLAM_SORU;
  }

  function yeniSoru() {
    if (durum.soruIndex >= TOPLAM_SORU) {
      oyunuBitir(true);
      return;
    }
    var soru = durum.sorular[durum.soruIndex];
    el.soruMetni.textContent = soru.soru;
    el.soruNo.textContent = String(durum.soruIndex + 1);
    durum.baloncuklar = baloncuklariOlustur(soru);
    guncelleGosterge();
  }

  /* ---------------- Oyun döngüsü ---------------- */
  function carpismaVarMi(b) {
    var dx = Math.abs(b.x - ucak.x);
    var dy = Math.abs(b.y - ucak.y);
    return dx < (b.genislik / 2 + 22) && dy < (28 + 18);
  }

  function kareGuncelle(dt) {
    // bulutlar
    bulutlar.forEach(function (b) {
      b.x -= b.hiz * dt;
      if (b.x < -b.boy * 2) {
        b.x = cssW + b.boy * 2;
        b.y = 20 + Math.random() * (cssH - 40);
      }
    });

    if (!durum.oyunAktif) return;

    // uçağı hedefe yumuşakça götür
    var fark = ucak.hedefY - ucak.y;
    ucak.y += fark * UCAK_YUMUSATMA;
    ucak.egim = Math.max(-0.35, Math.min(0.35, fark * 0.01));
    ucak.y = Math.min(Math.max(ucak.y, 34), cssH - 34);

    var suan = performance.now();
    var korumaAktif = suan < durum.korumaBitis;

    durum.baloncuklar.forEach(function (b) {
      b.x -= BUBBLE_HIZ * dt;
      if (b.x < -b.genislik) {
        b.x = cssW + 40 + Math.random() * 220;
      }
    });

    if (!korumaAktif) {
      for (var i = 0; i < durum.baloncuklar.length; i++) {
        var b = durum.baloncuklar[i];
        if (carpismaVarMi(b)) {
          carpismaIsle(b);
          break;
        }
      }
    }
  }

  function carpismaIsle(b) {
    durum.korumaBitis = performance.now() + KARSILASMA_KORUMA_MS;
    if (b.dogru) {
      durum.skor += 1;
      DinOyun.Ses.dogru();
      durum.soruIndex += 1;
      guncelleGosterge();
      if (durum.soruIndex >= TOPLAM_SORU) {
        setTimeout(function () { oyunuBitir(true); }, 200);
      } else {
        setTimeout(yeniSoru, 250);
      }
    } else {
      durum.can -= 1;
      durum.yanlisSayisi += 1;
      DinOyun.Ses.yanlis();
      b.x = cssW + 260 + Math.random() * 200;
      guncelleGosterge();
      if (durum.can <= 0) {
        setTimeout(function () { oyunuBitir(false); }, 200);
      }
    }
  }

  function ciz() {
    ctx.clearRect(0, 0, cssW, cssH);

    var gradyan = ctx.createLinearGradient(0, 0, 0, cssH);
    gradyan.addColorStop(0, "#8ec9f0");
    gradyan.addColorStop(1, "#d9f3ec");
    ctx.fillStyle = gradyan;
    ctx.fillRect(0, 0, cssW, cssH);

    bulutlar.forEach(bulutCiz);

    if (durum.oyunAktif) {
      durum.baloncuklar.forEach(baloncukCiz);
      ucakCiz();
    }
  }

  function dongu(zaman) {
    var dt = durum.sonZaman ? Math.min((zaman - durum.sonZaman) / 1000, 0.05) : 0.016;
    durum.sonZaman = zaman;
    kareGuncelle(dt);
    ciz();
    requestAnimationFrame(dongu);
  }

  /* ---------------- Bitiş ---------------- */
  function oyunuBitir(basarili) {
    durum.oyunAktif = false;

    el.sonucEmoji.textContent = basarili ? "🏆" : "🚧";
    el.sonucBaslik.textContent = basarili ? "Uçuşu Tamamladın!" : "Uçuş Bitti!";
    el.sonucMetni.textContent = "Skorun: " + durum.skor + " / " + TOPLAM_SORU;
    if (window.Sampiyon) Sampiyon.bitir({ ham: 1000 * durum.skor / TOPLAM_SORU, dogru: durum.skor, yanlis: durum.yanlisSayisi });

    var toplamDeneme = durum.skor + durum.yanlisSayisi;
    var oran = toplamDeneme > 0 ? durum.skor / toplamDeneme : 0;
    var yildizSayisi = 0;
    if (basarili) {
      yildizSayisi = oran >= 0.85 ? 3 : (oran >= 0.55 ? 2 : 1);
    }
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
    boyutlandir();
    durum.soruIndex = 0;
    durum.skor = 0;
    durum.can = CAN_BASLANGIC;
    durum.yanlisSayisi = 0;
    durum.korumaBitis = 0;
    durum.sorular = DinOyun.rastgeleSec(window.SORU_HAVUZU, TOPLAM_SORU).map(DinOyun.soruHazirla);
    durum.oyunAktif = true;
    ucak.y = cssH / 2;
    ucak.hedefY = cssH / 2;

    el.perdeBaslangic.classList.add("gizli");
    el.perdeSonuc.classList.add("gizli");

    yeniSoru();
  }

  /* ---------------- Girişler: klavye / fare / dokunmatik ---------------- */
  var tuslar = { yukari: false, asagi: false };

  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { tuslar.yukari = true; ucak.klavyeModu = true; }
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { tuslar.asagi = true; ucak.klavyeModu = true; }
  });
  document.addEventListener("keyup", function (e) {
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") tuslar.yukari = false;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") tuslar.asagi = false;
  });

  setInterval(function () {
    if (!durum.oyunAktif) return;
    if (tuslar.yukari) ucak.hedefY -= KLAVYE_HIZI * 0.03;
    if (tuslar.asagi) ucak.hedefY += KLAVYE_HIZI * 0.03;
    ucak.hedefY = Math.min(Math.max(ucak.hedefY, 34), cssH - 34);
  }, 30);

  function farePozisyonAyarla(clientY) {
    var kutu = canvas.getBoundingClientRect();
    ucak.hedefY = clientY - kutu.top;
    ucak.hedefY = Math.min(Math.max(ucak.hedefY, 34), cssH - 34);
  }

  canvas.addEventListener("mousemove", function (e) {
    if (!durum.oyunAktif) return;
    farePozisyonAyarla(e.clientY);
  });

  canvas.addEventListener("touchstart", function (e) {
    if (!durum.oyunAktif) return;
    e.preventDefault();
    farePozisyonAyarla(e.touches[0].clientY);
  }, { passive: false });

  canvas.addEventListener("touchmove", function (e) {
    if (!durum.oyunAktif) return;
    e.preventDefault();
    farePozisyonAyarla(e.touches[0].clientY);
  }, { passive: false });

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

  /* ---------------- Başlat ---------------- */
  boyutlandir();
  bulutlariHazirla();
  guncelleGosterge();
  requestAnimationFrame(dongu);
})();
