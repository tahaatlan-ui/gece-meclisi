# Gece Meclisi - Adım 1: Tasarım

| Dil | Oyun adı |
|---|---|
| Türkçe | Gece Meclisi |
| İngilizce (ve diğer diller) | Crimson Village |
| İspanyolca | Consejo Nocturno |

- Dil telefonun dilinden seçilir; Ayarlar'dan değiştirilebilir. Her oyuncu kendi dilinde oynar (kurucu metin değil kod gönderir).
- Menü, lobi ve arayüz telefonun karanlık/aydınlık ayarını izler. Oyun içindeki köyde ise gerçek gece–gündüz döngüsü vardır: sabah hava yumuşakça aydınlanır, meclis kararından sonra kararır.

## 1. Dosya yapısı

```
gece-feneri/
├── App.tsx                  Şimdilik dil/tema önizlemesi, sonra ekran yönlendirme
├── locales/                 Telefondaki uygulama adı (3 dil)
├── app.json / eas.json
├── src/
│   ├── game/                Saf TypeScript, sadece kurucuda çalışır
│   │   ├── roles.ts         (bu adımda)
│   │   ├── types.ts
│   │   ├── notes.ts         Not defteri kuralları
│   │   ├── events.ts        Kişiye özel gece olayları (bu adımda)
│   │   ├── setup.ts         Rol dağıtımı
│   │   ├── night.ts         Gece çözümleme
│   │   ├── vote.ts
│   │   ├── win.ts
│   │   └── __tests__/
│   ├── i18n/                tr, en, es (bu adımda)
│   ├── net/
│   │   ├── protocol.ts      Mesaj tipleri
│   │   ├── server.ts        TCP sunucu (kurucu)
│   │   ├── client.ts
│   │   ├── discovery.ts     Bonjour yayın / tarama
│   │   ├── room.ts          Kurucudaki oda mantığı
│   │   ├── types.ts         (izinler app.json içinde)
│   │   └── playerView.ts    Oyuncuya özel, filtrelenmiş durum
│   ├── store/               Uygulama durumu
│   ├── screens/             Menu, CreateRoom, JoinRoom, Lobby, RoleReveal,
│   │                        Night, Morning, Day, Vote, GameOver,
│   │                        RolesGuide, Settings
│   ├── three/               models, stage (animasyon), cutscenes, SceneView
│   ├── audio/
│   └── ui/                  theme.ts, ortak bileşenler
└── assets/sounds/           Özgün, kodla üretilen sesler
```

Kurucunun kendi ekranı da diğerleri gibi yalnızca `playerView` çıktısını alır.

## Karakterler (Özelleştir)

Karakter beş parçadan kurulur: şapka (20 + yok), maske (13 + yok), üst (20), alt (12), ayakkabı (10). Lobide “Özelleştir” sekmesinden seçilir, “Rastgele” tuşu vardır, kamera karakterine yaklaşır. Son görünüm telefonda saklanır. Üst kıyafetin rengi evin sancağıdır.

Hiçbir parçada gri yoktur: gri yalnızca kimliği bilinmeyen gölgenin rengidir.

## 3. Temel kurallar

