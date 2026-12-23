// Google Gemini API çağrıları: yazı (generateContent) ve ses (TTS). Bağımlılık yok, yalnızca fetch.
// İstek biçimi Google tarafında sürümden sürüme değişebildiği için her çağrı birkaç biçimi sırayla dener
// ve çalışan biçimi hatırlar. Model adları ortam değişkenleriyle değiştirilebilir.

const KOK = "https://generativelanguage.googleapis.com/v1beta/models/";

export const yaziModelleri = () => {
  const m = [process.env.GEMINI_YAZI_MODELI || "gemini-3.8-flash", process.env.GEMINI_YEDEK_YAZI_MODELI || "gemini-3.5-flash-lite"];
  return m.filter((x, i) => x && m.indexOf(x) === i);
};
export const sesModelleri = () => {
  const m = [process.env.GEMINI_SES_MODELI || "gemini-3.8-flash-tts", process.env.GEMINI_YEDEK_SES_MODELI || "gemini-3.8-flash-lite-tts"];
  return m.filter((x, i) => x && m.indexOf(x) === i);
};

// Kotası dolan model iki dakika dinlendirilir; o sürede istekler doğrudan yedek modele gider.
const dinlenen = new Map();
const sirala = (modeller) => {
  const simdi = Date.now();
  return modeller.filter((m) => !(dinlenen.get(m) > simdi)).concat(modeller.filter((m) => dinlenen.get(m) > simdi));
};
const dinlendir = (model) => dinlenen.set(model, Date.now() + 120e3);

export class UstHata extends Error {
  constructor(kod, durum, ayrinti) { super(kod); this.kod = kod; this.durum = durum; this.ayrinti = ayrinti || ""; }
}
const kodBul = (d) => (d === 429 ? "kota" : d === 401 || d === 403 ? "anahtar_gecersiz" : d === 404 ? "model_yok" : d === 400 ? "istek_reddedildi" : "ust_hata");
const kisa = (veri) => String(veri?.error?.message || "").replace(/\s+/g, " ").slice(0, 160);

async function cagir(model, govde, sureMs) {
  const anahtar = process.env.GEMINI_API_KEY;
  if (!anahtar) throw new UstHata("anahtar_yok", 0);
  const kes = new AbortController();
  const z = setTimeout(() => kes.abort(), sureMs);
  try {
    const y = await fetch(KOK + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": anahtar },
      body: JSON.stringify(govde),
      signal: kes.signal,
    });
    let veri = null;
    try { veri = await y.json(); } catch { /* gövde JSON değilse boş kalır */ }
    return { durum: y.status, veri };
  } catch (e) {
    throw new UstHata(e?.name === "AbortError" ? "zaman_asimi" : "ag_hatasi", 0);
  } finally {
    clearTimeout(z);
  }
}

// Bir modeli, 400 aldıkça sıradaki istek biçimine geçerek dener.
// Çalışan biçim 15 dakika hatırlanır; sonra yeniden en zengin biçimden başlanır.
const calisan = new Map();
async function bicimleDene(model, bicimler, sureMs) {
  const kayit = calisan.get(model);
  const bas = kayit && Date.now() - kayit.t < 15 * 60e3 ? kayit.i : 0;
  let son = null;
  for (let n = 0; n < bicimler.length; n++) {
    const i = (bas + n) % bicimler.length;
    const { durum, veri } = await cagir(model, bicimler[i](), sureMs);
    if (durum === 200) { if (i !== bas || !kayit) calisan.set(model, { i, t: Date.now() }); return veri; }
    son = new UstHata(kodBul(durum), durum, kisa(veri));
    if (durum !== 400) break;
  }
  throw son;
}

// ---------- yazı ----------
function jsonCoz(metin) {
  const t = String(metin || "").trim().replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch { /* aşağıda süslü parantez aralığı denenir */ }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* çözülemedi */ } }
  return null;
}

