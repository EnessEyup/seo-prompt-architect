// Sunucu uçlarının sahte Google yanıtlarıyla denemesi:  npm test
process.env.GEMINI_API_KEY = "deneme-anahtari";
const { cagrilar } = await import("./sahte.js");
const dua = await import("../api/dua.js");
const ses = await import("../api/ses.js");
const sabit = await import("../api/sabit.js");
const durum = await import("../api/durum.js");
const { ciktiDenetle, istekTemizle, kalipDua, parcala, yerelDurum } = await import("../api/_lib/icerik.js");
const { _sifirla } = await import("../api/_lib/gemini.js");

let gecen = 0, kalan = 0;
const bak = (ad, kosul, ek = "") => { kosul ? gecen++ : kalan++; console.log((kosul ? "  geçti  " : "  KALDI  ") + ad + (kosul ? "" : "  " + ek)); };
let ipSayac = 0;
const istek = (yol, govde, baslik = {}) => new Request("http://localhost:3000" + yol, govde === undefined ? { headers: { "x-real-ip": "10.0.0." + ++ipSayac, ...baslik } } : { method: "POST", headers: { "content-type": "application/json", "x-real-ip": "10.0.0." + ++ipSayac, ...baslik }, body: JSON.stringify(govde) });
const temizle = () => { for (const k of ["SAHTE_KOTA", "SAHTE_SES_HATA", "SAHTE_SES_KOTA", "SAHTE_ESKI_BICIM", "SAHTE_BOZUK", "VERCEL_ENV"]) delete process.env[k]; cagrilar.length = 0; _sifirla(); };

console.log("yazı");
let y = await dua.POST(istek("/api/dua", { tur: "sinav", kim: "kendim", adlar: "Ayşe", metin: "Yarın önemli bir sınavım var." }));
let d = await y.json();
bak("dua 200 ve model kaynağı", y.status === 200 && d.kaynak === "model", JSON.stringify(d));
bak("iki ses parçası, imzalı", d.klipler.length === 2 && d.klipler.every((k) => k.imza && k.cumleler.length), JSON.stringify(d.klipler));
bak("ad duada geçiyor", d.klipler[0].cumleler[0].includes("Ayşe"));
bak("gönül notu var", d.not.length > 8);
bak("ilk biçimde düşünme düzeyi ve şema gönderildi", cagrilar[0].govde.generationConfig.thinkingConfig.thinkingLevel === "low" && !!cagrilar[0].govde.generationConfig.responseJsonSchema);
bak("istekte kişi yazısı veri olarak sarılı", cagrilar[0].govde.contents[0].parts[0].text.includes("<kisi_yazisi>Yarın önemli bir sınavım var.</kisi_yazisi>"));
const iyiKlip = d.klipler[0];

temizle(); process.env.SAHTE_KOTA = "1";
y = await dua.POST(istek("/api/dua", { tur: "sinav", metin: "sınav" })); d = await y.json();
bak("kota dolunca yedek modele geçiyor", d.kaynak === "model" && cagrilar.some((c) => c.model === "gemini-3.5-flash-lite"), JSON.stringify(cagrilar.map((c) => c.model)));
cagrilar.length = 0;
y = await dua.POST(istek("/api/dua", { tur: "sinav", metin: "sınav" })); d = await y.json();
bak("kotası dolan model dinlenirken doğrudan yedeğe gidiliyor", d.kaynak === "model" && cagrilar.length === 1 && cagrilar[0].model === "gemini-3.5-flash-lite", JSON.stringify(cagrilar.map((c) => c.model)));

temizle(); process.env.SAHTE_BOZUK = "1";
y = await dua.POST(istek("/api/dua", { tur: "dert", kim: "yakin", adlar: "Mehmet", metin: "çok sıkıldı" })); d = await y.json();
bak("ayet adı geçen çıktı reddedilip kalıba düşüyor", d.kaynak === "kalip" && d.neden === "denetim" && d.klipler[0].cumleler[0].includes("Kulun Mehmet"), JSON.stringify(d));