- Gece herkes bir eve gidebilir veya evde kalır. Yeteneği olmayanlar da gezebilir (iz karıştırır).
- Kimse başkasının yürüyüşünü görmez; herkes yalnızca kendininkini görür.
- Gece seçimleri aynı anda toplanır, süre bitince kurucuda sırayla çözülür.
- Seçimlerden sonra, hâlâ geceyken canlandırma oynar: kendi karakterin eve gidip işini yapar, ardından seni ilgilendirenler (tuzağına basan, evine saldıran, gözetlediğin eve giren) kimliksiz gri gölge olarak gelir.
- Her rolün kapıda kendine ait hareketi vardır (Kahin kristal küre, Dedektif büyüteç, Gözcü dürbün, İz Sürücü fener ve ayak izleri vb.); karakterler kol ve bacaklarıyla yürür.
- Seri Katil'in saldırısı pencerede yarasalarla değil, maskeli ve bıçaklı ayrı bir sahneyle görünür.
- Hiçbir olay iki kez gösterilmez ve "tekrar izle" yoktur: başına gelen pencerede, yaptığın ve gördüğün köyde bir kez oynar.
- "Bulgular" defteri hangi eve gittiğini ve ne öğrendiğini gösterir; idam oylamasında kendine oy verebilirsin.
- Oylama, herkes oy verse bile süre dolana kadar sürer.
- Vampirler gece kendi aralarında yazışır. Hedefi Lider seçer (Lider yoksa çoğunluk, eşitlikte rastgele).
- Saldırıyı tek vampir taşır: önce Vampir, yoksa Lider, o da yoksa Engelleyici (tek kalan vampirse engellemek yerine saldırır).
- Tartışma, yaşayan herkes "Hazırım" derse erken biter. Ölüler kendi aralarında "hayalet sohbeti"nde konuşabilir; yaşayanlar görmez.
- Oylama: en çok oy alan asılır, eşitlikte kimse asılmaz. "Pas" verilebilir. Kimin kime oy verdiği görünür, oy ağırlıkları ve toplamlar gösterilmez (Muhtar gizli kalır).
- Ölünce rolün açıklanması lobi ayarıdır (varsayılan: açık). Asılanın rolü her zaman açıklanır.
- Kurucu yalnızca **Köy / Vampir / Tarafsız / Rastgele** sayılarını seçer; roller kurayla belirlenir (`src/game/deal.ts`). En az 1 vampir gerekir ve vampirler her zaman oyuncuların yarısından azdır.
- Oyun bitince perde arkasında olan her şey jenerik gibi akar (`src/ui/Credits.tsx`).
- Odaya otomatik bulma, QR kod ya da IP adresiyle katılınır.

## 4. Roller

### Köy (kazanma: tüm Vampirler, Seri Katil ve Bombacı ölür)

| Rol | Yetenek |
|---|---|
| Köylü | Yetenek yok, gezebilir |
| Doktor | Gittiği evin sahibini saldırıdan kurtarır. Kendini oyunda 1 kez |
| Kahin | Hedefin "Vampir" mi "Vampir değil" mi olduğunu öğrenir |
| Dedektif | Hedef bu gece saldırılan bir eve gittiyse "İzli", yoksa "İzsiz" |
| Gözcü | Bir eve bu gece kimlerin geldiğini görür |
| İz Sürücü | Hedefin hangi eve gittiğini görür (veya "evden çıkmadı") |
| Tuzakçı | Bir eve tuzak kurar (kendi evi olabilir, üst üste aynı ev olmaz). Gelen herkes yakalanır: o geceki işi iptal olur, ertesi gece evinden çıkamaz. Kimin yakalandığını yalnızca yakalanan öğrenir |
| Muhafız | Bir evi bekler. Saldırı olursa ev sahibi kurtulur, saldırgan ve Muhafız ölür |
| Avcı | Ölünce (gece veya oyla) birini vurabilir |
| Muhtar | Oyu gizlice 2 sayılır |

### Vampir (kazanma: Seri Katil/Bombacı yokken Vampir sayısı diğer canlılara eşit veya fazla)

| Rol | Yetenek |
|---|---|
| Vampir | Ortak saldırıyı yapar |
| Vampir Lideri | Hedefi seçer, Kahine "Vampir değil" görünür |
| Engelleyici | Hedefi evde tutar: yeteneği ve ziyareti iptal olur |

### Tarafsız

| Rol | Yetenek | Kazanma |
|---|---|---|
| Soytarı | Yok, gezebilir | Oylamada asılırsa (oyun sürer) |
| Bombacı | Her gece bir eve bomba koyar; en az 3 bombalı ev varken hepsini patlatabilir | Son hayatta kalan |
| Seri Katil | Her gece birini öldürür. Vampir saldırısından ve engellemeden etkilenmez | Son hayatta kalan |
| Hayatta Kalan | 3 yelek; giydiği gece saldırıdan korunur | Oyun bitince hayattaysa (kazananla birlikte) |

## 5. Gece işlem sırası

