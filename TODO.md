# RTTTYM — vəziyyət və növbəti addımlar

## v0.22
- [x] Ekipaj planşeti `/ekipaj`: giriş (maşın kodu + şifrə), gələn çağırış, addımlar (Çatdıq · yerində bağla · icazə istə · aparırıq · təhvil verdim), bağlamada təsdiq, xəritə, vaxt xətti, səs siqnalı, son 24 saat, telefon görünüşü
- [x] Backend qaydaları: ekipaj yalnız öz maşınının çağırışını görür və yalnız icazəli keçidləri göndərir (`403` / `409`)
- [x] Dispetçerdən triaj bloku çıxarıldı (yalnız Qırmızı / Sadə nişanı)
- [x] Giriş ekranı: başlıq + 103 kompüterdə yuxarı, telefonda əvvəlki kimi
- [x] Dərmanlar (telefon): həftəlik cədvəl kartlara bölündü, "sil" sürüşdürmədən görünür
- [ ] Admin: ekipaj hesabları və planşet şifrələri (yarat / sıfırla)
- [ ] Planşetdən GPS yeri (`POST /crew/location`), vətəndaşla / dispetçerlə mesaj
- [ ] Planşetdə imtina vərəqəsi (indi dispetçerdə)

## v0.21
- [x] Dərəcə yalnız **Qırmızı / Sadə**: 1–5 prioritet hər yerdən çıxdı (müdirin çağırış növləri, dispetçer növbəsi, vərəqə, xəritə, statistika, backend sahələri)
- [x] Ekipajın ulduzla qiymətləndirilməsi və rəy qeydi silindi (vətəndaş, dispetçer, statistika, `POST /calls/:id/rating`)
- [x] SOS: dövlət təcili yardımında "Çatdırılacaq xəstəxana" seçimi çıxdı (dispetçer icazədə seçir); özəldə klinika qalır
- [x] "Başqası üçün" → başqa ünvan: istəyə bağlı "Ünvana əlavə" (mənzil, mərtəbə, giriş / bildiyi ünvan) dispetçerə düşür
- [x] Profil: yaş əvəzinə doğum tarixi (yaşı server hesablayır); "Profili hazırlayaq"da da soruşulur
- [x] İstifadə şərtləri və məxfilik siyasəti (az/en/ru, nümunə — hüquqşünas yoxlamalıdır); checkbox yazı ilə eyni xətdə
- [x] Dərman silmə: üstünə gələndə "Dərmanı sil", basanda təsdiq pəncərəsi
- [x] Tema: default cihazın rejimi (vətəndaş və işçi paneli); ayarlarda Cihaz · Açıq · Qaranlıq
- [x] İkonlar: Ayarlar — dişli çarx, Redaktə et — qələm
- [x] OTP: 6 rəqəmdən artıq yazmaq olmur (7-ci rəqəm kodu silmirdi)
- [x] "Digər seçimlər" pəncərəsi: arxa səhifə sürüşmür (bütün pəncərələr)
- [x] Giriş ekranı: 103 / 113 / İlk yardım — v0.22-də kompüterə köçürüldü, telefonda əvvəlki görünüş
- [x] İlk yardım oflayn: service worker tətbiq fayllarını saxlayır (API keşlənmir)
- [x] Ekipaj (həkim) planşeti — `/ekipaj` (v0.22-də edildi)

## v0.20
- [x] Bir layihə, bir deploy: `/` vətəndaş, `/dispetcer` dispetçer və müdir, `/admin` admin (işçi paneli lazy yüklənir)
- [x] Giriş səhifəsində Vətəndaş · Dispetçer tabları; dispetçer girişində əvvəl masa: Tətbiq · Zəng · Müdir (son seçim yadda qalır)
- [x] Masa hesabla yoxlanılır (`desk` → `POST /auth/login`, uyğun gəlməsə 403); admin yalnız `/admin` ünvanı ilə
- [x] Daxil olmuş istifadəçi başqa ünvanı açsa, öz panelinə yönləndirilir
- [x] Deploy: SPA fallback (`public/_redirects`, `vercel.json`, nginx nümunəsi README-də)

