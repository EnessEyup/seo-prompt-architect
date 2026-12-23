// Yerel geliştirme sunucusu: public/ klasörünü sunar ve /api/* uçlarını Vercel'deki gibi çalıştırır.
//   GEMINI_API_KEY=... npm run dev        gerçek Google çağrılarıyla
//   SAHTE=1 npm run dev                   anahtarsız, sahte yanıtlarla (ekranları denemek için)
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (process.env.SAHTE) await import("./sahte.js");

const TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
const UCLAR = ["dua", "ses", "sabit", "durum"];

const sunucu = http.createServer(async (istek, yanit) => {
  try {
    const u = new URL(istek.url, "http://" + (istek.headers.host || "localhost"));
    const uc = /^\/api\/([a-z]+)$/.exec(u.pathname)?.[1];
    if (uc && UCLAR.includes(uc)) {
      const modul = await import("../api/" + uc + ".js");
      const isleyici = modul[istek.method];
      if (!isleyici) { yanit.writeHead(405).end(); return; }
      const parcalar = [];
      for await (const p of istek) parcalar.push(p);
      const web = new Request(u, { method: istek.method, headers: istek.headers, body: parcalar.length ? Buffer.concat(parcalar) : undefined });
      const y = await isleyici(web);
      yanit.writeHead(y.status, Object.fromEntries(y.headers));
      yanit.end(Buffer.from(await y.arrayBuffer()));
      return;
    }
    const yol = path.join(kok, "public", path.normalize(u.pathname === "/" ? "/index.html" : u.pathname));
    if (!yol.startsWith(path.join(kok, "public"))) { yanit.writeHead(403).end(); return; }
    const veri = await readFile(yol);
    yanit.writeHead(200, { "content-type": TUR[path.extname(yol)] || "application/octet-stream" });
    yanit.end(veri);
  } catch (e) {
    yanit.writeHead(e?.code === "ENOENT" ? 404 : 500).end(e?.code === "ENOENT" ? "Bulunamadı" : "Sunucu hatası");
    if (e?.code !== "ENOENT") console.error(e);
  }
});
const kapi = Number(process.env.PORT) || 3000;
sunucu.listen(kapi, () => console.log("Niyaz yerelde çalışıyor: http://localhost:" + kapi + (process.env.SAHTE ? "  (sahte yanıtlarla)" : "")));
