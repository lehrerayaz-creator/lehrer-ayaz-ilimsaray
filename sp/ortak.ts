import { createHash, createHmac, randomBytes } from "node:crypto";

export const simdi = (): number => Math.floor(Date.now() / 1000);
export const ozet = (metin: string): string => createHash("sha256").update(metin).digest("hex");
export const imza = (gizli: string, metin: string): string => createHmac("sha256", gizli).update(metin).digest("hex").slice(0, 32);
export const rastgele = (bayt: number): string => randomBytes(bayt).toString("hex");

const SAAT3 = 10800; // Turkiye saati: UTC+3, yaz saati yok
const gunMetni = (sn: number): string => new Date(sn * 1000).toISOString().slice(0, 10);

/** Verilen ana ait donem anahtarlari: gun, hafta (pazartesi), ay, tum zamanlar. */
export function donemler(sn: number): { g: string; h: string; a: string; t: string; gun: string } {
  const gunNo = Math.floor((sn + SAAT3) / 86400);
  const gun = gunMetni(gunNo * 86400);
  const pazartesi = gunNo - ((gunNo + 3) % 7); // 1970-01-01 persembe
  return { g: "g:" + gun, h: "h:" + gunMetni(pazartesi * 86400), a: "a:" + gun.slice(0, 7), t: "t", gun };
}

const ESLE: Record<string, string> = { "ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g", "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c", "â": "a", "î": "i", "û": "u", "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "@": "a", "$": "s" };
function sade(metin: string): string {
  let c = "";
  for (const h of metin.split("")) c = c + (ESLE[h] ?? h);
  return c.toLowerCase();
}
// Kisa sozler yalniz tek basina kelimeyse, uzunlar kelimenin icinde de yakalanir.
const TEK = ["am", "aq", "amk", "amq", "mk", "oc", "sik", "got", "pic", "dol", "mal", "it", "pust", "ibne", "gay", "lan", "kaka", "bok", "cis", "sex", "ass", "fuk", "admin", "test", "asd", "qwe", "gerizekali", "salak", "aptal", "ezik", "esek", "domuz", "kopek", "seytan", "allah", "peygamber"];
const IC = ["amcik", "amina", "aminak", "orospu", "orosbu", "siktir", "sikim", "sikis", "sikerim", "sikey", "yarrak", "yarak", "gotver", "gotos", "pezevenk", "kahpe", "kaltak", "fahise", "gavat", "kevase", "ibneler", "serefsiz", "haysiyetsiz", "porno", "fuck", "bitch", "shit", "penis", "vajina", "hitler", "nigger"];
export function uygunsuz(metin: string): boolean {
  const s = sade(metin);
  const kelimeler = s.split(/[^a-z]+/);
  for (const k of kelimeler) if (TEK.includes(k)) return true;
  const birlesik = s.replace(/[^a-z]+/g, "");
  const tekil = birlesik.replace(/(.)\1+/g, "$1");
  for (const k of IC) if (birlesik.includes(k) || tekil.includes(k)) return true;
  return false;
}

/** Ad veya soyadi temizler; gecersizse bos metin doner. */
export function adTemizle(metin: string, enAz: number): string {
  const t = metin.trim().replace(/\s+/g, " ");
  if (t.length < enAz || t.length > 30) return "";
  return /^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû'’ -]+$/.test(t) ? t : "";
}