| Sıra | İşlem |
|---|---|
| 0 | Önceki gece tuzağa yakalananlar bu gece seçim yapamaz |
| 1 | Tuzaklar kurulur |
| 2 | Engelleyici birini evde tutar (tuzaklı eve giderse tutamaz; Seri Katil engellenmez) |
| 3 | Ziyaretler kesinleşir; tuzağa giden herkes yakalanır |
| 4 | Hayatta Kalan yeleği, Doktor, Muhafız |
| 5 | Vampir saldırısı, ardından Seri Katil (her biri için: Muhafız > yelek > Doktor) |
| 6 | Bomba koyma veya patlatma |
| 7 | Kahin, Dedektif, Gözcü, İz Sürücü sonuçları |
| 8 | Ölümler açıklanır, Avcı atışı, kazanan kontrolü |

## 6. Çakışma kuralları

| Durum | Sonuç |
|---|---|
| Tuzak + Muhafız aynı evde | Tuzak önce çalışır: Muhafız da saldırgan da yakalanır, kimse ölmez |
| Tuzakçı tuzaklı eve gider | Yakalanmaz |
| Aynı eve iki saldırgan, Muhafız var | Muhafız ilkini (vampir) durdurur, ikincisi devam eder |
| Doktor | Saldırıdan ve Muhafız çatışmasından kurtarır (hedeflediği kişiyi) |
| Bomba | Doktor, yelek, Muhafız koruyamaz. O gece bombalı evde bulunan herkes ölür. Bombacı öldükten sonra bombalar patlamaz |
| Ev sahibi dışarıdayken saldırı | Saldırgan bekler, dönüşte yakalar (dışarı çıkmak kaçış sağlamaz) |
| Ziyaretçi saldırılan evde | Vampir/Seri Katil yalnızca ev sahibini öldürür |
| Aktör aynı gece öldü | Seçimi yine de işlenir |
| Avcı başka bir Avcıyı vurdu | Vurulan Avcı da atış yapar |
| Bomba koyuluyor, kimse ölmüyor | "3 sessiz tur" sayacı sıfırlanır |

## 7. Kişiye özel gece olayları

Sabah, etkilenen oyuncu (ölmüş olsa da) yalnızca kendi başına gelenleri görür. Kimin yaptığı hiçbir zaman gönderilmez.

| Olay | Oyuncunun gördüğü |
|---|---|
| Saldırıda öldü | Evine saldırıldı, hayatta kalamadı |
| Doktor kurtardı | Saldırıya uğradı, biri yaralarını sardı |
| Muhafız / tuzak / yelek kurtardı | Saldırı nasıl savuşturuldu |
| Engellendi | Evden çıkamadı |
| Tuzağa yakalandı | Ertesi gece hareket edemez |
| Bomba | Patlamada öldü |
| Muhafızlık yaparken öldü | Nöbette öldü |
| Avcı vurdu | Vuruldu |

Ölen kişiye ayrıca "kurtarıldın" mesajı gösterilmez; aynı mesaj iki kez gelmez (saldırı sayısı sızmasın). Herkese yapılan sabah duyurusunda yalnızca ölenler (ve ayar açıksa rolleri) yer alır.

### 2,5D köy