## v0.19
- [x] "Xəritədə seç": dolu ekipajlar da görünür, filtr Hamısı · Boş · Dolu (dolu ekipajın sətrində çağırışın protokolu)
- [x] Dispetçer və müdir girişi: yalnız xidməti ID + şifrə (6 rəqəmli kod çıxdı); admində kod qalır, vətəndaşda SMS kodu qeydiyyat və şifrə bərpasında
- [x] Zəng gələndə nömrənin tarixçəsi: son 30 günün bütün çağırışları (əvvəl 6 ilə məhdud idi)
- [x] Müdir: "Çağırış növləri" — yeni növ əlavə et, Qırmızı / Sadə, prioritet 1–5, aktiv / deaktiv; dəyişiklik dərhal bütün masalara (`reasons` kanalı), jurnala yazılır
- [x] Triaj kataloqdan hesablanır (server və vərəqədəki təklif); `GET/POST/PATCH /reasons`, `docs/CONTRACT.md` + `openapi.yaml` yeniləndi
- [x] Vətəndaş tətbiqi: SOS növləri serverdən gəlir; müdir hər növ üçün "Vətəndaş tətbiqində" seçir (yeni növdə default açıq); server cavab verməsə sabit siyahı

## v0.18
- [x] "Xəritədə seç": ekipaj seçiləndə "Davam et" → hadisə səhifəsi → "Təsdiqlə və göndər" (hər iki masa)
- [x] Dispetçerdə "Yerə çatdı" çıxdı: ekipaj göndərilən andan "İcrada", həkim işi bitirəndə çağırışı özü bağlayır
- [x] "İcazə" tabı (həkimin hospitalizasiya icazəsi) — narıncı, növbənin üstündə; "İcazə vermə: yerində yardım"
- [x] Ehtiyat əməliyyatlar: "Həkim icazə istədi (ratsiya ilə)", "Əl ilə bağla" (səbəb məcburi, jurnal)
- [x] Zəng masasında da tablar: Aktiv · Gözləmədə · İcrada · İcazə · Bağlanıb
- [x] Hesabları yalnız admin yaradır: dispetçer müraciəti, admin təsdiqi və ayarı çıxarıldı; ilk girişdə şifrə dəyişmə qalır
- [x] Backend müqaviləsi: `docs/CONTRACT.md` (class-lar, Java tipləri, enum-lar, DTO-lar) + `docs/openapi.yaml`
- [ ] Həkim planşeti (ekipaj tətbiqi): arrived / hosp-request / transporting / closed addımları — ayrıca layihə və endpoint-lər
- [ ] Fayl yükləmə endpoint-i (`multipart`), reyestr tarixlərinin formatı (dd.MM.yyyy → ISO?) — backend ilə razılaşdırmaq

## v0.17
- [x] Ünvan axtarışı (xəritə proqramlarındakı kimi): küçə + ev, metro, meydan, rayon; koordinat sahəsi çıxarıldı. Demo: Bakının kiçik siyahısı (`core/data/places.js`)
- [x] Hər iki dispetçer ünvanı dəyişə bilir (axtarış + bina, mərtəbə, mənzil, oriyentir)
- [x] "Xəritədə seç" orta sahədə açılır, sol panel görünür; "Yalnız boş" filtri; düymə pəncərənin üstündə qalmır
- [x] "Ekipaj gözləyir" siyahısı: ekipaj boşalanda səs + bildiriş, yola salınanda / bağlananda özü çıxır
- [x] Xəritə: halqa çıxarıldı → boş ekipaj parlaq + yaşıl nöqtə, dolu ekipaj solğun + status rəngində nöqtə
- [x] Təyinatdan xəstəxana çıxarıldı: vətəndaşın seçimi "Vətəndaşın istəyi", hospitalizasiya addımında əvvəlcədən seçilir
- [x] İmtina vərəqəsi: həm zəng, həm tətbiq çağırışında özü dolur, düzəlişlər çağırışa yazılır; bildiriş yazısı çıxarıldı
- [x] Zəng yazıları: "Mənbə" filtri (103 zəngi / Tətbiq geri zəng)
- [x] Masanı (zəng / tətbiq) müdir seçir; açıq işi varsa iş bitəndən sonra keçir; admin yalnız görür
- [x] Müdir: çağırış pəncərəsi v15 ölçüsündə, komandada axtarış; xəstəxanalarda boş yer sayı (admin yeniləyir)
- [x] Vətəndaş SOS: "Başqası üçün" (ad, yaş, cins, münasibət, başqa ünvan) — ailəyə bildiriş və tibbi məlumat getmir
- [x] İlk yardım: axtarış sahəsinin dizaynı düzəldi
- [ ] Real ünvan axtarışı (Google Places / OSM Nominatim) — backend
- [ ] Xəstəxanaların boş yer sayı xəstəxana sistemindən avtomatik gəlsin — backend

