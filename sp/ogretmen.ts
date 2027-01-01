import { f, mutation, query } from "spacepress";
import { HttpError } from "spacepress/server";
import { adTemizle, donemler, simdi } from "./ortak";
import { OYUNLAR } from "./oyunlar";
import { oyuncuyuSil, yenidenHesapla } from "./puan";

// Yalniz Space'in sahibi (Spacefast hesabiyla giris yapan yonetici) cagirabilir. Kodda veya depoda sifre yoktur.
const YONETICI = { access: "admin", agents: false } as const;

export const ogretmenOzet = query(YONETICI, async (ctx) => {
  const d = donemler(simdi());
  const say = (donem: string) => ctx.db.system.zirve.count({ where: { oyun: "genel", donem } });
  const oyunlar: { id: string; ad: string; grup: boolean; kural: string }[] = [];
  for (const id of Object.keys(OYUNLAR)) {
    const o = OYUNLAR[id];
    if (o) oyunlar.push({ id, ad: o.ad, grup: o.grup, kural: o.kural });
  }
  return {
    ad: ctx.user?.name ?? "", oyunlar,
    ogrenci: await ctx.db.system.oyuncular.count({ where: { tur: "ogrenci" } }),
    sonuc: await ctx.db.system.sonuclar.count({ where: { durum: "onay" } }),
    bekleyen: await ctx.db.system.sonuclar.count({ where: { durum: "inceleme" } }),
    gun: await say(d.g), hafta: await say(d.h), ay: await say(d.a),
  };
});

export const ogretmenListe = query({ ...YONETICI, input: { ara: f.text().max(60).optional(), sayfa: f.integer().min(0).default(0) } }, async (ctx, input) => {
  const ara = (input.ara ?? "").trim().replace(/[%_]/g, "");
  const gibi = "%" + ara + "%"; // bos aramada "%%" herkesi getirir
  const where = { OR: [{ ad: { ilike: gibi } }, { soyad: { ilike: gibi } }, { kod: ara }] };
  const p = await ctx.db.system.oyuncular.list({ where, orderBy: { son: "desc" }, limit: 50, offset: input.sayfa * 50 });
  const z = p.length ? await ctx.db.system.zirve.list({ where: { oyun: "genel", donem: "t", oyuncuId: { in: p.map((x) => x.id) } }, limit: 60 }) : [];
  return {
    toplam: await ctx.db.system.oyuncular.count({ where }),
    satirlar: p.map((x) => ({
      id: x.id, kod: x.kod, tur: x.tur, ad: x.ad, soyad: x.soyad, gorunen: x.gorunen, dogru: x.dogru, yanlis: x.yanlis, sure: x.sure,
      oyunSayisi: x.oyunSayisi, rozetler: x.rozetler, son: x.son, genel: z.find((y) => y.oyuncuId === x.id)?.puan ?? 0,
    })),
  };
});

export const ogretmenOyuncu = query({ ...YONETICI, input: { id: f.integer() } }, async (ctx, input) => {
  const d = donemler(simdi());
  const z = await ctx.db.system.zirve.list({ where: { oyuncuId: input.id, donem: { in: [d.g, d.h, d.a, d.t] } }, limit: 200 });
  const s = await ctx.db.system.sonuclar.list({ where: { oyuncuId: input.id }, orderBy: { zaman: "desc" }, limit: 100 });
  return {
    zirve: z.map((x) => ({ oyun: x.oyun, donem: x.donem.slice(0, 1), puan: x.puan, ham: x.ham })),
    sonuclar: s.map((x) => ({ id: x.id, oyun: x.oyun, mod: x.mod, ham: x.ham, puan: x.puan, dogru: x.dogru, yanlis: x.yanlis, sure: x.sure, durum: x.durum, neden: x.neden, zaman: x.zaman })),
  };
});