Oyun yatay ekranda oynanır. Sabit açılı izometrik kamera, tam ekran; sohbet ve oylama paneli sağdadır, kapatılınca köy ortalanır. Evler yuvarlak düzende meydanı çevreler, ortada dumanı tüten meclis binası vardır; köyü sık orman sarar. Dik, kıvrık saçaklı ahşap çatılar, sıcak pencere ışıkları, taş yollar. Gece mor sis ve yanan pencereler, gündüz aynı köy gündüz tonlarında; geçiş 5 saniyelik alacakaranlıkla olur. Işık ve gölgeler modellere önceden işlenir. Ahşap, kiremit, taş, zemin ve yaprak dokuları görüntü dosyası olmadan ekran kartında üretilir (Ayarlar'dan kapatılabilir). Serbest gezinme ve joystick yok: eve ya da üstündeki isim levhasına dokunulur, karakter kendisi gidip döner. Yürüyüşü yalnızca sahibi görür. Kendi evin ince altın halka ve levhayla belli olur. Gece herkes evindedir, gündüz meydanda toplanır.

### Gece animasyonları

Olaylar yalnızca kendi evinin penceresinden, dışarıdan görünür (ev içi modellenmez). Gelen kişi her zaman aynı gri gölgedir.

| Olay | Pencerede görünen |
|---|---|
| Öldürülme | Gölge yaklaşır, bıçaklar, ışık kızarır, karakterin pencerenin altına düşer, ışık söner |
| Doktor | Pencere yeşile döner, yeşil artılar yükselir |
| Bomba | Pencereden patlama ve parçalar |
| Tuzak / Muhafız / Yelek / Engelleme / Avcı | Kapan, kalkan, ışık halkası, çarpı, ok |

## 8. Not defteri

- Her oyuncunun kendine özel not defteri vardır: tek bir “Not defterim” alanı (500 karakter). Yalnızca yaşarken yazılır.
- Not yazıldıkça kurucuya gider; kurucu, açılma koşulu oluşmadan kimseye göndermez.
- Yalnızca **asılan** oyuncunun notları açılır: rolüyle birlikte herkesin ekranının ortasına gelir. Başka şekilde ölenin notu gizli kalır.

## 9. Kazanan kontrolü (bu sırayla)

1. Kimse kalmadıysa: berabere.
2. 2 veya daha az kişi kaldı ve içlerinde Seri Katil ya da Bombacı var: o kazanır (ikisi birlikteyse Seri Katil).
3. Vampir, Seri Katil, Bombacı kalmadı: Köy kazanır.
4. Seri Katil/Bombacı yok ve Vampir sayısı >= diğerleri: Vampirler kazanır.
5. Üst üste 3 tur kimse ölmezse: berabere.

Hayatta Kalan yaşıyorsa kazanana eklenir; Soytarı asıldıysa ayrıca kazanmıştır.

## Güncellemeler (ev çeşitliliği, performans, oylama)
- Evler: çatı renkleri aynı; duvar/kapı rengi, baca yönü, panjur, çiçeklik, tabela, yel değirmeni, kabak gibi küçük farklar.
- Ölen oyuncunun evi: kapı açık kalır, ışıklar yanmaz, kapıda mezar taşı durur.
- Bombacı patlatınca bombalanan evler şafaktan sonra yıkık (kömürleşmiş, közlü) modelle görünür.
- Ayarlar > Çizim hızı: Pil dostu 30 / Akıcı 60.
- Oylama sonucu kartı (kim kime oy verdi) 10 sn gösterilir; notlarda "Gün N:" satırı otomatik.
- Bombalı evler sabahın ilk anlarında tek tek patlar (ses + ateş/duman/tahta efekti), ardından "Çöken iskelet" yıkığına dönüşür.
- Zemin: taş döşeli yol (kaldırım taşı deseni shader'da); kuyu, tezgâh ve çiçekler yoldan uzak durur (placeDecor); kuyu ve tezgâh biraz geri çekildi.
- Pencere sahnesinde tuzak benim yanımda dikenli tuzak olarak durur; gölge ona basıp sıçrar ve geri çekilir.
- Bomba bırakma: bomba elden kapının önüne yere bırakılır, fitili yanar.
- Notlar: yeni gün başlayınca "Gün N: " satırı kâğıt açılmadan otomatik eklenir; asılınca tüm satırlar köye açılır.

- Not defterinde her gün için sabit "Gün N:" başlığı vardır; yalnız sağına yazılır, Enter sonraki güne geçer.
- Final jeneriği kendiliğinden akar, sonda durur; dokununca elle yukarı kaydırılabilir.
- Doktor iyileştirmesi: evin çevresinde büyük yeşil artılar + yeşil halka.
- Doktor kurtarma sahnesi: yarasalar, ısırık, yere düşüş, Doktor gölgesi, yeşil artılar/ışık, ayağa kalkış.
- Seri Katil + Doktor: bıçak saldırısı, düşüş, Doktor gölgesi, yeşil artılar, ayağa kalkış (bladeDoctor).
- Vampir + Seri Katil aynı eve: iki saldırı sırayla oynar; Doktor varsa tek iyileştirme. Muhafız'ın vurduğu saldırgan Doktor'la kurtulursa guardDoctor sahnesi.
- Lobi: uyarı satırı için sabit yer ayrılır; Özelleştir ızgarası en uzun sekmeye göre sabit yükseklik (menü boyutu değişmez).
- Köy: yürüyüş meclis binasını sol/sağdan dolanır (aroundHall); yan ve alt evler çembere daha çok döner; evler toprak zemin, taş dizisi ve çimen öbekleriyle yere oturur.
- Oyunda köy hafifçe sola kayar (inset = sütun genişliğinin %30’u), hem sol üst hem sağ kartlar evleri az örter, oy sayıları örtülmez.
- Özelleştir: her parça 20 seçenek (şapka/maskede 0 = yok), 4 sütun x 5 satır; satırlar renk ailesidir: 1 kırmızı, 2 turuncu/sarı/kahve, 3 yeşil, 4 mavi, 5 mor/pembe/krem. Ekran sırası LOOK_ORDER, kayıtlı numaralar sabit.
- Kurban meydanda yığılır (fallen, protokol 14), gece yavaşça yok olur; darağacı ilmiği boyna yatay halka, ip enseden kirişe.

## Denge, bağlantı, hayalet, istatistik (v16)
- `src/game/bot.ts`: botlar kolay (rastgele) / normal (kendi ipuçları) / zor (ipucu + söylenti + oylamada sürüye uyma). Kimsenin rolünü bilmezler. Lobide kurucu seçer.
- `scripts/balance.ts`: `tsx scripts/balance.ts [oyun] [seviye] [sezgi]` yüzlerce bot oyunu oynatıp kazanma/rol/olay tablosu yazar (docs/denge-*.md). "Sezgi" gerçek oyuncuların sohbette sezdiği şüpheyi taklit eden yalnızca ölçüm parametresidir.
- Sürpriz modda rastgele yuvalardan vampir çıkma olasılığı 0.2 → 0.1 (ölçümde vampirler fazla kazanıyordu).
- Maç şablonları (Lobby.pace): Kısa gece 20/oylama 20/tartışma 60, Normal 30/30/90, Strateji 40/45/180 sn. Tartışma süresi ayrıca değiştirilebilir.
- Yeniden bağlanma: oyundayken kopan istemci 2 sn arayla aynı koltuk jetonuyla yeniden dener (3 dk); uygulama kapanırsa 15 dk içinde menüde "Oyuna dön" çıkar (session.json). Kurucu kapanırsa oyun biter.
- Hayalet görevleri: ölüler fener söndürür (25 sn, herkes görür) ve çan çalar (herkeste ses); 6 sn bekleme. Oyunun sonucunu etkilemez.
- İstatistik/başarım: telefonda stats.json; 16 başarım; oyun bitince bildirim. Engine hikâyesinde `saver` alanı doktor/muhafız/yelek/tuzakçıyı tutar.
- Erişilebilirlik: renk körü sembolleri (isim yanında), büyük yazı (×1.25), titreşim (olay seslerinin yerine).
- Protokol 16.
- Köy kenarında detaylı yapılar: yel değirmeni (dönen kanatlı), gölet (ördek, nilüfer, iskele), çan kulesi (src/three/props.ts). Gündüz kuş + yaprak, gece yarasa + ay ışığı hâlesi.

## Yavaş Android telefonlarda isim yazma (Note 12 Pro)
- Neden: isim yazarken her tuşta Menu yeniden çiziliyor, `useStage` yeni nesne verip 3B köy planını (menuFrame) yeniden hesaplatıyordu; yavaş telefonda JS iş parçacığı tıkanınca kontrollü TextInput tuşları kaybediyordu.
- Çözüm: SceneStage aynı sahneyi yeniden isteyince uyanmaz (`same`); Field metni yerelde tutar; settings.update yan etkisi durum güncelleyicisinden çıkarıldı; KeyboardAvoidingView('height') yerine `KeyboardLift` (Android'de yalnızca klavyenin altında kalan kadar boşluk, sistem pencereyi küçültmüşse hiçbir şey).

## Klavye anında kapanıyor (eski Android, menü/geri tuşlu)
- Şüphe: klavye açılınca sistem çubukları belirir, uygulama `<NavigationBar hidden />` ile hemen yeniden gizler, pencere değişir ve klavye kapanır. Çözüm: yazı alanına odaklanınca (`typing.ts`) çubuk gizleme bırakılır, bırakınca 0,6 sn sonra geri gizlenir.
