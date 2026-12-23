// GET /api/durum         -> kurulum denetimi: anahtar tanımlı mı, hangi modeller kullanılıyor. Anahtarın kendisini göstermez.
// GET /api/durum?dene=1  -> yalnızca önizlemede ve yerelde: Google'a küçük bir yazı ve ses isteği atar, sonucu bildirir.
import { SEMA } from "./_lib/icerik.js";
import { UstHata, bicimDurumu, sesModelleri, sesUretAyrintili, yaziModelleri, yaziUret } from "./_lib/gemini.js";
import { ipBul, json, sesAdi, sinirAsildi, uslup } from "./_lib/guvenlik.js";

async function olc(is) {
  const t = Date.now();
  try { return { tamam: true, ...(await is()), ms: Date.now() - t }; }
  catch (e) { return { tamam: false, hata: e instanceof UstHata ? e.kod : "ust_hata", durum: e?.durum || 0, ayrinti: e?.ayrinti || "", ms: Date.now() - t }; }
}

export async function GET(istek) {
  const ortam = process.env.VERCEL_ENV || (process.env.VERCEL ? "bilinmiyor" : "yerel");
  const temel = { anahtar: Boolean(process.env.GEMINI_API_KEY), yaziModelleri: yaziModelleri(), sesModelleri: sesModelleri(), ortam };
  const u = new URL(istek?.url || "/", "http://yerel");
  if (u.searchParams.get("dene") !== "1") return json(temel);
  // Canlıda kapalı: herkese açık bir adres Google'a istek attırmasın, hata ayrıntısı göstermesin.
  if (ortam !== "preview" && ortam !== "yerel") return json({ ...temel, dene: "yalnızca önizlemede açık" });
  if (sinirAsildi(ipBul(istek), "durum", 4, 10 * 60e3)) return json({ ...temel, dene: "cok_fazla" }, 429);

  const [yazi, ses] = await Promise.all([
    olc(async () => {
      const { deger, model } = await yaziUret({
        sistem: "Yalnızca istenen JSON'u döndür.",
        istem: 'Şu JSON\'u aynen döndür: {"durum":"normal","cumleler":["Deneme cümlesi bir.","Deneme cümlesi iki.","Deneme cümlesi üç."],"not":"Deneme notu."}',
        sema: SEMA,
      });
      return { model, cumle: Array.isArray(deger?.cumleler) ? deger.cumleler.length : 0 };
    }),
    olc(async () => {
      const { wav, model } = await sesUretAyrintili({ metin: "Allah'ım! Bu duayı katında kabul eyle.", ses: sesAdi("sicak"), uslup: uslup("sakin") });
      const bayt = wav.readUInt32LE(28);
      return { model, bayt: wav.length, saniye: bayt > 0 ? Math.round(((wav.length - 44) / bayt) * 10) / 10 : 0 };
    }),
  ]);
  return json({ ...temel, yazi, ses, ...bicimDurumu() });
}
