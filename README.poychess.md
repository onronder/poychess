# PoyChess

32 dilde, mobil uyumlu satranç platformu. React + Vinext / Cloudflare Workers, D1 ve chess.js kullanır.

## Oyun

- Bilgisayar rakibi: Web Worker içinde çalışan, dokuz seviyeli minimax / alfa-beta satranç motoru. Harici AI anahtarı gerekmez. Stockfish değildir; seviye isimleri resmî Elo puanı ifade etmez.
- Arkadaş maçı: 6 karakterli oda kodu ile iki cihaz. Sunucu hamleleri, oyuncu sırasını, saatleri ve sonuçları doğrular. İstemci yaklaşık 1,5 saniyede bir eşitlenir.
- Geri alma: arkadaş maçında istek gönderilir; rakip kabul edince son tek hamle geri alınır. Rakip reddedebilir, isteği gönderen iptal edebilir. Yeni hamle isteği iptal eder. Geçen süre geri verilmez, geri alınan hamlenin süre artışı çıkarılır. Bilgisayar maçında bot otomatik kabul eder ve son oyuncu/bot hamle çifti geri alınır.
- Bot merkez kontrolünü, at/fil gelişimini, rok güvenliğini ve oyun sonundaki piyon ilerlemesini ayrı değerlendirir. Açılışta sürekli piyon sürmek veya aynı taşı tekrar oynatmak gelişimi geciktirir. Taş alma dizileri ve şah tehditleri arama sınırında da incelenir. Taş türü kotası yoktur; kazandıran piyon hamleleri hâlâ seçilebilir. Bot seçenekleri 100, 200, 400, 600, 1000, 1500, CM, IM ve GM şeklindedir. Bunlar uygulama içi zorluk etiketleridir; resmî Elo ölçümü veya gerçek bir unvan iddiası değildir. Seviyeler 1–6 yarım hamle derinlik ve 80–2500 ms arama bütçesi kullanır; düşük seviyeler daha geniş hamle değerlendirme toleransına sahiptir. Süre dolduğunda yalnızca tamamen aranmış derinliğin sonuçları kullanılır.
- Rok, geçerken alma, dört taş seçeneğiyle terfi, mat, pat, tekrar ve 50 hamle beraberliği.
- Dört açıklamalı taktik, temel satranç dersleri, hamle inceleme ve PGN indirme.
- Yerel bilgisayar oyunu, taktik ilerlemesi ve oyun geçmişi bu tarayıcıda saklanır. Çevrim içi oyun odaları D1'de 24 saat geçerlidir. Oyuncu erişim anahtarı sekme oturumunda tutulur; sayfa yenilenince oyun devam eder.

## Profil, dil ve liderlik tablosu

