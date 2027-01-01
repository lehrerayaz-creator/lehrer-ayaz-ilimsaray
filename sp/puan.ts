import { f, mutation } from "spacepress";
import type { MutationCtx } from "spacepress";
import { HttpError } from "spacepress/server";
import { OYUNLAR } from "./oyunlar";
import { adTemizle, donemler, imza, ozet, rastgele, simdi, uygunsuz } from "./ortak";

type OyuncuSatiri = { id: number; tur: string };
type SonucSatiri = { oyun: string; puan: number; ham: number; zaman: number };
const ACIK = { access: "anyone", rateLimit: "900/min", agents: false } as const;

async function ayarOku(ctx: MutationCtx, ad: string): Promise<string> {
  const r = (await ctx.db.system.ayarlar.list({ where: { ad }, limit: 1 }))[0];
  return r ? r.deger : "";
}
async function ayarYaz(ctx: MutationCtx, ad: string, deger: string): Promise<void> {
  const r = (await ctx.db.system.ayarlar.list({ where: { ad }, limit: 1 }))[0];
  if (r) await ctx.db.system.ayarlar.update(r.id, { deger });
  else await ctx.db.system.ayarlar.create({ ad, deger });
}
/** Oturum jetonlarini imzalayan anahtar yalniz veritabaninda durur; ilk kullanimda uretilir. */
async function gizliAnahtar(ctx: MutationCtx): Promise<string> {
  const v = await ayarOku(ctx, "imza");
  if (v) return v;
  const yeni = rastgele(32);
  await ayarYaz(ctx, "imza", yeni);
  return yeni;
}

/** Oyun acilinca alinir; sunucu oyunun gercekte ne kadar surdugunu buradan bilir. */
export const sampiyonBaslat = mutation({ ...ACIK, input: { oyun: f.text().max(40) } }, async (ctx, input) => {
  if (!OYUNLAR[input.oyun]) throw new HttpError(404, "oyun_yok", "Oyun bulunamadı.");
  const sn = simdi(), no = rastgele(8);
  return { jeton: sn + "." + no + "." + imza(await gizliAnahtar(ctx), input.oyun + "." + sn + "." + no) };
});

/** Bir oyuncunun bir oyun+donem satirini yukseltir; artan puani doner (dusuk puan eskiyi silmez). */
async function yukselt(ctx: MutationCtx, oyuncuId: number, oyun: string, donem: string, puan: number, ham: number, zaman: number): Promise<{ artis: number; yeni: boolean }> {
  const e = (await ctx.db.system.zirve.list({ where: { oyuncuId, oyun, donem }, limit: 1 }))[0];
  if (!e) {
    await ctx.db.system.zirve.create({ oyuncuId, oyun, donem, puan, ham, zaman });
    return { artis: puan, yeni: true };
  }
  if (puan > e.puan || (puan === e.puan && ham > e.ham)) {
    await ctx.db.system.zirve.update(e.id, { puan, ham, zaman });
    return { artis: puan - e.puan, yeni: false };
  }
  return { artis: 0, yeni: false };
}
async function genelEkle(ctx: MutationCtx, oyuncuId: number, donem: string, artis: number, yeniOyun: boolean, zaman: number): Promise<void> {
  const r = (await ctx.db.system.zirve.list({ where: { oyuncuId, oyun: "genel", donem }, limit: 1 }))[0];
  if (!r) await ctx.db.system.zirve.create({ oyuncuId, oyun: "genel", donem, puan: artis, ham: 0, oyunSayisi: 1, zaman });
  else if (artis > 0 || yeniOyun) await ctx.db.system.zirve.update(r.id, { puan: r.puan + artis, oyunSayisi: r.oyunSayisi + (yeniOyun ? 1 : 0), zaman });
}

