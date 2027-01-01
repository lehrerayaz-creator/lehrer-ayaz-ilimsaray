import { f, table } from "spacepress";

// Hicbir tablo disaridan dogrudan okunamaz veya yazilamaz; yalniz puan.ts ve ogretmen.ts icindeki islemler kullanir.
const KAPALI = { read: false, create: false, update: false, delete: false } as const;

export const oyuncular = table(
  {
    kimlik: f.text().max(40),
    anahtar: f.text().max(64),
    kod: f.text().max(12),
    tur: f.text().max(10).default("ogrenci"),
    ad: f.text().max(40),
    soyad: f.text().max(40),
    gorunen: f.text().max(60),
    gizli: f.boolean().default(false),
    dogru: f.integer().default(0),
    yanlis: f.integer().default(0),
    sure: f.integer().default(0),
    oyunSayisi: f.integer().default(0),
    rozetler: f.text().max(200).default(""),
    son: f.integer().default(0),
  },
  { access: KAPALI },
)
  .index(["kimlik"], { unique: true })
  .index(["kod"], { unique: true })
  .index(["son"]);

export const sonuclar = table(
  {
    gonderim: f.text().max(40),
    oturum: f.text().max(40),
    oyuncuId: f.integer(),
    oyun: f.text().max(40),
    mod: f.text().max(10),
    ham: f.integer(),
    puan: f.integer(),
    dogru: f.integer().default(0),
    yanlis: f.integer().default(0),
    sure: f.integer().default(0),
    durum: f.text().max(10),
    neden: f.text().max(120).default(""),
    gun: f.text().max(10),
    zaman: f.integer(),
  },
  { access: KAPALI },
)
  .index(["gonderim"], { unique: true })
  .index(["oturum"], { unique: true })
  .index(["oyuncuId", "zaman"])
  .index(["durum", "zaman"]);

// Her oyuncunun her oyun ve donemdeki en iyi puani. "genel" satiri, oyunlarin en iyilerinin toplamidir.
export const zirve = table(
  {
    oyuncuId: f.integer(),
    oyun: f.text().max(50),
    donem: f.text().max(14),
    puan: f.integer(),
    ham: f.integer().default(0),
    oyunSayisi: f.integer().default(1),
    zaman: f.integer(),
  },
  { access: KAPALI },
)
  .index(["oyuncuId", "oyun", "donem"], { unique: true })
  .index(["oyun", "donem", "puan"]);

export const ayarlar = table({ ad: f.text().max(40), deger: f.text().max(200) }, { access: KAPALI }).index(["ad"], { unique: true });
