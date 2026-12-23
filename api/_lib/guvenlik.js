// İstek sınırı, metin imzası ve ortak yanıt yardımcıları.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const json = (govde, durum = 200, baslik = {}) =>
  new Response(JSON.stringify(govde), { status: durum, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...baslik } });

export function ipBul(istek) {
  const h = istek.headers;
  return (h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0] || "bilinmiyor").trim();
}

// Başka bir siteden gelen tarayıcı isteklerini geri çevirir.
export function ayniKaynak(istek) {
  const kaynak = istek.headers.get("origin");
  if (!kaynak) return true;
  try { return new URL(kaynak).host === (istek.headers.get("x-forwarded-host") || istek.headers.get("host")); } catch { return false; }
}

// Bellek içi, IP başına kayan pencere. Sunucu örneği başına tutulur; kaba kötüye kullanımı keser,
// kesin bir tavan değildir (kesin tavan için Vercel Firewall kuralı ve Google tarafında kota gerekir).
const kayit = new Map();
export function sinirAsildi(ip, ad, adet, pencereMs) {
  const simdi = Date.now(), anahtar = ad + "|" + ip;
  const liste = (kayit.get(anahtar) || []).filter((t) => simdi - t < pencereMs);
  if (liste.length >= adet) { kayit.set(anahtar, liste); return true; }
  liste.push(simdi); kayit.set(anahtar, liste);
  if (kayit.size > 5000) for (const [k, v] of kayit) if (!v.length || simdi - v[v.length - 1] > 86400000) kayit.delete(k);
  return false;
}

// Ses ucu yalnızca bu sunucunun yazdığı metinleri okusun diye metin imzalanır.
const gizli = () => createHash("sha256").update("niyaz-imza:" + (process.env.IMZA_ANAHTARI || process.env.GEMINI_API_KEY || "yerel")).digest();
export const imzala = (metin) => createHmac("sha256", gizli()).update(metin).digest("base64url");
export function imzaDogru(metin, imza) {
  const a = Buffer.from(imzala(metin)), b = Buffer.from(String(imza || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function govdeOku(istek, enCok = 6000) {
  const metin = await istek.text();
  if (metin.length > enCok) return null;
  try { const v = JSON.parse(metin); return v && typeof v === "object" ? v : null; } catch { return null; }
}

// Seçilebilir sesler ve okuyuş üslupları. Ses adları Google'ın hazır ses listesinden; ortam değişkeniyle değişir.
export const sesAdi = (secim) => ({
  sicak: process.env.SES_SICAK || "Sulafat",
  akici: process.env.SES_AKICI || "Algieba",
  olgun: process.env.SES_OLGUN || "Gacrux",
}[secim] || process.env.SES_SICAK || "Sulafat");
export const uslup = (hiz) => hiz === "dogal"
  ? "Warm and sincere, at a natural unhurried pace, like a heartfelt personal prayer."
  : "Calm, warm and slow, like a heartfelt personal prayer said softly, with gentle pauses between sentences.";
