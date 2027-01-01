import type { RouteRequest, RouteCtx } from "spacepress";
import { OYUNLAR } from "../../../oyunlar";
import { donemler, simdi } from "../../../ortak";

export const access = "anyone";

/** Herkese acik siralama: yalniz "Ahmet Y." bicimi ve rastgele kod gider; tam ad hicbir zaman gonderilmez. */
export async function GET(request: RouteRequest, ctx: RouteCtx) {
  const d = donemler(simdi()), ist = request.query.get("donem") ?? "tum";
  const donem = ist === "gun" ? d.g : ist === "hafta" ? d.h : ist === "ay" ? d.a : d.t;
  const oyun = (request.query.get("oyun") ?? "genel").slice(0, 46);
  const ana = oyun.startsWith("grup:") ? oyun.slice(5) : oyun;
  if (oyun !== "genel" && !OYUNLAR[ana]) return Response.json({ hata: "Oyun bulunamadı." }, { status: 404 });
  const adet = Math.max(1, Math.min(100, Number(request.query.get("adet") ?? "10") || 10));
  const where = { oyun, donem, puan: { gt: 0 } };
  const z = await ctx.db.system.zirve.list({ where, orderBy: { puan: "desc", ham: "desc", zaman: "asc" }, limit: adet });
  const satirlar: { ad: string; kod: string; puan: number; oyun: number; rozetler: string }[] = [];
  if (z.length) {
    const p = await ctx.db.system.oyuncular.list({ where: { id: { in: z.map((x) => x.oyuncuId) } }, limit: 100 });
    for (const x of z) {
      const k = p.find((y) => y.id === x.oyuncuId);
      if (k) satirlar.push({ ad: k.gorunen, kod: k.kod, puan: x.puan, oyun: x.oyunSayisi, rozetler: k.rozetler });
    }
  }
  return Response.json(
    { oyun, donem: ist, kural: OYUNLAR[ana]?.kural ?? "Her oyundaki en iyi puanların (en çok 1000) toplamı.", toplam: await ctx.db.system.zirve.count({ where }), satirlar },
    // Ara sunucu suresi dolmus kopyayi bir kez daha verebiliyor (silinen ad gorunur); yalniz zaman damgali (z) adres saklanir.
    { headers: { "Cache-Control": request.query.get("z") ? "public, max-age=0, s-maxage=12" : "private, no-store" } },
  );
}
