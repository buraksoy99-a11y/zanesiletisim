# Zanes İletişim

Zanes İletişim’in “Tek telefon” tasarımlı kurumsal sitesi (Aralık 2026): sayfayı baştan sona gerçek zamanlı çizilen tek bir 3D telefon taşır. Mevcut Cloudflare Pages projesi `zanesiletisim` korunur; alan adı `zanesiletisim.com` (3 Kasım 2026'ya kadar `zanesiletisim.info`; eski adres .com'a yönlenir ve 31 Ocak 2027'ye kadar kaldırılır). AutomationLocal backend'i veya diğer uygulamalar bu bağımsız deponun parçası değildir.

## Geliştirme ve doğrulama

```bash
npm ci
npx playwright install chromium webkit
npm run build
npm test
```

- `src/`: React bileşenleri, yerel SVG ikonları ve hareketler.
- `src/stage/`: telefonu çizen Three.js modülü. `public/poster/`: aynı telefonun durağan görselleri; `node posters.cjs` üretir. Build için Blender ya da başka araç gerekmez.
- `public/art/`, DM Sans dosyaları ve `src/` altındaki `Sculpture.jsx`, `scene.js`, `scenes.js`, `phone3d.js`, `Face.jsx`, `GlassDialog.jsx`, `Directory.jsx`, `chapters.css`, `reactions.css` önceki tasarımdan kaldı ve kullanılmıyor.
- `index.html`: üretim metadatasını içeren HTML şablonu; doğrudan yayınlanmaz.
- `build.cjs`: React içeriğini HTML'e önceden işler, istemciyi hydrate eder ve hashli JS/CSS üretir.
- `dist/`: tek yayın çıktısı. Kaynak, testler, ekran görüntüleri ve source map içermez.
- `verify.cjs`: kendi geçici loopback sunucusunu açar. İki tarayıcı motorunda (Chromium + WebKit) 21 genişlikte taşma ve kırpılma, menü ve klavye odağı, sabit saatle canlı açık/kapalı durumu, sahte konumla en yakın mağaza, geribildirim formu, dokunma hedefleri, 3D sahnenin açılması, WebGL’in olmaması, kaybolması ve geri gelmesi, yatay telefon, geç gelen ya da yüklenemeyen betik, JavaScript’siz içerik ve mail fonksiyonu kontrollerini çalıştırır. `ENGINE=chromium` ya da `ENGINE=webkit` tek motoru koşar; ikisi ayrı terminalde yan yana çalışabilir. `BASE_URL` verilirse aynı kontroller bu adrese yönelir. Sonuçlar `artifacts/` altında; Git'e girmez.
- CI yalnız taslak PR hazır olduğunda veya elle başlatıldığında GitHub-hosted runner'da çalışır; hiçbir üretim sırrı istemez.

## Tek telefon

- React ile 3D sahne yalnız `src/stage-state.js` üzerinden konuşur. `src/Stage.jsx` sahneyi sayfa açıldıktan sonra ayrı dosya olarak yükler; o ana kadar `public/poster/` görselleri görünür.
- Telefonun yeri `data-slot` kutularından okunur. Geniş ekranda telefon sağ sütunda kalır, bölümler arkasından geçer. 900 piksel ve altında kutusuyla birlikte kayar, diğer kutularda görseller durur.
- Çizim döngüsü hareket bitince durur. WebGL yoksa, ekran kartı yerine yazılım çiziyorsa, modül yüklenemezse ya da grafik bağlamı kaybolursa görseller kalır; bağlam geri gelirse telefon yeniden başlar. Hareket azaltma tercihinde telefon geçişsiz yer değiştirir.
- Haritadaki kıyı hattı OpenStreetMap verisidir (ODbL). Alt bilgideki atıf kaldırılmaz.

## Yayın

Yalnız kullanıcının açık yayın onayıyla ve test edilmiş kaynakla:

```bash
npx wrangler@4.132.0 whoami
npx wrangler@4.132.0 pages project list
npx wrangler@4.132.0 pages deployment list --project-name zanesiletisim
npm run build
npx wrangler@4.132.0 pages deploy dist --project-name zanesiletisim --branch main
```

`pages deploy` depo kökünden koşulur; böylece `functions/` ve `wrangler.toml` (Pages ayarları, tek kaynak) birlikte yüklenir. Geribildirim maili token'sızdır: fonksiyon `MAILER` servis bağlantısıyla dışa kapalı `zanes-geribildirim-mailer` Worker'ına gider; onun e-posta bağlantısı yalnız geribildirim@zanesiletisim.info → burakaksoy@zanes.com.tr gönderebilir (geçici alıcı, Burak kararı 2026-09-26; info@ kutusu erişilebilir olunca oraya döner: alıcı `functions/api/geribildirim.js` `TO` ve postacı `destination_address` birlikte değişir, adres önce doğrulanmış hedef adres olmalı, test ikisinin eşleşmesini kontrol eder). Postacı değişirse `npx wrangler@4.132.0 deploy --config workers/mailer/wrangler.jsonc` (Workers yazma izni ister; varsayılan dar oturumda yoktur). Ön koşul (bir kez): `zanesiletisim.info`'da Email Routing açık (bu hesapta Email Sending ürünü kapalı; doğrulanmış tek adrese gönderim Routing ile çalışır), alıcı doğrulanmış hedef adres. Site .com'da olsa da gönderici şimdilik .info'da kalır; 31 Ocak 2027'den önce .com'a taşınır (fonksiyondaki `FROM` ile postacının `allowed_sender_addresses`'i birlikte değişir). Doğrulanmış adrese gönderim her planda ücretsizdir. Postacıya ulaşılamazsa form 503 döner ve ziyaretçiye telefon önerilir.

