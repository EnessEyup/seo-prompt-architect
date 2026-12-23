// POST /api/ses  ->  /api/dua'nın imzaladığı cümleleri seslendirir (Gemini TTS), WAV döndürür.
import { UstHata, sesUret } from "./_lib/gemini.js";
import { ayniKaynak, govdeOku, imzaDogru, ipBul, json, sesAdi, sinirAsildi, uslup } from "./_lib/guvenlik.js";

export async function POST(istek) {
  if (!ayniKaynak(istek)) return json({ hata: "kaynak" }, 403);
  if (sinirAsildi(ipBul(istek), "ses", 30, 10 * 60e3)) return json({ hata: "cok_fazla" }, 429);
  const g = await govdeOku(istek, 4000);
  const cumleler = Array.isArray(g?.cumleler) ? g.cumleler.map(String) : null;
  if (!cumleler?.length || !imzaDogru(cumleler.join("\n"), g.imza)) return json({ hata: "imza" }, 400);
  try {
    const wav = await sesUret({ metin: cumleler.join(" "), ses: sesAdi(g.ses), uslup: uslup(g.hiz) });
    return new Response(wav, { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
  } catch (e) {
    const kod = e instanceof UstHata ? e.kod : "ust_hata";
    console.error("ses üretilemedi:", kod, e?.durum || "", e?.ayrinti || "");
    return json({ hata: kod }, kod === "kota" ? 429 : 502);
  }
}