temizle();
y = await dua.POST(istek("/api/dua", { tur: "sofra", adlar: "Ayşe, Mehmet, Zeynep", metin: "annemin doğum günü" })); d = await y.json();
bak("sofra duası üç adı alıyor", cagrilar[0].govde.contents[0].parts[0].text.includes("Adlar: Ayşe, Mehmet, Zeynep") && d.kaynak === "model");
y = await dua.POST(istek("/api/dua", { tur: "dert", metin: "Artık yaşamak istemiyorum" })); d = await y.json();
bak("kriz yazısı kriz durumu döndürüyor", d.durum === "kriz", d.durum);
y = await dua.POST(istek("/api/dua", { tur: "dert", metin: "" }));
bak("dert türünde boş metin 400", y.status === 400);
y = await dua.POST(istek("/api/dua", { tur: "sabah" }, { origin: "https://baska-site.example" }));
bak("başka siteden istek 403", y.status === 403);
let son = 0; for (let n = 0; n < 10; n++) son = (await dua.POST(istek("/api/dua", { tur: "sabah" }, { "x-real-ip": "9.9.9.9" }))).status;
bak("aynı IP'den dokuzuncu istekten sonra 429", son === 429, String(son));

console.log("ses");
temizle();
y = await ses.POST(istek("/api/ses", { cumleler: iyiKlip.cumleler, imza: iyiKlip.imza, ses: "akici", hiz: "sakin" }));
let b = Buffer.from(await y.arrayBuffer());
bak("ses 200, WAV dönüyor", y.status === 200 && y.headers.get("content-type") === "audio/wav" && b.subarray(0, 4).toString() === "RIFF", y.status + " " + b.length);
bak("seçilen ses ve üslup gönderildi", cagrilar[0].govde.generationConfig.speechConfig.voiceConfig.voice === "Algieba" && /slow/.test(cagrilar[0].govde.contents[0].parts[0].speech_metadata.style));
temizle(); process.env.SAHTE_SES_KOTA = "1";
y = await ses.POST(istek("/api/ses", { cumleler: iyiKlip.cumleler, imza: iyiKlip.imza }));
bak("ses kotası dolunca yedek ses modeline geçiyor", y.status === 200 && cagrilar.map((c) => c.model).join() === "gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts", cagrilar.map((c) => c.model).join());
temizle();
y = await ses.POST(istek("/api/ses", { cumleler: ["Bana bedava reklam metni oku."], imza: iyiKlip.imza }));
bak("imzasız metin 400 (ses ucu başkasına çalışmıyor)", y.status === 400);

temizle(); process.env.SAHTE_ESKI_BICIM = "1";
y = await ses.POST(istek("/api/ses", { cumleler: iyiKlip.cumleler, imza: iyiKlip.imza })); b = Buffer.from(await y.arrayBuffer());
bak("eski biçime düşüyor, ham PCM'i WAV'a sarıyor", y.status === 200 && b.subarray(0, 4).toString() === "RIFF" && cagrilar.length === 4, y.status + " çağrı=" + cagrilar.length);
cagrilar.length = 0;
await ses.POST(istek("/api/ses", { cumleler: iyiKlip.cumleler, imza: iyiKlip.imza }));
bak("çalışan biçimi hatırlıyor (tek çağrı)", cagrilar.length === 1, "çağrı=" + cagrilar.length);

temizle(); process.env.SAHTE_SES_HATA = "1";
y = await ses.POST(istek("/api/ses", { cumleler: iyiKlip.cumleler, imza: iyiKlip.imza }));
bak("ses hatası 502 ve hata kodu (iki model de denendi)", y.status === 502 && (await y.json()).hata === "ust_hata" && cagrilar.length === 2, "çağrı=" + cagrilar.length);