- İlk oyundan önce 32 dilden biri, ülke ve ad/takma ad seçilir. Profil ayarlardan düzenlenebilir. Soyadı alanı isteğe bağlıdır ve hesap girişinde kullanılır; sunucuda özel profil bilgisi olarak saklanır. Herkese açık liste yalnızca ad/takma ad, ülke, puan ve oyun istatistiklerini içerir.
- Her yeni profil API üzerinden **100 Elo** ile oluşturulur. Galibiyet **+5**, mağlubiyet **−3**, beraberlik **0** puandır. Bu sabit PoyChess puan sistemidir; klasik rakip gücüne dayalı Elo veya resmî federasyon derecesi değildir. Puanlar sıfırın altında da olabilir; her kayıp tam 3 puandır.
- Yalnızca iki farklı profille oynanan yeni standart çevrim içi maçlar puanlıdır. Bot, taktik ve güncellemeden önce açılmış özel kurallı maçlar puansızdır. Gizli panel, erişim kodu, maç içi motor ipuçları ve vezir atlama ayarları kaldırıldı. Eski istekler sunucuda 410 ile reddedilir. Taktik öğretimindeki açıklamalı ipuçları korunur.
- D1 oyuncu ve sonuç kayıtlarını kalıcı tutar. İstemci puan gönderemez. Her oda için tek sonuç kaydı ve atomik D1 batch ile iki oyuncu güncellenir; sürüm kontrolü eşzamanlı maçlardaki kayıp güncellemelerini engeller. Mat, terk, beraberlik ve zaman aşımı puanlanır. İki oyuncu da ayrılmışsa sunucu biten saatleri sonraki profil veya sıralama isteğinde işler.
- Liderlik tablosu en az bir puanlı maç bitiren ilk 50 oyuncuyu gösterir. Dünya/oyuncunun ülkesi filtresi ve kendi sırası bulunur. Eşit puan: galibiyet, daha az maç, son olarak oyuncu kimliği sırası.
- Yeni hesaba 6 haneli, başka hesapla çakışmayan giriş kodu verilir. Bu kod paroladır; ayrı parola yoktur. Aynı ad/takma ad ve soyadla girişte kod doğrulanır; doğru kod yeni cihazda aynı profili ve Elo puanını açar. Soyadları ve giriş kodları liderlik tablosuna gönderilmez. Kod sadece oluşturulurken gösterilir; açık hesabın profil ayarlarından yenilenebilir. Eski hesaplar kendi açık oturumlarında profili kaydederek kod oluşturur. E-posta ile kurtarma yoktur; kod kaybolduğunda açık bir oturum gerekir.
- Bu topluluk sıralamasıdır; bir kişinin farklı tarayıcılarda yeni profiller açmasını veya harici motor kullanmasını tespit eden bir sistem içermez.

## Giriş kodu ve oturumlar

Kodlar sunucu dışı gizli POYCHESS_CODE_KEY ile HMAC kullanılarak ayrıştırılır; doğrulama girdisi bcryptjs (cost 10) ile saklanır. Kod veya anahtar kaynak kodda, D1'de ya da istemci paketinde düz metin değildir. Benzersiz code_digest indeksi çakışmayı önler. Ad/soyad NFKC, boşluk ve Türkçe küçük harf normalleştirmesiyle eşleştirilir. Hesap başına 15 dakikada 6 giriş denemesi, ağ başına 100 giriş denemesi uygulanır. Yeni cihazlar ayrı, 90 günlük rastgele oturum anahtarı alır; yalnız özetleri saklanır. Bir cihazdan çıkış diğerlerini kapatmaz; hesap silme tüm oturumları kaldırır.

POYCHESS_CODE_KEY Sites ortam değişkenlerinde secret olarak saklanır. Geliştirmede ayrı bir anahtar .dev.vars içinde kullanılır ve Git'e eklenmez. Anahtar otomatik döndürülmemelidir; değiştirilirse eski kodlarla giriş doğrulanamaz.

## Hesap silme

Ayarlar → Oyuncu profili → Hesabı sil yolunda onay kutusu ve ayrı silme düğmesi bulunur. Kimliği doğrulanmış DELETE /api/profile isteği ve confirm: true gerekir. Aktif çevrim içi oyun varsa önce bitirilir veya terk edilir; bekleyen maç sonuçları işlenmeden hesap silinmez. Tek D1 batch içinde oyuncu/sonuç kayıtları kaldırılır, oda adları anonimleştirilir, oyuncu bağlantıları ve oda erişim anahtarları iptal edilir. Rakiplerin önceden kazanılmış puanları korunur; bekleme odaları kapatılır. Başarılı yanıttan sonra bu tarayıcıdaki PoyChess verileri temizlenir ve başlangıç ekranı açılır. Başka cihazlarda önceden kaydedilmiş geçmiş kopyaları uzaktan silinmez.

## Desteklenen 32 dil

İlk açılışta varsayılan dil İngilizcedir. Dil menüsünden Türkçe veya diğer diller seçilebilir; kaydedilmiş cihaz ve profil tercihleri sonraki açılışlarda korunur.

