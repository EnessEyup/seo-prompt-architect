// GET /api/durum  ->  kurulum denetimi: anahtar tanımlı mı, hangi modeller kullanılıyor. Anahtarın kendisini göstermez.
import { sesModeli, yaziModelleri } from "./_lib/gemini.js";
import { json } from "./_lib/guvenlik.js";

export function GET() {
  return json({ anahtar: Boolean(process.env.GEMINI_API_KEY), yaziModelleri: yaziModelleri(), sesModeli: sesModeli() });
}
