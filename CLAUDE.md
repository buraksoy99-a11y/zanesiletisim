# zanesiletisim.com — Zanes İletişim Kurumsal Web Sitesi

## Proje Özeti
Zanes İletişim'in (Vodafone Business Partner) kurumsal tanıtım sitesi. Aralık 2026 "Tek telefon" tasarımı İstanbul’daki altı mağazayı tanıtır. Geliştirme ve yayın ayrıntıları README.md içindedir.

## Teknik Stack
| Karar | Değer |
|-------|-------|
| Kaynak | `src/App.jsx`, tek sayfalık React |
| CSS | Yerel `src/style.css` |
| İkonlar | Yerel SVG bileşenleri |
| Font | Yerel Zanes Sans (Mona Sans'ın Türkçe alt kümesi; lisans asıl adı değiştirilmiş dosyada yasaklar) |
| Deploy | esbuild + React prerender → Cloudflare Pages `dist/` |
| Domain | `zanesiletisim.com` + `www` (Cloudflare DNS, Pages custom domain → `zanesiletisim.pages.dev`). Eski `zanesiletisim.info` 3 Kasım 2026'dan beri .com'a yönlenir ve 31 Ocak 2027'ye kadar kaldırılır; geribildirim göndericisi `geribildirim@zanesiletisim.info` (Email Routing yalnız .info'da) o tarihe kadar .com'a taşınır |
| GitHub | `buraksoy99-a11y/zanesiletisim` |

## Dosya Yapısı
```
src/            — React bileşenleri, stiller, mağaza verisi ve hareketler
public/poster/  — 3D telefonun durağan yedek görselleri (posters.cjs üretir)
index.html      — Üretim metadatası ve HTML şablonu
build.cjs       — Statik HTML + hashli JS/CSS üretimi
dist/           — Yalnız bu klasör yayınlanır (Git dışı)
functions/      — Pages Function: /api/geribildirim → geribildirim maili (şimdilik burakaksoy@zanes.com.tr) (deploy kökten koşulunca birlikte yüklenir)
workers/mailer/ — Dışa kapalı postacı Worker'ı (ayrı deploy: wrangler deploy --config workers/mailer/wrangler.jsonc)
wrangler.toml   — Pages proje ayarları (MAILER servis bağlantısı); tek kaynak
favicon.svg     — Kırmızı "Z" lettermark SVG favicon
robots.txt      — Search engine crawl directives
sitemap.xml     — Basit sitemap (tek URL)
```

## Tasarım ve site bölümleri ("Tek telefon", Aralık 2026)

- Sayfa boyunca tek bir gerçek zamanlı 3D telefon vardır; bölümler arkasından geçer. Renkler: Vodafone kırmızısı `#e60000`, açık gri `#edf0f3`, patlıcan `#230815`, SIM altını `#ffc24b`. Yazı: Zanes Sans.
- `src/stage/` ayrı bir Three.js modülüdür: `phone.js` model ve aksesuarlar, `screens.js` telefon ekranına çizilenler, `stage.js` kaydırma ve hareket, `map-data.js` OpenStreetMap kıyı hattı (ODbL, alt bilgideki atıf kalmalı). React yalnız `src/stage-state.js` üzerinden konuşur.
- Telefonun yeri `data-slot` kutularından okunur. 900px altında telefon uçmaz, kutusuyla kayar; diğer kutularda `public/poster/` görselleri durur. Model değişince `node posters.cjs` çalıştır.
- WebGL yoksa aynı görseller kalır. JavaScript kapalıysa bütün metinler ve form çalışır. Hareket azaltma tercihine uyulur.
- Bölümler: giriş (`Hero.jsx`, canlı kilit ekranı, renk seçici), hizmetler (`Layers.jsx`, üç adım), mağazalar (`Branches.jsx`, seçilen mağaza telefonda haritada), geri bildirim (çekim çubuğuyla puan), iletişim (`Contact.jsx`).
- **Geri bildirim ("Ziyaretiniz nasıldı?")** `src/Feedback.jsx` formu yönetir, telefon aynı puanı gösterir. `/api/geribildirim`e JSON gönderir (JavaScript'siz düz form); `functions/api/geribildirim.js` dışa kapalı `workers/mailer` Worker'ı (Email Service `send_email` bağlantısı) üzerinden mail atar (Burak kararı 2026-09-25: panel yok, e-posta). Alıcı şimdilik burakaksoy@zanes.com.tr (Burak kararı 2026-09-26, info@ kutusu erişilebilir olunca oraya döner; fonksiyondaki `TO` ile postacının `destination_address`'i birlikte değişir). Token yok; Pages bağlantıları `wrangler.toml`'da. Postacıya ulaşılamazsa 503. Kişisel bilgi alanı yok
- **İletişim** bölümünde telefon, e-posta ve adres bulunur.
- **Alt bilgi** — Logo + "25 yıldır aynı güvenle.", mağaza ve sayfa sütunları

## Mağazalar
| Site Adı | Ambar Kodu | Saat |
|----------|-----------|------|
| Mecidiyeköy Mağaza | MERKEZ | 09:00–21:00 |
| İstinyePark AVM | İSTİNYEPARK | 10:00–22:00 |
| Bağdat Caddesi Mağazası | ŞAŞKINBAKKAL | 09:00–21:00 |
| Akasya AVM | AKASYA | 10:00–22:00 |
| Cevahir AVM | CEVAHİR | 10:00–22:00 |
| ÖzdilekPark AVM | ÖZDİLEK | 10:00–22:00 |

## İletişim
- Telefon: 0545 363 64 64
- Email: info@zanes.com.tr

## Deploy
```bash
npm ci
npm run build
npm test
npx wrangler@4.132.0 pages deploy dist --project-name zanesiletisim --branch main
```

## Kurallar
- **Türkçe karakterler zorunlu** (ş, ç, ğ, ı, ö, ü) tüm UI text'lerinde
- **Build zorunlu** — yalnız `dist/` yayınlanır; kök şablon veya kaynak klasörü yayınlanmaz. Onaylı tasarım korunur.
- **Harici görsel yok** — Tüm sahneler ve simgeler yerelden sunulur. Mobil kırpım ve masaüstü çözünürlükleri birlikte korunur.
- **Tek görsel dil** — Yeni bölümler de aynı telefonun ekranını ve dört rengi kullanır.
- **Mağaza verisi tek yerde** — `src/stores.js` (sıra, saatler, yaklaşık koordinat, maket üstündeki yüzde cinsinden `mx/my`, harita hedefi). Harita linkleri `tests/map-links.json` ile korunur.
- **Teknik servis/tamir yok** — hizmetlerde sadece telefon satışı ve aksesuar
- **Tarife/paket bilgisi yok** — Vodafone'un işi, bayinin değil