Türkçe, İngilizce, İspanyolca, Fransızca, Almanca, İtalyanca, Portekizce, Rusça, Ukraynaca, Arapça, Farsça, İbranice, Hintçe, Bengalce, Urduca, Basitleştirilmiş Çince, Geleneksel Çince, Japonca, Korece, Endonezce, Malayca, Vietnamca, Tayca, Felemenkçe, Lehçe, Romence, Macarca, Çekçe, İsveççe, Danca, Norveççe ve Fince.

Menüler, profil, liderlik tablosu, oyun sonuçları, taktik açıklamaları ve dersler çevrilir. Ülke adları seçilen dile göre gösterilir. Arapça, Farsça, İbranice ve Urduca sağdan sola düzen kullanır; satranç tahtası, koordinatlar ve hamle notasyonu yön değiştirmez. Dil tercihi profilde saklanır. Çeviriler lib/locales altında aynı 395 mesaj kimliğini kullanır; Türkçe/İngilizce dışındaki dil paketleri ilk seçimde yüklenir.

## Çalıştırma

Node.js 24 önerilir.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_powerful_triton.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_funny_norrin_radd.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_closed_steve_rogers.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_omniscient_johnny_storm.sql
npm run dev -- --hostname 127.0.0.1
```

Yerel adres: http://127.0.0.1:5173. Mobil cihazdan uzaktaki yayımlanmış URL kullanılmalıdır. Sites yeni projeyi özel erişimle yayımlar; farklı hesaplardan ziyaret için site paylaşım ayarı ayrıca açılmalıdır. Yerel önizlemenin veritabanı yayımlanan sitenin veritabanından ayrıdır.

## Doğrulama

```sh
npx tsc --noEmit
node --test tests/locales.test.mjs
node --test tests/rules.test.mjs
node --test tests/engine.test.mjs
node --test --test-concurrency=1 tests/rooms.test.mjs tests/ratings.test.mjs tests/delete-account.test.mjs tests/account-auth.test.mjs
```

Oda testleri çalışan 127.0.0.1:5173 sunucusunu ve yerel D1 veritabanını kullanır. Kota ve saat sınır durumlarını hızlı test etmek için yalnızca oluşturduğu test odalarının yerel kayıtlarını düzenler. Üretim sunucusunda çalışmaz.

`public/chess.js`, chess.js 1.4.0 üzerine vezir atlama desteği eklenmiş yerel türevdir. Lisansı `public/chess-LICENSE` dosyasındadır. Üzerine node_modules kopyalamayın; sürüm yükseltirken `setQueenJumpLimits`, saldırı ışını ve hamle üretimi değişikliklerini koruyup testleri çalıştırın. İstemci, sunucu ve motor aynı türevi kullanır. Taş SVG'leri uygulamaya özeldir.

Motor performans için bu yerel türevin `_moves`, `_makeMove`, `_undoMove` ve konum sayacı işlevlerini kullanır. Motor testleri normal ve süreyle kesilen aramalardan sonra tahta, rok, geçerken alma, terfi ve tekrar sayaçlarının korunduğunu doğrular. Bu arayüzler değişirse motor adaptörünü de güncelleyin.

Hesap başlangıcı: Ad, soyad ve ülke ilk ekranda girilip Devam et seçilir. Dil arayüz tercihidir. Sunucu yalnızca bu ad, soyad ve ülke eşleşmesinin varlığını döndürür (ağ başına 15 dakikada 30 sorgu). Hesap varsa kod alanı açılır; yoksa aynı bilgilerle yeni hesap oluşturma onayı gösterilir. Ad, soyad veya ülke değişirse kontrol sıfırlanır; eşzamanlı kayıt çakışması kodla girişe yönlendirir.

0004 migration mevcut hesapları değiştirmeden tekillik indeksini (login_key, country) yapar. Ülke değişikliği mevcut giriş koduyla doğrulanır. Aynı ad-soyad farklı ülkelerde ayrı hesap açabilir.


## Yönetici paneli
Sunucudaki POYCHESS_ADMIN_ID yalnızca site sahibinin seçtiği hesabın sabit kimliğine ayarlanır. Kullanıcı adı, profil isteği veya tarayıcı rol alanı yetki vermez. Değer ayarlanmamışsa yönetici API kapalıdır. Ayarlar içindeki yönetici paneli 25 kişilik sayfalar ve isim araması sunar; özel soyad veya giriş kodlarını listelemez. Her silme için yönetici oturumu, güncel 6 haneli kod ve açık onay gerekir. Kendi hesabını bu panelden silemez; kendi profilindeki hesap silme akışını kullanır. Silme atomik olarak oturumları ve oda erişimini iptal eder, adları anonimleştirir, devam eden maçları puansız kapatır. Tamamlanmış maçlardaki rakip puanları korunur. admin_actions yalnızca işlemin kimliğini, yönetici/hedef hesap kimliklerini ve zamanını tutar.
Yerel yönetici testleri yalnızca .dev.vars içindeki POYCHESS_ADMIN_ID=00000000-0000-4000-8000-000000000099 test kimliğiyle çalışır. Bu kimliği üretime taşımayın. tests/admin-players.test.mjs ve tests/delete-account.test.mjs birlikte, --test-concurrency=1 ile çalıştırılır. 0005_plain_luminals.sql yalnızca admin_actions tablosunu ekler.


### Yönetici görünümü, ban ve özel bilgiler
- Ayrı uygulama veya alt hesap yoktur. Oyun içindeki Ayarlar → Yönetici paneli kullanılır.
- Sunucu yalnızca POYCHESS_ADMIN_ID ile eşleşen kayıt kimliğine admin=1, tüm diğer mevcut/yeni hesaplara admin=0 döndürür. İstemciden gönderilen admin, id veya Elo alanları yetki vermez. İsim değişiklikleri yetkiyi değiştirmez.
- Özel profil okuma/yazma işlemleri doğrulanmış oturum sahibine bağlıdır. Bu uygulama düzeyinde erişim denetimidir; veritabanı RLS özelliği etkinleştirildiği iddia edilmez.
- /api/admin/dashboard ad, soyad, ülke, Elo ve yaklaşık oyun süresini yalnızca yöneticiye döndürür. Genel sıralamada soyad/süre bulunmaz. Giriş kodları hiçbir yönetim yanıtında bulunmaz.
- PATCH /api/admin/players ban/unban işlemleri mevcut yönetici kodu, açık onay, aynı kaynak ve deneme sınırı gerektirir. Yönetici kendini banlayamaz.
- Ban tüm profil oturumlarını kapatır, ana tokenı değiştirir ve bekleyen/aktif maçları puansız kapatır. Profil ve tamamlanmış maç puanları korunur. Ban kalkınca oyuncu mevcut koduyla tekrar giriş yapar; eski oturumlar geçersiz kalır.
- Oynama süresi 15 saniyelik etkinlik bildirimleriyle, görünür oyun ekranındaki aktif bot/çevrim içi maçlarda yaklaşık ölçülür. Sunucu kendi saatini kullanır; istemciden süre kabul etmez. 45 saniyeden uzun boşluklar ve önceki oyunlar sayılmaz. Aynı hesabın cihazları aynı zaman damgasını paylaşır. Bu yaklaşık kullanım ölçümüdür, puan veya ödül belirlemez.
- Migration 0006 yalnızca ban ve süre sütunlarını ekler; eski verileri değiştirmez.
- Yerel doğrulama: admin-players, account-auth, delete-account, ratings ve locales testleri. Gerçek oyuncular test için banlanmaz veya silinmez.

### Daha kolay bot seviyeleri
Yeni oyun seçimi 100 seviyesinde başlar. 100–400 yalnızca tek hamleyi değerlendirir ve taş alışverişlerini uzatarak hesaplamaz; 600–1500 daha kısa arama ve artan hata payıyla oynar. CM/IM/GM daha derin hesaplar. Açılışta farklı taşları geliştirme korunur. Seviye adları kalibre edilmiş federasyon Elo puanı değildir. Motor ve ayar dosyası sürümlü URL ile yenilenir.
