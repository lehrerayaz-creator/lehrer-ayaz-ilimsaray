import type { RouteRequest, RouteCtx } from "spacepress";
import { donemler, simdi } from "../../../ortak";

export const access = "anyone";

/** Bir oyuncunun kendi sirasi. Kod herkese acik siralamadaki rastgele koddur; ad gondermez. */
export async function GET(request: RouteRequest, ctx: RouteCtx) {
  const kod = (request.query.get("kod") ?? "").slice(0, 12), oyun = (request.query.get("oyun") ?? "genel").slice(0, 46);
  const ist = request.query.get("donem") ?? "tum", d = donemler(simdi());
  const donem = ist === "gun" ? d.g : ist === "hafta" ? d.h : ist === "ay" ? d.a : d.t;
  const basliklar = { headers: { "Cache-Control": "private, no-store" } };
  const p = (await ctx.db.system.oyuncular.list({ where: { kod }, limit: 1 }))[0];
  if (!p) return Response.json({ sira: 0, puan: 0, rozetler: "" }, basliklar);
  const z = (await ctx.db.system.zirve.list({ where: { oyuncuId: p.id, oyun, donem }, limit: 1 }))[0];
  if (!z || z.puan <= 0) return Response.json({ sira: 0, puan: 0, rozetler: p.rozetler }, basliklar);
  const onde = await ctx.db.system.zirve.count({ where: { oyun, donem, puan: { gt: z.puan } } });
  return Response.json({ sira: onde + 1, puan: z.puan, rozetler: p.rozetler }, basliklar);
}