/** Onayli bir sonucu siralamalara isler. Ogretmen sifirlamasi yapilmis donemler atlanmaz: sifirlamadan sonraki sonuc sayilir. */
export async function sonucuIsle(ctx: MutationCtx, oyuncu: OyuncuSatiri, sonuc: SonucSatiri): Promise<void> {
  const d = donemler(sonuc.zaman), bugun = donemler(simdi());
  const oyun = oyuncu.tur === "grup" ? "grup:" + sonuc.oyun : sonuc.oyun;
  for (const k of ["g", "h", "a", "t"]) {
    const donem = k === "g" ? d.g : k === "h" ? d.h : k === "a" ? d.a : d.t;
    const guncel = k === "g" ? bugun.g : k === "h" ? bugun.h : k === "a" ? bugun.a : bugun.t;
    if (donem !== guncel) continue;
    const sifir = Number((await ayarOku(ctx, "sifir:" + donem)) || "0");
    if (sonuc.zaman < sifir) continue;
    const r = await yukselt(ctx, oyuncu.id, oyun, donem, sonuc.puan, sonuc.ham, sonuc.zaman);
    if (oyuncu.tur !== "grup") await genelEkle(ctx, oyuncu.id, donem, r.artis, r.yeni, sonuc.zaman);
  }
}

/** Silinen veya onaylanan sonuctan sonra oyuncunun siralama satirlarini ve toplamlarini bastan kurar. */
export async function yenidenHesapla(ctx: MutationCtx, oyuncuId: number): Promise<void> {
  const oyuncu = await ctx.db.system.oyuncular.get(oyuncuId);
  if (!oyuncu) return;
  for (const z of await ctx.db.system.zirve.list({ where: { oyuncuId }, limit: 500 })) await ctx.db.system.zirve.purge(z.id);
  let imlec: string | null = null, dogru = 0, yanlis = 0, sure = 0, sayi = 0;
  do {
    const s = await ctx.db.system.sonuclar.paginate({ where: { oyuncuId, durum: "onay" }, limit: 100, cursor: imlec });
    for (const x of s.rows) {
      dogru += x.dogru; yanlis += x.yanlis; sure += x.sure; sayi += 1;
      await sonucuIsle(ctx, oyuncu, x);
    }
    imlec = s.cursor;
  } while (imlec);
  await ctx.db.system.oyuncular.update(oyuncuId, { dogru, yanlis, sure, oyunSayisi: sayi });
}

function rozetKat(liste: string, rozet: string): string {
  const d = liste ? liste.split(",") : [];
  return d.includes(rozet) ? liste : liste ? liste + "," + rozet : rozet;
}
async function birinciyeRozet(ctx: MutationCtx, donem: string, rozet: string): Promise<void> {
  const r = await ctx.db.system.zirve.list({ where: { oyun: "genel", donem }, orderBy: { puan: "desc", zaman: "asc" }, limit: 1 });
  const ilk = r[0];
  if (!ilk) return;
  const p = await ctx.db.system.oyuncular.get(ilk.oyuncuId);
  if (p) await ctx.db.system.oyuncular.update(p.id, { rozetler: rozetKat(p.rozetler, rozet) });
}
/** Gun degisince gunun (ve hafta bittiyse haftanin) birincisine rozetini verir, eski gunluk satirlari temizler. */
async function gunuKapat(ctx: MutationCtx, sn: number): Promise<void> {
  const d = donemler(sn), son = await ayarOku(ctx, "sonGun");
  if (son === d.gun) return;
  await ayarYaz(ctx, "sonGun", d.gun);
  if (!son) return;
  await birinciyeRozet(ctx, "g:" + son, "gun");
  const sonHafta = donemler(Math.floor(Date.parse(son + "T12:00:00Z") / 1000)).h;
  if (sonHafta !== d.h) await birinciyeRozet(ctx, sonHafta, "hafta");
  const eski = donemler(sn - 8 * 86400).g;
  for (const z of await ctx.db.system.zirve.list({ where: { donem: { gte: "g:", lt: eski } }, limit: 300 })) await ctx.db.system.zirve.purge(z.id);
}

const PUAN_ALANLARI = {
  gonderim: f.text().max(40), jeton: f.text().max(120).optional(), yer: f.integer().min(1).max(8).default(1),
  oyun: f.text().max(40), mod: f.text().max(10).default("tek"), tur: f.text().max(10).default("ogrenci"),
  kimlik: f.text().min(20).max(40), anahtar: f.text().min(20).max(64), ad: f.text().max(40), soyad: f.text().max(40).optional(),
  ham: f.integer(), dogru: f.integer().min(0).default(0), yanlis: f.integer().min(0).default(0), sure: f.integer().min(0).default(0),
};