## v0.16
- [x] Zəng vərəqəsi: bina, təvəllüd; nömrənin açıq çağırışına bağlama, 30 günlük tarixçə (protokol hadisəyə verilir)
- [x] Gələn zəng: Rədd et → başqa hazır dispetçer; çağırışsız zəngin nəticəsi; geri zəng açıq çağırışa bağlanır
- [x] İmtina vərəqəsi: Xəstə imtina etdi / Həkimə imtina, ləğv edən şəxs və nömrə; düymənin hover rəngi düzəldi
- [x] Daxili qeydlər (dispetçer ↔ müdir); vətəndaşla yazışma yalnız tətbiq çağırışında, yazı sahəsi genişləndi
- [x] "Xəritədə seç": məsafə və ETA ilə ekipaj seçimi, ekipaj kartı, hadisə yerini dəqiqləşdirmə
- [x] Xəritə: nəqliyyat növünə görə rənglər və rəngli filtrlər, boş/dolu halqa, ekipaj kartı; Briqadalarda filtr + axtarış, Zəng yazılarında axtarış
- [x] Ailə: yaxınımın çağırışında canlı xəritə (yeri, ekipaj, xəstəxana)
- [x] Köməkçi (Tibbi Məsləhətçi + həkim chatı) çıxarıldı → İlk yardım (13 kart, illüstrasiyalar, ritm sayğacı, girişsiz açılış)
- [ ] İlk yardım mətnlərini həkim yoxlasın
- [ ] Real backend: `units` kanalı (ekipajın boş/dolu vəziyyəti), ekipaj GPS-i

## v0.15 — dispetçer paneli yenidən quruldu
- [x] Vahid status sistemi və rənglər (dispetçer, vətəndaş, ailə): gözləmədə, icrada, hospitalizasiya icazəsi (narıncı), xəstəxana seçildi, xəstəxanaya aparılır (mavi), imtina (qara)
- [x] Vətəndaş tətbiqi: izləmə ekranında bütün mərhələlər; ailə üzvü yaxınının çağırışını öz tətbiqində görür (Ana səhifə + Ailə)
- [x] Rollar: zəng dispetçeri, tətbiq dispetçeri, müdir; hər birinə uyğun tab açıq, qalanları kilidli
- [x] Zəng masası: gələn zəng, çağırış vərəqəsi (ünvan / səbəb / xəstə), zəng paneli (gözlət, səssiz, bitir, geri zəng), zəng statistikası
- [x] Tətbiq masası: gözləyən SOS-u "Qəbul et", çağırış dispetçerin adına keçir
- [x] Ekipaj yerə çatandan sonra: hospitalizasiya icazəsi → xəstəxana seçimi → daşınma → təhvil; yerində yardım; imtina
- [x] Müdir paneli (sol menyu): ümumi ekran, xəritə, komanda, zəng yazıları, briqadalar, xəstəxanalar, hesabatlar; çağırışı ötürmə
- [x] Admin: masa və müdir təyini, Komandalar görünüşü; stansiyalar çıxarıldı
- [ ] Real telefoniya (SIP / WebRTC) — backend
- [ ] Ekipaj planşeti (yerə çatdı, hospitalizasiya sorğusu, təhvil) — gələcək mərhələ
- [ ] Zəng yazısını dinləmək (`/phone/calls/:id/recording`) — backend

## v0.14
- [x] Ailə: başqasının dəvət kodu ilə müraciət göndərmək ("Kodla qoşul")
- [x] Apteklərdən zəng düyməsi çıxarıldı
- [x] Müraciət forması: hər növün öz nümunə mətni, cavab yalnız e-poçtla
- [x] Tibbi Məsləhətçinin ilk mesajı rəsmi üslubda

## v0.13
- [x] Profildə şəxsiyyət vəsiqəsi: FİN və seriya (AZE…)
- [x] Dərman: hər qəbulda say (½ addımla)
- [x] Xəritədə apteklər (iş saatı, açıq / bağlı)
- [x] Tibbi Məsləhətçi yalnız sağlamlıq və dərman sualları
- [x] Ayarlarda kartlar arasındakı boşluq düzəldildi
- [x] Yardım: rəsmi üslubda suallar və müraciət forması

