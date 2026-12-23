# Niyaz

Kişiye özel, sesli dua uygulaması. Kişi ne için dua etmek istediğini seçer, adını ve niyetini yazar;
uygulama ona özel bir Türkçe dua yazar ve sıcak bir sesle okur.

Dua türleri: dert ve sıkıntı, sofra duası, şükür, şifa, sınav ve iş, yolculuk, hayırlı olsun, sabah, gece, yas.

## Nasıl çalışır

| Dosya | Görevi |
| --- | --- |
| `public/index.html` | Tek sayfalık arayüz (bağımlılık yok). |
| `public/fonts/` | Alegreya ve Alegreya Sans yazı tipleri (SIL OFL 1.1). Sayfa tarayıcıdan başka hiçbir siteye istek atmaz. |
| `api/dua.js` | Duayı Google Gemini ile yazar, denetler, ses için imzalar. Ulaşamazsa hazır kalıba düşer. |
| `api/ses.js` | İmzalı dua cümlelerini Gemini TTS ile seslendirir (WAV). |
| `api/sabit.js` | Her duada aynı olan açılış ve kapanışın sesi; CDN önbelleğine alınır. |
| `api/durum.js` | Kurulum denetimi: anahtar tanımlı mı, hangi modeller kullanılıyor. Önizlemede `/api/durum?dene=1` Google'a küçük bir yazı ve ses isteği atıp sonucu gösterir. |
| `api/_lib/icerik.js` | Dua türleri, yapay zekâ talimatı, çıktı denetimi, hazır kalıplar. |
| `api/_lib/gemini.js` | Google API çağrıları. |
| `api/_lib/guvenlik.js` | İstek sınırı, metin imzası, ses seçenekleri. |

Paket bağımlılığı ve derleme adımı yoktur; Vercel `public/` klasörünü ve `api/` altındaki işlevleri yayınlar.

## Kurulum (Vercel)

1. [Google AI Studio](https://aistudio.google.com/apikey) üzerinden bir API anahtarı oluştur.
2. Vercel'de proje → **Settings → Environment Variables** bölümüne `GEMINI_API_KEY` adıyla ekle
   (Production ve Preview için).
3. Projeyi yeniden yayınla (Deployments → son yayın → Redeploy).
4. `https://<alan-adın>/api/durum` adresini aç; `"anahtar": true` görünüyorsa kurulum tamamdır.
   Önizleme adresinde `/api/durum?dene=1` gerçek bir yazı ve ses isteği de dener; bir sorun varsa nedenini gösterir.

Anahtar yokken site çalışır ama dualar hazır kalıptan gelir ve ses kapalıdır.

### Ortam değişkenleri

| Ad | Zorunlu | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | evet | | Google AI Studio anahtarı. |
| `GEMINI_YAZI_MODELI` | hayır | `gemini-3.8-flash` | Duayı yazan model. |
| `GEMINI_YEDEK_YAZI_MODELI` | hayır | `gemini-3.5-flash-lite` | İlk model kotaya takılırsa denenen model. |
| `GEMINI_SES_MODELI` | hayır | `gemini-3.8-flash-tts` | Seslendiren model. |
| `GEMINI_YEDEK_SES_MODELI` | hayır | `gemini-3.8-flash-lite-tts` | İlk ses modeli kotaya takılırsa denenen model. |
| `SES_SICAK`, `SES_AKICI`, `SES_OLGUN` | hayır | `Sulafat`, `Algieba`, `Gacrux` | Arayüzdeki üç sesin Google'daki adları. |
| `SES_PARCA_SAYISI` | hayır | `2` | Kişisel dua kaç ses parçasına bölünsün (1-3). |
| `IMZA_ANAHTARI` | hayır | anahtardan türetilir | Metin imzası için ayrı bir gizli değer. |

Google bir modeli kaldırırsa kodu değiştirmeden model adını buradan güncelleyebilirsin.

## Maliyet ve sınırlar

- Ücretsiz katmanın günlük istek sınırı düşüktür; birkaç denemeden sonra ses kotası dolabilir.
  Güncel fiyat ve sınırlar: <https://ai.google.dev/gemini-api/docs/pricing>
- Ücretsiz katmanda gönderilen metinler Google tarafından ürün geliştirmede kullanılabilir.
  Gerçek kullanıcılara açmadan önce ücretli katmana geç.
- Uygulamadaki istek sınırı sunucu belleğinde tutulur ve kabadır. Kesin bir tavan için
  Vercel Firewall'da `/api/` yoluna bir istek sınırı kuralı ve Google tarafında bütçe uyarısı ekle.

## Herkese açmadan önce

- Google tarafında ücretli katmana geç ve bütçe uyarısı kur.
- Vercel Firewall'da `/api/` için istek sınırı kuralı ekle.
- KVKK için aydınlatma metni ve açık rıza adımı ekle: yazılanlar din ve sağlık gibi özel nitelikli
  veri içerebilir ve yurt dışındaki bir servise (Google) gönderilir.
- Vercel'in Hobby planı ticari kullanıma izin vermez; gelir elde edilecekse Pro plana geç.

## İçerik ilkeleri

- Kişiye özel bölüm yapay zekâ ile yazılır; ayet ya da hadis değildir ve öyle sunulmaz.
  Ayet, hadis, sure adı ya da Arapça ibare içeren çıktı reddedilir ve hazır kalıp kullanılır.
- Uygulama fetva vermez; hüküm soranı Diyanet'in Alo 190 hattına yönlendirir.
- Kimsenin aleyhine dua yazılmaz; böyle isteklerde ferahlık ve hayır duası yazılır.
- Kendine zarar verme belirtisi olan yazılarda önce 112 ve ALO 183 gösterilir.
- Kişinin yazdıkları sunucuda kaydedilmez ve günlüğe yazılmaz.

## Yerelde çalıştırma

```bash
SAHTE=1 npm run dev          # anahtarsız, sahte yanıtlarla (ekranları denemek için)
GEMINI_API_KEY=... npm run dev   # gerçek Google çağrılarıyla
npm test                     # sunucu uçlarının denemeleri
```

Node.js 22 ya da üstü gerekir.
