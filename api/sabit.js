// GET /api/sabit?ad=acilis|kapanis&ses=...&hiz=...  ->  her duada aynı olan açılış ve kapanışın sesi.
// Kişisel veri içermez; bu yüzden uzun süre önbelleğe alınır ve bir kez üretilir.
import { ACILIS, KAPANIS } from "./_lib/icerik.js";
import { UstHata, sesUret } from "./_lib/gemini.js";
import { ipBul, json, sesAdi, sinirAsildi, uslup } from "./_lib/guvenlik.js";

const ADLAR = ["acilis", "kapanis"], SESLER = ["sicak", "akici", "olgun"], HIZLAR = ["sakin", "dogal"];

export async function GET(istek) {
  const u = new URL(istek.url, "http://yerel");
  const ad = u.searchParams.get("ad"), ses = u.searchParams.get("ses"), hiz = u.searchParams.get("hiz");
  // Yalnızca birebir beklenen adresler kabul edilir; böylece önbellek rastgele adreslerle delinemez.
  if (!ADLAR.includes(ad) || !SESLER.includes(ses) || !HIZLAR.includes(hiz) || u.search !== `?ad=${ad}&ses=${ses}&hiz=${hiz}`) return json({ hata: "gecersiz" }, 400);
  if (sinirAsildi(ipBul(istek), "sabit", 40, 10 * 60e3)) return json({ hata: "cok_fazla" }, 429);
  try {
    const wav = await sesUret({ metin: (ad === "kapanis" ? KAPANIS : ACILIS).join(" "), ses: sesAdi(ses), uslup: uslup(hiz) });
    return new Response(wav, { headers: { "content-type": "audio/wav", "cache-control": "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400" } });
  } catch (e) {
    const kod = e instanceof UstHata ? e.kod : "ust_hata";
    console.error("sabit ses üretilemedi:", kod, e?.durum || "", e?.ayrinti || "");
    return json({ hata: kod }, kod === "kota" ? 429 : 502);
  }
}
