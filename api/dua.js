// POST /api/dua  ->  kişiye özel duayı yazar (Gemini), olmazsa hazır kalıba düşer.
import { SEMA, SISTEM, ciktiDenetle, istekTemizle, istemYaz, kalipDua, parcala, yerelDurum } from "./_lib/icerik.js";
import { UstHata, yaziUret } from "./_lib/gemini.js";
import { ayniKaynak, govdeOku, imzala, ipBul, json, sinirAsildi } from "./_lib/guvenlik.js";

export async function POST(istek) {
  if (!ayniKaynak(istek)) return json({ hata: "kaynak" }, 403);
  const ip = ipBul(istek);
  if (sinirAsildi(ip, "dua", 8, 10 * 60e3) || sinirAsildi(ip, "dua-gun", 40, 24 * 3600e3)) return json({ hata: "cok_fazla" }, 429);
  const govde = await govdeOku(istek);
  if (!govde) return json({ hata: "gecersiz" }, 400);
  const i = istekTemizle(govde);
  if (i.tur === "dert" && !i.metin) return json({ hata: "metin_gerek" }, 400);

  let durum = yerelDurum(i.metin), sonuc = null, neden = "";
  try {
    const { deger } = await yaziUret({ sistem: SISTEM, istem: istemYaz(i, durum), sema: SEMA });
    const c = ciktiDenetle(deger);
    if (c) sonuc = { ...c, durum: durum === "normal" ? c.durum : durum };
    else neden = "denetim";
  } catch (e) {
    neden = e instanceof UstHata ? e.kod : "ust_hata";
    // Kişinin yazdığı günlüğe yazılmaz; yalnızca hata kodu.
    console.error("dua yazılamadı:", neden, e?.durum || "", e?.ayrinti || "");
  }
  const kaynak = sonuc ? "model" : "kalip";
  if (!sonuc) sonuc = kalipDua(i, durum);

  const klipler = parcala(sonuc.cumleler, Number(process.env.SES_PARCA_SAYISI) || 2)
    .map((cumleler) => ({ cumleler, imza: imzala(cumleler.join("\n")) }));
  return json({ durum: sonuc.durum, kaynak, neden: neden || undefined, klipler, not: sonuc.not });
}
