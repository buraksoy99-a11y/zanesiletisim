# Zanes İletişim

Zanes İletişim’in Liquid Glass tasarımlı kurumsal sitesi (Aralık 2026). Mevcut Cloudflare Pages projesi `zanesiletisim` korunur; alan adı `zanesiletisim.com` (3 Kasım 2026'ya kadar `zanesiletisim.info`; eski adres .com'a yönlenir ve 31 Ocak 2027'ye kadar kaldırılır). AutomationLocal backend'i veya diğer uygulamalar bu bağımsız deponun parçası değildir.

## Geliştirme ve doğrulama

```bash
npm ci
npx playwright install chromium webkit
npm run build
npm test
```

- `src/`: React bileşenleri, yerel SVG ikonları ve hareketler.
- `public/art/` altında bu site için Blender’da modellenen cihazlar ve cam yüzeyler WebP olarak bulunur. Açılış görselinin mobil kırpımı ayrı, masaüstünde iki çözünürlüğü var. Tarayıcı yalnız uygun seçeneği indirir. Build için Blender gerekmez.
- `index.html`: üretim metadatasını içeren HTML şablonu; doğrudan yayınlanmaz.
- `build.cjs`: React içeriğini HTML'e önceden işler, istemciyi hydrate eder ve hashli JS/CSS üretir.
- `dist/`: tek yayın çıktısı. Kaynak, testler, ekran görüntüleri ve source map içermez.
- `verify.cjs`: kendi geçici loopback sunucusunu açar. İki tarayıcı motorunda (Chromium + WebKit) 21 genişlikte taşma, kırpılma, menü, görseller ve harita işaretleri, sabit saatle canlı açık/kapalı durumu, sahte konumla en yakın mağaza, konum reddinde listeye erişim, hizmet pencereleri ve klavye odağı, geribildirim formu (eksik puan, gönderilen veri, hata durumu) ve mail fonksiyonu (doğrulama, mail içeriği, köken/bot kontrolü, 503), dokunma hedefleri, reduced-motion ve JavaScript olmadan içerik kontrollerini çalıştırır. `BASE_URL` verilirse aynı kontroller bu adrese yönelir. Sonuçlar `artifacts/` altında; Git'e girmez.
- CI yalnız taslak PR hazır olduğunda veya elle başlatıldığında GitHub-hosted runner'da çalışır; hiçbir üretim sırrı istemez.

## Kaydırma ve üç boyutlu sahneler

- İlk ekran, ürünler ve hizmet pencereleri için Three.js gerekmez. `src/Sculpture.jsx` yakınındaki görünür sahneye göre tek bir `scenes-*.js` dosyasını dinamik olarak yükler. `src/scenes.js` cam şeritleri, yansımaları ve tanecikleri, `src/phone3d.js` puana tepki veren telefonu çizer. Kaydırma hızı ve konumu tarayıcının kontrolünde kalır.
- `src/Directory.jsx` ve `src/Contact.jsx` içindeki İstanbul maketi ve ahize Blender’da üretildi. Maketteki işaretler şematiktir. En yakın mağazanın hesabı `src/stores.js` içindeki coğrafi koordinatları kullanır.
- WebGL 2 desteği veya uygun donanım yoksa, sahne yüklenemezse ya da grafik bağlamı kaybolursa yerel WebP ve SVG görselleri kullanılabilir. Hareket azaltma tercihiyle açılan sayfa Three.js indirmez.
- `npm test` açılışta modülün istenmediğini, destekli tarayıcıda kaydırmanın yeni çizim ürettiğini, işaret ve mağaza eşleşmesini, WebGL kapalıyken alternatif görselleri ve hareket tercihinin değişmesini de denetler.

## Yayın

Yalnız kullanıcının açık yayın onayıyla ve test edilmiş kaynakla:

```bash
npx wrangler@4.132.0 whoami
npx wrangler@4.132.0 pages project list
npx wrangler@4.132.0 pages deployment list --project-name zanesiletisim
npm run build
npx wrangler@4.132.0 pages deploy dist --project-name zanesiletisim --branch main
```

`pages deploy` depo kökünden koşulur; böylece `functions/` ve `wrangler.toml` (Pages ayarları, tek kaynak) birlikte yüklenir. Geribildirim maili token'sızdır: fonksiyon `MAILER` servis bağlantısıyla dışa kapalı `zanes-geribildirim-mailer` Worker'ına gider; onun e-posta bağlantısı yalnız geribildirim@zanesiletisim.com (geçiş için .info da) → burakaksoy@zanes.com.tr gönderebilir (geçici alıcı, Burak kararı 2026-09-26; info@ kutusu erişilebilir olunca oraya döner: alıcı `functions/api/geribildirim.js` `TO` ve postacı `destination_address` birlikte değişir, adres önce doğrulanmış hedef adres olmalı, test ikisinin eşleşmesini kontrol eder). Postacı değişirse `npx wrangler@4.132.0 deploy --config workers/mailer/wrangler.jsonc` (Workers yazma izni ister; varsayılan dar oturumda yoktur). Ön koşul (bir kez): `zanesiletisim.com`'da Email Routing açık (bu hesapta Email Sending ürünü kapalı; doğrulanmış tek adrese gönderim Routing ile çalışır), alıcı doğrulanmış hedef adres. Gönderici .com'dadır. Yayın sırası: önce postacı (iki göndericiyi de kabul eder), sonra site; .info 31 Ocak 2027'de kapanınca postacı listesinden .info çıkarılır. Doğrulanmış adrese gönderim her planda ücretsizdir. Postacıya ulaşılamazsa form 503 döner ve ziyaretçiye telefon önerilir.

Projeyi yeniden oluşturma, DNS/SSL veya diğer Cloudflare projelerini değiştirme. Yayından önce önceki başarılı üretim sürümünü kaydet. Sonuç belirsizse yeniden yüklemek yerine deployment listesini kontrol et. Yayından sonra ana alan adında yeni içerik, JS/CSS/font yanıtları, e-posta bağlantısı ve tarayıcı hataları kontrol edilir. Sorunda önceki başarılı Pages sürümüne geri dönülür.

Wrangler oturumu süresi dolmuşsa kullanıcının kendi tarayıcısından giriş onayı gerekir. Sırlar dosyaya veya loga kopyalanmaz. Giriş için yalnız `account:read user:read pages:write` kapsamları yeterlidir; araç yenileme kapsamını kendisi ekler.

## İçerik ve yayın farkları

- 25 yıllık deneyim, 06 lokasyon, Business Partner ve hizmet metinleri kullanıcı tarafından verilip onaylandı; bağımsız işletme/ürün iddiası doğrulaması değildir.
- Altı mağazanın adresleri, saatleri, telefon/e-posta ve harita hedefleri önceki siteden korunur.
- Yerel önizleme ibaresi üretimde “Tüm hakları saklıdır.” olur; noindex kaldırılmış, canonical/robots/sitemap ve yapılandırılmış veri korunmuştur.
- Cloudflare'ın e-posta gizleme işleminin React HTML'ini değiştirmemesi için kök `email_off` yorumlarıyla sarılır; alan adı genelindeki güvenlik ayarları değiştirilmez.
- Açılışta ve iletişim bölümünde kırmızı ve saydam cam şeritler kullanılır. Hizmetlere ilişkin ayrıntılar yerel `dialog` pencerelerinde açılır. JavaScript olmadan açıklamalar doğrudan görünür. Hareket azaltma tercihinde giriş animasyonu ve imleç hareketi devre dışı kalır. Harici CDN veya izleme yok.
- Tek form "Ziyaretiniz nasıldı?" geribildirimidir: puan, mağaza, konu ve isteğe bağlı yorum `/api/geribildirim` adresine gider (JavaScript ile JSON, olmadan düz form). `functions/api/geribildirim.js` (Pages Function) cevabı doğrular ve dışa kapalı postacı Worker'ı (`workers/mailer`, Cloudflare Email Service bağlantısı) üzerinden şimdilik burakaksoy@zanes.com.tr'ye mail atar (ileride info@); 1-2 puan konu satırında "Düşük puan" diye başlar. Kişisel bilgi alanı yoktur; botlar için gizli `website` alanı ve aynı-site (Origin) kontrolü vardır.