## v0.12
- [x] Bildiriş paneli: oxunmamış bildiriş sıxılırdı (chatdakı `unread` stili ilə toqquşma) — düzəldildi
- [x] Dərmanlar: gündə bir neçə qəbul, yeməklə əlaqə, müalicə müddəti, bitməyə 1 gün qalmış xəbərdarlıq, "Bitmiş" bölməsi

## v0.11.1
- [x] Düzəliş: dil dəyişəndə vətəndaş tətbiqi dərhal tərcümə olunmurdu (bölmə dəyişmək və ya yeniləmək lazım idi)

## v0.11-də əlavə olundu
- [x] SİMA ilə giriş və qeydiyyat FİN-siz (QR / tətbiqə keçid); SİMA yoxdursa vəsiqəyə və ya telefon girişinə yönləndirmə
- [x] Çağırış qəbul ediləndən sonra ekipaja səs mesajı
- [x] "Həkim qeydləri" → "Tibbi tarixçə"; nav: Chat (az: Köməkçi); bot: Tibbi Məsləhətçi
- [x] Sürüşmə effekti gücləndirildi

## v0.10-da əlavə olundu
- [x] Ad: RTTTYM; "Həkim chatı" → "Köməkçi" (robot ikonu)
- [x] Qeydiyyat: SİMA və ya şəxsiyyət vəsiqəsi (FİN + seriya) + telefon; ad, doğum tarixi, sənəd şəkli reyestrdən
- [x] Profil şəkli (yükləmə, kiçiltmə); dispetçer sənəd şəklini görür
- [x] Bölmələr arası sürüşmə animasiyası
- [x] Tərcümə boşluqları düzəldildi (avtomatik yoxlama ilə)

## v0.9-da əlavə olundu
- [x] Layihə iki tətbiqə ayrıldı: vətəndaş (`rtttym`) və işçi paneli (`rtttym-staff`), `core/` ortaq (v0.20-də yenidən bir deploy-a birləşdi)
- [x] SOS: yumşaq animasiya, "Digər seçimlər", qeyd + WhatsApp üslubunda səs (Digər və SOS pəncərəsi)
- [x] Çağırış izləmə ekranı: SOS-dan sonra avtomatik açılır, marşrut, böyük ETA, ekipaja zəng, mesaj
- [x] Ana səhifə: kiçik xəritə + son məlum məkan, ailə status kartları, aktiv çağırış paneli; alt menyuda hərəkət edən kapsul
- [x] Tibbi kart vizual plitələri; "Rəy bildir" (təklif / xəta / irad); köməkçi chatı (mətn, şəkil, fayl, səs, zəng düyməsi)
- [x] Xəstəxanalarda boş yer və şöbə çıxarıldı — yalnız təcili qəbul statusu
- [x] Triaj: qaydalar konfiq faylında, dispetçer təsdiqi / səbəblə dəyişmə, qırmızı bayraq xəbərdarlığı
- [x] Dispetçer xəritəsi: nəqliyyat və status filtrləri, sahib rəngi, çağırışda halqası, "ən yaxın boşu təyin et"
- [x] İşçi girişi: xidməti ID + şifrə + telefon kodu (OTP)

## Müzakirə / razılaşdırılacaq
- [ ] 103-də hansı triaj protokolu işlənir (MPDS, CBD, daxili) → `triageRules.js` ona görə doldurulacaq və tibbi ekspert təsdiqləyəcək
- [ ] Ekipajın canlı yeri (WebSocket `ambulance.location`) və ETA-nın serverdə yenilənməsi
- [ ] OTP: SMS provayderi, kodun müddəti, cəhd limiti
- [ ] SİMA operatoru ilə inteqrasiya müqaviləsi (hansı məlumatlar, şəkil daxil) və vəsiqə reyestri ilə inteqrasiya və şəxsi məlumatların işlənməsinə hüquqi əsas
- [ ] Web Push (VAPID), fayl və səs yükləmə (multipart)

## Sonraya
- [ ] Avtomatik testlər (Vitest + Playwright), ESLint, TypeScript / JSDoc
- [ ] RTTTYM köməkçi (chatbot) məntiqi
- [ ] React Native — yalnız vətəndaş tətbiqi (bax: `docs/RN-MIGRATION.md`)