Projeyi yeniden oluşturma, DNS/SSL veya diğer Cloudflare projelerini değiştirme. Yayından önce önceki başarılı üretim sürümünü kaydet. Sonuç belirsizse yeniden yüklemek yerine deployment listesini kontrol et. Yayından sonra ana alan adında yeni içerik, JS/CSS/font yanıtları, e-posta bağlantısı ve tarayıcı hataları kontrol edilir. Sorunda önceki başarılı Pages sürümüne geri dönülür.

Wrangler oturumu süresi dolmuşsa kullanıcının kendi tarayıcısından giriş onayı gerekir. Sırlar dosyaya veya loga kopyalanmaz. Giriş için yalnız `account:read user:read pages:write` kapsamları yeterlidir; araç yenileme kapsamını kendisi ekler.

## İçerik ve yayın farkları

- 25 yıllık deneyim, 06 lokasyon, Business Partner ve hizmet metinleri kullanıcı tarafından verilip onaylandı; bağımsız işletme/ürün iddiası doğrulaması değildir.
- Altı mağazanın adresleri, saatleri, telefon/e-posta ve harita hedefleri önceki siteden korunur.
- Yerel önizleme ibaresi üretimde “Tüm hakları saklıdır.” olur; noindex kaldırılmış, canonical/robots/sitemap ve yapılandırılmış veri korunmuştur.
- Cloudflare'ın e-posta gizleme işleminin React HTML'ini değiştirmemesi için kök `email_off` yorumlarıyla sarılır; alan adı genelindeki güvenlik ayarları değiştirilmez.
- Hizmet açıklamaları doğrudan sayfadadır. Harici CDN veya izleme yok.
- Tek form "Ziyaretiniz nasıldı?" geribildirimidir: puan, mağaza, konu ve isteğe bağlı yorum `/api/geribildirim` adresine gider (JavaScript ile JSON, olmadan düz form). `functions/api/geribildirim.js` (Pages Function) cevabı doğrular ve dışa kapalı postacı Worker'ı (`workers/mailer`, Cloudflare Email Service bağlantısı) üzerinden şimdilik burakaksoy@zanes.com.tr'ye mail atar (ileride info@); 1-2 puan konu satırında "Düşük puan" diye başlar. Kişisel bilgi alanı yoktur; botlar için gizli `website` alanı ve aynı-site (Origin) kontrolü vardır.
