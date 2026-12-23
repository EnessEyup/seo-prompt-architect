// Deneme için sahte Google yanıtları: fetch'i sarar, Gemini adreslerine giden istekleri yerelde yanıtlar.
// Ortam değişkenleri: SAHTE_KOTA=1 (ilk yazı modeli 429), SAHTE_SES_HATA=1 (ses 500), SAHTE_SES_KOTA=1 (ilk ses modeli 429),
// SAHTE_ESKI_BICIM=1 (yalnızca eski ses biçimini kabul eder), SAHTE_BOZUK=1 (yazı modeli kural dışı metin döndürür).
import { wavSar } from "../api/_lib/gemini.js";

const asil = globalThis.fetch;
export const cagrilar = [];
const yanit = (govde, durum = 200) => new Response(JSON.stringify(govde), { status: durum, headers: { "content-type": "application/json" } });

globalThis.fetch = async (adres, secenek = {}) => {
  const a = String(adres?.url || adres);
  if (!a.startsWith("https://generativelanguage.googleapis.com/")) return asil(adres, secenek);
  const model = decodeURIComponent(/models\/([^:]+):/.exec(a)?.[1] || "");
  const govde = JSON.parse(secenek.body || "{}");
  cagrilar.push({ model, govde });
  if (!secenek.headers?.["x-goog-api-key"]) return yanit({ error: { message: "API key missing" } }, 403);
  await new Promise((r) => setTimeout(r, Number(process.env.SAHTE_GECIKME) || 150));

  if (model.includes("tts")) {
    if (process.env.SAHTE_SES_HATA) return yanit({ error: { message: "internal" } }, 500);
    if (process.env.SAHTE_SES_KOTA && model === "gemini-3.8-flash-tts") return yanit({ error: { message: "Quota exceeded" } }, 429);
    const parca = govde.contents?.[0]?.parts?.[0] || {};
    const sesAyari = govde.generationConfig?.speechConfig?.voiceConfig;
    if (process.env.SAHTE_ESKI_BICIM && (parca.speechMetadata || parca.speech_metadata || !sesAyari?.prebuiltVoiceConfig))
      return yanit({ error: { message: "Invalid JSON payload received. Unknown name." } }, 400);
    const saniye = Math.min(4, 0.5 + String(parca.text || "").length * 0.012);
    const pcm = Buffer.alloc(Math.round(saniye * 24000) * 2);
    if (process.env.SAHTE_ESKI_BICIM) return yanit({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm.toString("base64") } }] } }] });
    return yanit({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav", data: wavSar(pcm).toString("base64") } }] } }] });
  }

  if (process.env.SAHTE_KOTA && model === "gemini-3.8-flash") return yanit({ error: { message: "Quota exceeded" } }, 429);
  const istem = govde.contents?.[0]?.parts?.[0]?.text || "";
  const ad = /Adlar: ([^\n,]+)/.exec(istem)?.[1];
  const kriz = /Bilinen durum: kriz|yaşamak istemiyor/.test(istem);
  let deger;
  if (process.env.SAHTE_BOZUK) deger = { durum: "normal", cumleler: ["Bakara suresi 286. ayette buyurduğun gibi bize yardım et.", "İkinci cümle burada duruyor.", "Üçüncü cümle de burada."], not: "x" };
  else if (/Sofra duası/.test(istem)) deger = { durum: "normal", cumleler: ["Allah'ım! Bu sofrayı bize nasip ettiğin için sana şükürler olsun.", "Soframıza bereket, hanemize huzur ver.", "Ayşe'yi, Mehmet'i ve Zeynep'i bu sofranın etrafında sevgiyle bir arada tut.", "Pişirenin ve hazırlayanın eline sağlık; onlardan razı ol.", "Aç olanı doyur, açıkta olanı barındır.", "Bizi nimetinin kıymetini bilen kullarından eyle."], not: "Aynı sofrada buluşabilmek büyük bir nimet; bu akşamın tadını çıkar." };
  else deger = { durum: kriz ? "kriz" : "normal", cumleler: ["Allah'ım! Ben kulun " + (ad && ad !== "verilmedi" ? ad : "sana sığınan bir kulun") + ", sana el açıyorum.", "Yarınki sınavımın heyecanını en iyi sen bilirsin.", "Zihnime açıklık, kalbime sükûnet ver.", "Emeğimi boşa çıkarma; bildiklerimi bana hatırlat.", "Sonucu hakkımda hayırlıysa bana nasip et ve beni ona razı kıl."], not: "Elinden geleni yaptın; şimdi derin bir nefes al." };
  return yanit({ candidates: [{ content: { parts: [{ text: "düşünce", thought: true }, { text: "```json\n" + JSON.stringify(deger) + "\n```" }] }, finishReason: "STOP" }] });
};