export const ogretmenInceleme = query(YONETICI, async (ctx) => {
  const s = await ctx.db.system.sonuclar.list({ where: { durum: "inceleme" }, orderBy: { zaman: "desc" }, limit: 100 });
  const p = s.length ? await ctx.db.system.oyuncular.list({ where: { id: { in: s.map((x) => x.oyuncuId) } }, limit: 100 }) : [];
  return s.map((x) => {
    const k = p.find((y) => y.id === x.oyuncuId);
    return { id: x.id, kim: k ? k.ad + " " + k.soyad : "", oyun: x.oyun, ham: x.ham, puan: x.puan, dogru: x.dogru, yanlis: x.yanlis, sure: x.sure, neden: x.neden, zaman: x.zaman };
  });
});

/** Disa aktarma: 100'er satir; panel sayfa sayfa toplayip Excel/CSV dosyasini tarayicida kurar. */
export const ogretmenSonuclar = query({ ...YONETICI, input: { imlec: f.text().max(300).optional() } }, async (ctx, input) => {
  const s = await ctx.db.system.sonuclar.paginate({ keyset: "asc", limit: 100, cursor: input.imlec ? input.imlec : null });
  return {
    imlec: s.cursor,
    satirlar: s.rows.map((x) => ({ oyuncuId: x.oyuncuId, oyun: x.oyun, mod: x.mod, ham: x.ham, puan: x.puan, dogru: x.dogru, yanlis: x.yanlis, sure: x.sure, durum: x.durum, neden: x.neden, zaman: x.zaman })),
  };
});

export const ogretmenIslem = mutation(
  { ...YONETICI, destructive: true, input: { islem: f.text().max(20), id: f.integer().default(0), ad: f.text().max(40).optional(), soyad: f.text().max(40).optional() } },
  async (ctx, input) => {
    const db = ctx.db.system;
    if (input.islem === "onayla") {
      const s = await db.sonuclar.get(input.id);
      if (!s || s.durum !== "inceleme") throw new HttpError(404, "yok", "Kayıt bulunamadı.");
      await db.sonuclar.update(s.id, { durum: "onay", neden: "Öğretmen onayladı" });
      await yenidenHesapla(ctx, s.oyuncuId);
    } else if (input.islem === "sonucSil") {
      const s = await db.sonuclar.get(input.id);
      if (!s) throw new HttpError(404, "yok", "Kayıt bulunamadı.");
      await db.sonuclar.purge(s.id);
      if (s.durum === "onay") await yenidenHesapla(ctx, s.oyuncuId);
    } else if (input.islem === "adKaldir") {
      await db.oyuncular.update(input.id, { ad: "(kaldırıldı)", soyad: "", gorunen: "İsimsiz Oyuncu" });
    } else if (input.islem === "adDegistir") {
      const ad = adTemizle(input.ad ?? "", 2), soyad = adTemizle(input.soyad ?? "", 2);
      if (!ad || !soyad) throw new HttpError(422, "ad_gecersiz", "Ad ve soyad yalnız harflerden oluşmalı.");
      await db.oyuncular.update(input.id, { ad, soyad, gorunen: ad + " " + soyad.slice(0, 1) + "." });
    } else if (input.islem === "oyuncuSil") {
      return { bitti: await oyuncuyuSil(ctx, input.id) };
    } else if (["gun", "hafta", "ay", "tum"].includes(input.islem)) {
      // Siralamayi sifirla: sonuc gecmisi kalir, bu donemin tablosu bosalir ve sifirdan baslar.
      const sn = simdi(), d = donemler(sn), donem = input.islem === "gun" ? d.g : input.islem === "hafta" ? d.h : input.islem === "ay" ? d.a : d.t;
      const z = await db.zirve.list({ where: { donem }, limit: 300 });
      for (const x of z) await db.zirve.purge(x.id);
      const ad = "sifir:" + donem, a = (await db.ayarlar.list({ where: { ad }, limit: 1 }))[0];
      if (a) await db.ayarlar.update(a.id, { deger: String(sn) });
      else await db.ayarlar.create({ ad, deger: String(sn) });
      return { bitti: z.length < 300 };
    } else throw new HttpError(422, "islem", "Bilinmeyen işlem.");
    return { bitti: true };
  },
);