export async function yaziUret({ sistem, istem, sema }) {
  const ortak = { systemInstruction: { parts: [{ text: sistem }] }, contents: [{ role: "user", parts: [{ text: istem }] }] };
  const bicimler = [
    () => ({ ...ortak, generationConfig: { thinkingConfig: { thinkingLevel: "low" }, responseMimeType: "application/json", responseJsonSchema: sema } }),
    () => ({ ...ortak, generationConfig: { responseMimeType: "application/json", responseJsonSchema: sema } }),
    () => ({ ...ortak, generationConfig: { responseMimeType: "application/json" } }),
    () => ortak,
  ];
  let son = null;
  for (const model of sirala(yaziModelleri())) {
    try {
      const veri = await bicimleDene(model, bicimler, 25000);
      const parcalar = veri?.candidates?.[0]?.content?.parts || [];
      const metin = parcalar.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("");
      const deger = jsonCoz(metin);
      if (deger) return { deger, model };
      son = new UstHata("bos_yanit", 200, String(veri?.candidates?.[0]?.finishReason || veri?.promptFeedback?.blockReason || ""));
    } catch (e) {
      son = e instanceof UstHata ? e : new UstHata("ust_hata", 0);
      if (son.kod === "kota") dinlendir(model);
      if (son.kod === "anahtar_yok" || son.kod === "anahtar_gecersiz") break;
    }
  }
  throw son || new UstHata("ust_hata", 0);
}

// ---------- ses ----------
export function wavSar(pcm, hiz = 24000) {
  const b = Buffer.alloc(44);
  b.write("RIFF", 0); b.writeUInt32LE(36 + pcm.length, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(hiz, 24); b.writeUInt32LE(hiz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([b, pcm]);
}

// Metni seslendirir; WAV (16 bit, tek kanal) ile yanıt veren modelin adını döndürür.
export async function sesUretAyrintili({ metin, ses, uslup }) {
  const ayar = (sesAyari) => ({ responseModalities: ["AUDIO"], ...(sesAyari ? { speechConfig: { voiceConfig: sesAyari } } : {}) });
  const govde = (parca, sesAyari) => () => ({ contents: [{ role: "user", parts: [parca] }], generationConfig: ayar(sesAyari) });
  const bicimler = [
    govde({ text: metin, speech_metadata: { style: uslup } }, { voice: ses }), // Google belgelerindeki REST biçimi
    govde({ text: metin, speechMetadata: { style: uslup } }, { voice: ses }),
    govde({ text: metin }, { voice: ses }),
    govde({ text: metin }, { prebuiltVoiceConfig: { voiceName: ses } }),
    govde({ text: metin }, null),
  ];
  let son = null;
  for (const model of sirala(sesModelleri())) {
    try {
      const veri = await bicimleDene(model, bicimler, 50000);
      for (const p of veri?.candidates?.[0]?.content?.parts || []) {
        const ic = p.inlineData || p.inline_data;
        if (!ic?.data) continue;
        const ham = Buffer.from(ic.data, "base64");
        if (ham.length < 200) continue;
        if (ham.subarray(0, 4).toString("latin1") === "RIFF") return { wav: ham, model };
        const hiz = Number(/rate=(\d+)/.exec(ic.mimeType || ic.mime_type || "")?.[1]) || 24000;
        return { wav: wavSar(ham, hiz), model };
      }
      son = new UstHata("bos_yanit", 200, String(veri?.candidates?.[0]?.finishReason || veri?.promptFeedback?.blockReason || ""));
    } catch (e) {
      son = e instanceof UstHata ? e : new UstHata("ust_hata", 0);
      if (son.kod === "kota") dinlendir(model);
      if (son.kod === "anahtar_yok" || son.kod === "anahtar_gecersiz") break;
    }
  }
  throw son || new UstHata("ust_hata", 0);
}
export const sesUret = async (istek) => (await sesUretAyrintili(istek)).wav;

// Denetim ve denemeler için: hangi model hangi istek biçimiyle çalıştı, hangisi dinleniyor.
export const bicimDurumu = () => ({
  bicim: Object.fromEntries([...calisan].map(([m, k]) => [m, k.i + 1])),
  dinlenen: [...dinlenen].filter(([, t]) => t > Date.now()).map(([m]) => m),
});
export function _sifirla() { calisan.clear(); dinlenen.clear(); }