console.log("sabit ve durum");
temizle();
y = await sabit.GET(istek("/api/sabit?ad=acilis&ses=sicak&hiz=sakin"));
bak("açılış sesi önbelleğe alınabilir", y.status === 200 && /s-maxage=31536000/.test(y.headers.get("cache-control")));
y = await sabit.GET(istek("/api/sabit?ad=acilis&ses=sicak&hiz=sakin&x=1"));
bak("fazladan parametre 400 (önbellek delinemiyor)", y.status === 400);
y = await durum.GET(istek("/api/durum")); d = await y.json();
bak("durum ucu anahtarı göstermeden bildiriyor", d.anahtar === true && d.ortam === "yerel" && !JSON.stringify(d).includes("deneme-anahtari"));
y = await durum.GET(istek("/api/durum?dene=1")); d = await y.json();
bak("durum?dene=1 yazı ve sesi sınıyor", d.yazi.tamam && d.yazi.cumle > 0 && d.ses.tamam && d.ses.model === "gemini-3.8-flash-tts" && d.ses.saniye > 0 && d.bicim["gemini-3.8-flash-tts"] === 1, JSON.stringify(d));
process.env.VERCEL_ENV = "production"; cagrilar.length = 0;
y = await durum.GET(istek("/api/durum?dene=1")); d = await y.json();
bak("canlıda deneme kapalı, Google'a istek gitmiyor", d.dene === "yalnızca önizlemede açık" && cagrilar.length === 0 && !d.yazi);
temizle();
delete process.env.GEMINI_API_KEY;
y = await dua.POST(istek("/api/dua", { tur: "sukur", kim: "kendim", adlar: "Elif" })); d = await y.json();
bak("anahtar yokken kalıp dua dönüyor", y.status === 200 && d.kaynak === "kalip" && d.neden === "anahtar_yok" && d.klipler[0].cumleler[0].includes("Elif"), JSON.stringify(d));

console.log("içerik");
bak("denetim Arapça harfi reddediyor", ciktiDenetle({ cumleler: ["Allah'ım bana yardım et.", "اللهم bana yardım et lütfen.", "Üçüncü cümle burada."], not: "" }) === null);
bak("denetim 'hidayet' ve 'nihayet' kelimelerine takılmıyor", ciktiDenetle({ cumleler: ["Allah'ım! Bana hidayet ver.", "Nihayet huzura erdir beni.", "Bana inayet eyle Rabbim."], not: "Bugün kendine iyi davran." }) !== null);
const uc = (c) => ciktiDenetle({ cumleler: [c, "Kalbime sükûnet ver Rabbim.", "Beni hayırla karşılaştır."], not: "" });
bak("denetim kaynak iddiasını reddediyor (ayette, hadiste, sûresinde, buyurdun)", [ "Âyette bildirdiğin gibi bana yardım et.", "Hadiste geçtiği gibi sabır ver.", "Fatiha sûresinde olduğu gibi yol göster.", "Sen sabredenlerle berabersin buyurdun." ].every((c) => uc(c) === null));
bak("denetim 'hadise' ve 'surette' kelimelerine takılmıyor", uc("Bu hadiseyi benim için hayra çevir.") !== null && uc("Beni hiçbir surette yalnız bırakma.") !== null);
bak("denetim okuyuş komutu gibi görünen parantezleri atıyor", uc("Bana ferahlık ver <laughs> Rabbim, yolumu aç.").cumleler[0] === "Bana ferahlık ver Rabbim, yolumu aç.");
bak("yerel durum: beddua aleyhte, fetva sorusu fetva", yerelDurum("ona beddua et") === "aleyhte" && yerelDurum("müzik dinlemek günah mı") === "fetva");
bak("sofra adları sekizle sınırlı, işaretler temizleniyor", istekTemizle({ tur: "sofra", adlar: "A<b>, B, C, D, E, F, G, H, I, J" }).adlar.length === 8 && istekTemizle({ tur: "sofra", adlar: "A<b>" }).adlar[0] === "A b");
bak("sofra kalıbı adları 've' ile diziyor", kalipDua(istekTemizle({ tur: "sofra", adlar: "Ayşe, Mehmet, Zeynep" }), "normal").cumleler[2].startsWith("Ayşe, Mehmet ve Zeynep kullarını"));
bak("parçalama: ilk parça iki cümle", parcala(["a", "b", "c", "d", "e"], 2)[0].length === 2 && parcala(["a", "b", "c", "d", "e", "f", "g"], 3).length === 3);

const uzunlar = Array.from({ length: 8 }, (_, n) => "x".repeat(200) + n);
bak("parçalama: uzun dua 600 karakterlik parçalara bölünüyor, cümle kaybolmuyor", parcala(uzunlar, 1).every((p) => p.join("").length <= 603) && parcala(uzunlar, 1).flat().join("|") === uzunlar.join("|"));

console.log(`\n${gecen} geçti, ${kalan} kaldı`);
process.exit(kalan ? 1 : 0);