export const sampiyonGonder = mutation({ ...ACIK, input: PUAN_ALANLARI }, async (ctx, input) => {
  const sn = simdi(), o = OYUNLAR[input.oyun], grup = input.tur === "grup";
  if (!o) throw new HttpError(404, "oyun_yok", "Oyun bulunamadı.");
  const once = (await ctx.db.system.sonuclar.list({ where: { gonderim: input.gonderim }, limit: 1 }))[0];
  if (once) return { tekrar: true, durum: once.durum, puan: once.puan, kod: "", gorunen: "", rekor: "", sira: 0, genel: 0, rozetler: "", yeniRozet: "" };

  // Oyuncu: kimlik cihazda uretilir, anahtarin yalniz ozeti saklanir. Ayni ada sahip iki ogrenci ayri kimliktir.
  let p = (await ctx.db.system.oyuncular.list({ where: { kimlik: input.kimlik }, limit: 1 }))[0];
  if (p) {
    if (p.anahtar !== ozet(input.anahtar)) throw new HttpError(403, "kimlik_uyusmuyor", "Oyuncu kaydı bu cihaza ait değil.");
  } else {
    const ad = adTemizle(input.ad, grup ? 1 : 2), soyad = grup ? "" : adTemizle(input.soyad ?? "", 2);
    if (!grup && (!ad || !soyad)) throw new HttpError(422, "ad_gecersiz", "Ad ve soyad yalnız harflerden oluşmalı.");
    if (grup && !input.ad.trim()) throw new HttpError(422, "ad_gecersiz", "Grup adı boş olamaz.");
    if (uygunsuz(input.ad + " " + (input.soyad ?? ""))) throw new HttpError(422, "ad_uygunsuz", "Lütfen gerçek adını yaz.");
    const gorunen = grup ? input.ad.trim().replace(/[<>]/g, "").slice(0, 30) : ad + " " + soyad.slice(0, 1) + ".";
    p = await ctx.db.system.oyuncular.create({
      kimlik: input.kimlik, anahtar: ozet(input.anahtar), kod: rastgele(5), tur: grup ? "grup" : "ogrenci",
      ad: grup ? gorunen : ad, soyad, gorunen, son: sn,
    });
  }

  if (!p) throw new HttpError(500, "oyuncu", "Oyuncu kaydı açılamadı.");

  // Dogrulama: supheli sonuc silinmez, ogretmenin incelemesine duser ve siralamaya girmez.
  let neden = "", oturum = "y:" + input.gonderim;
  const j = (input.jeton ?? "").split(".");
  if (j.length !== 3 || imza(await gizliAnahtar(ctx), input.oyun + "." + j[0] + "." + j[1]) !== j[2]) neden = "Başlangıç kaydı yok (çevrimdışı açılmış olabilir)";
  else {
    const gecen = sn - Number(j[0]);
    const aday = j[1] + ":" + input.yer;
    if ((await ctx.db.system.sonuclar.list({ where: { oturum: aday }, limit: 1 })).length) neden = "Aynı oyun oturumu ikinci kez gönderildi";
    else oturum = aday;
    if (!neden && gecen < o.enAzSn) neden = "Oyun için fazla kısa süre (" + gecen + " sn)";
    if (!neden && input.sure > gecen + 30) neden = "Bildirilen süre gerçek süreden uzun";
    if (!neden && gecen > 259200) neden = "Oturum 3 günden eski";
  }
  if (input.ham < 0 || input.ham > o.sinir) neden = "Puan gerçekçi sınırın dışında";
  if (input.dogru + input.yanlis > 400) neden = "Cevap sayısı gerçekçi sınırın dışında";
  if (!neden && (await ctx.db.system.sonuclar.count({ where: { oyuncuId: p.id, zaman: { gt: sn - 60 } } })) >= 6) neden = "Bir dakikada çok fazla sonuç";

  const puan = grup ? Math.max(0, Math.min(1000000, input.ham)) : Math.max(0, Math.min(1000, Math.round((1000 * input.ham) / o.tam)));
  const durum = neden ? "inceleme" : "onay";
  await gunuKapat(ctx, sn);
  const d = donemler(sn), tablo = grup ? "grup:" + input.oyun : input.oyun;
  const lider = (await ctx.db.system.zirve.list({ where: { oyun: tablo, donem: "t" }, orderBy: { puan: "desc" }, limit: 1 }))[0];
  const kendi = (await ctx.db.system.zirve.list({ where: { oyuncuId: p.id, oyun: tablo, donem: "t" }, limit: 1 }))[0];
  const sonuc = await ctx.db.system.sonuclar.create({
    gonderim: input.gonderim, oturum, oyuncuId: p.id, oyun: input.oyun, mod: grup ? "grup" : input.mod, ham: input.ham, puan,
    dogru: input.dogru, yanlis: input.yanlis, sure: input.sure, durum, neden, gun: d.gun, zaman: sn,
  });
  if (neden) {
    await ctx.db.system.oyuncular.update(p.id, { son: sn });
    return { tekrar: false, durum, puan, kod: p.kod, gorunen: p.gorunen, rekor: "", sira: 0, genel: 0, rozetler: p.rozetler, yeniRozet: "" };
  }
  await sonucuIsle(ctx, p, sonuc);

  let rekor = "", roz = p.rozetler;
  if (puan > 0 && (!kendi || puan > kendi.puan)) rekor = "kisisel";
  if (puan > 0 && lider && lider.oyuncuId !== p.id && puan > lider.puan) rekor = "oyun";
  let genel = 0;
  if (!grup) {
    roz = rozetKat(roz, "ilk");
    if (p.dogru + input.dogru >= 100) roz = rozetKat(roz, "avci");
    if (puan === 1000) roz = rozetKat(roz, "kusursuz");
    if (rekor === "oyun") roz = rozetKat(roz, "rekor");
    const iyiler = await ctx.db.system.zirve.list({ where: { oyuncuId: p.id, donem: "t", puan: { gte: 700 }, oyun: { ne: "genel" } }, limit: 40 });
    if (iyiler.length >= 10) roz = rozetKat(roz, "usta");
    if (iyiler.length >= 15) roz = rozetKat(roz, "efsane");
    const gs = (await ctx.db.system.zirve.list({ where: { oyuncuId: p.id, oyun: "genel", donem: "t" }, limit: 1 }))[0];
    genel = gs ? gs.puan : 0;
  }
  await ctx.db.system.oyuncular.update(p.id, {
    son: sn, oyunSayisi: p.oyunSayisi + 1, dogru: p.dogru + input.dogru, yanlis: p.yanlis + input.yanlis, sure: p.sure + input.sure, rozetler: roz,
  });
  const eskiler = p.rozetler ? p.rozetler.split(",") : [];
  const yeniRozet = roz ? roz.split(",").filter((x: string) => !eskiler.includes(x)).join(",") : "";
  const en = kendi && kendi.puan > puan ? kendi.puan : puan;
  const sira = (await ctx.db.system.zirve.count({ where: { oyun: tablo, donem: "t", puan: { gt: en } } })) + 1;
  return { tekrar: false, durum, puan, kod: p.kod, gorunen: p.gorunen, rekor, sira, genel, rozetler: roz, yeniRozet };
});

/** Ogrencinin kendi kaydini silmesi: kimligin anahtari bu cihazdaysa butun sonuclari kalici silinir. */
export async function oyuncuyuSil(ctx: MutationCtx, id: number): Promise<boolean> {
  const s = await ctx.db.system.sonuclar.list({ where: { oyuncuId: id }, limit: 300 });
  for (const x of s) await ctx.db.system.sonuclar.purge(x.id);
  for (const z of await ctx.db.system.zirve.list({ where: { oyuncuId: id }, limit: 500 })) await ctx.db.system.zirve.purge(z.id);
  if (s.length === 300) return false;
  await ctx.db.system.oyuncular.purge(id);
  return true;
}
export const sampiyonKaydimiSil = mutation({ ...ACIK, input: { kimlik: f.text().max(40), anahtar: f.text().max(64) } }, async (ctx, input) => {
  const p = (await ctx.db.system.oyuncular.list({ where: { kimlik: input.kimlik }, limit: 1 }))[0];
  if (!p) return { bitti: true };
  if (p.anahtar !== ozet(input.anahtar)) throw new HttpError(403, "kimlik_uyusmuyor", "Oyuncu kaydı bu cihaza ait değil.");
  return { bitti: await oyuncuyuSil(ctx, p.id) };
});
