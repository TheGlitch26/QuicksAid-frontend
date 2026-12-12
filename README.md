# RTTTYM — Təcili Tibbi Yardım (frontend, v0.22)

Bir layihə, bir deploy. Ünvana görə dörd giriş:

| Ünvan | Kim üçün | Giriş |
| --- | --- | --- |
| `/` | Vətəndaş | telefon + şifrə, SİMA, qeydiyyat. Səhifədə **Vətəndaş · Dispetçer** tabları var |
| `/dispetcer` | Dispetçer və müdir | əvvəl masa: **Tətbiq · Zəng · Müdir**, sonra xidməti ID + şifrə |
| `/admin` | Admin | xidməti ID + şifrə + iş telefonuna kod. Ana səhifədə görünmür, ünvan birbaşa yazılır |
| `/ekipaj` | Ekipaj (həkim planşeti) | maşının kodu + planşet şifrəsi. Ana səhifədə görünmür |

React + Vite. Backend hələ qoşulmayıb: yaddaşda işləyən demo server (`mockApi`) ilə işləyir; `.env`-də bir sətirlə real backend-ə keçir.
İşçi paneli (dispetçer, müdir, admin) ayrıca fayl kimi yüklənir — vətəndaş saytı açanda o kod yüklənmir.

## İşə salmaq

```bash
npm install
npm run dev        # http://localhost:3000  ·  /dispetcer  ·  /admin  ·  /ekipaj
npm run build      # production build → dist/
npm run preview    # build-i yoxlamaq
```

## Deploy (bir sayt)

`npm run build` → `dist/` qovluğunu istənilən statik hostinqə yükləyin. Yeganə şərt: `/dispetcer`, `/admin`, `/ekipaj` və vətəndaşın daxili səhifələri (`/map`, `/profile`…) üçün server `index.html` qaytarmalıdır (SPA fallback):

- **Nginx:** `location / { try_files $uri /index.html; }`
- **Netlify:** `public/_redirects` artıq var (`/* /index.html 200`).
- **Vercel:** `vercel.json` artıq var (bütün yollar → `/index.html`).
- **Apache:** `.htaccess`-də `FallbackResource /index.html`.

Backend başqa domendədirsə, `.env`-də `VITE_API_URL` və `VITE_WS_URL`-i yazın və backend-də bu sayt üçün CORS açın.

## Demo giriş

**Vətəndaş (`/`):** sahələr əvvəlcədən doldurulub — "Daxil ol" kifayətdir.

**Dispetçer (`/dispetcer`):** masanı seçin — demo hesab avtomatik yazılır. Masa hesabla yoxlanılır: zəng dispetçeri "Tətbiq" seçsə, giriş rədd edilir ("Bu hesab zəng masasına təyin olunub. «Zəng» seçin."). Masanı müdir təyin edir. Bu kompüterdə son seçilən masa növbəti dəfə hazır gəlir.

| Masa | Giriş | Nə açılır |
| --- | --- | --- |
| Tətbiq | `DSP-0103` / `demo1234` | tətbiqdən gələn SOS çağırışları |
| Zəng | `DSP-0117` / `demo1234` | 103 zəngləri + çağırış vərəqəsi |
| Müdir | `MDR-0001` / `demo1234` | sol menyu: ümumi ekran, xəritə, komanda, zəng yazıları, briqadalar, xəstəxanalar, çağırış növləri, hesabatlar |
| — | `DSP-0124` / `Tmp-4821` | dəvət olunmuş dispetçer → ilk girişdə şifrə dəyişmə |
| — | `DSP-0098` / `demo1234` | bloklanmış → xəta mesajı |

**Admin (`/admin`):** `ADM-0001` / `admin1234`, telefon kodu istənilən 6 rəqəm.

**Ekipaj (`/ekipaj`):** `TTY-07` / `demo1234` (sahələr hazırdır). Bir neçə saniyəyə demo çağırış gəlir; "icazə istə" basanda demo dispetçer xəstəxana seçir, çağırışı bağlayandan sonra növbəti gəlir. Demo-da hər tab öz yaddaşı ilə işləyir — planşet ilə dispetçer paneli real backend qoşulanda birləşəcək.

Artıq daxil olmuş istifadəçi başqa ünvanı açsa, öz panelinə yönləndirilir (məs. dispetçer `/`-i açsa → `/dispetcer`). Rolları backend yoxlayır.
Demo data yaddaşdadır: **səhifə yenilənəndə sıfırlanır** (sessiya, dil, tema və ayarlar qalır). Bütün adlar, nömrələr və ünvanlar uydurmadır.

## v0.22 yenilikləri

- **Ekipaj (həkim) planşeti — `/ekipaj`:** maşının kodu + şifrə ilə giriş; gələn çağırış (xəstə, ünvan, telefon, tibbi məlumat, xəritə, vaxt xətti); böyük düymələrlə addımlar: Çatdıq → yerində bağla və ya xəstəxanaya icazə istə → (dispetçer xəstəxana seçir) → aparırıq → təhvil verdim. Bağlamaq təsdiq istəyir, yeni çağırışda səs siqnalı, telefonda da işləyir.
- Dispetçer panelindən **triaj bloku çıxdı** — yalnız Qırmızı / Sadə nişanı qalır.
- Giriş ekranı: başlıq və 103 / 113 bloku **kompüterdə** yuxarıda; telefonda əvvəlki görünüş qaytarıldı.
- Dərmanlar: telefonda həftəlik cədvəl hər dərman üçün ayrıca kart — sola sürüşdürmədən 7 gün və "sil" düyməsi görünür.

## v0.21 yenilikləri

- **Dərəcə yalnız Qırmızı / Sadə** — 1–5 prioritet hər yerdən çıxdı. Müdir növə Qırmızı və ya Sadə seçir; dispetçer təklifi təsdiqləyir və ya səbəb yazıb dəyişir.
- Ekipajın ulduzla qiymətləndirilməsi və rəyi silindi.
- SOS: dövlət təcili yardımında xəstəxana seçimi yoxdur (dispetçer həkimin icazə istəyində seçir); özəldə klinika seçilir.
- "Başqası üçün" → başqa ünvan: istəyə bağlı "Ünvana əlavə" (mənzil, mərtəbə, giriş və ya bildiyi ünvan) — dispetçer görür.
- Profil və "Profili hazırlayaq": yaş əvəzinə **doğum tarixi**.
- **İstifadə şərtləri və məxfilik siyasəti** (qeydiyyatda və Profil → Kömək). Nümunə mətndir — hüquqşünas yoxlamalıdır.
- Dərman silmə təsdiq istəyir; tema default cihazın rejimidir; OTP 6 rəqəmdən artıq qəbul etmir; pəncərə açıq olanda arxa səhifə sürüşmür.
- **İlk yardım internetsiz açılır** (service worker tətbiq fayllarını saxlayır; API məlumatı keşlənmir). Yalnız `npm run build` + `npm run preview` / real deploy-da işləyir, `npm run dev`-də yox.

## v0.20 yenilikləri

- Vətəndaş tətbiqi və işçi paneli **bir layihədə, bir deploy-da**: `/`, `/dispetcer`, `/admin`.
- Ana səhifədə **Vətəndaş · Dispetçer** tabları; dispetçer girişində əvvəl masa (**Tətbiq · Zəng · Müdir**).
- Admin girişi yalnız `/admin` ünvanı ilə.
- Backend: `POST /auth/login` dispetçer üçün `desk` sahəsi (`app` | `phone` | `manager`) — hesabın masası ilə uyğun gəlməsə `403`.

## Vətəndaş tətbiqi (`/`)
### Giriş və qeydiyyat

**SİMA ilə giriş:** "SİMA ilə daxil ol" → kompüterdə QR kod (telefondakı SİMA ilə skan), telefonda "SİMA tətbiqini aç" → üzlə təsdiq → daxil olur. SİMA-sı olmayan telefon + şifrə ilə girir.

**Qeydiyyat** (şəxsiyyət + telefon məcburidir):
- **SİMA ilə:** heç nə yazmadan SİMA-da təsdiq → ad, doğum tarixi, şəkil və telefon avtomatik gəlir → şifrə → hesab (telefon dəyişdirilməyibsə SMS kodu lazım deyil). SİMA yoxdursa → vəsiqə ilə qeydiyyata yönləndirilir.
- **Şəxsiyyət vəsiqəsi ilə:** FİN + seriya → reyestr məlumatı → telefon + şifrə → SMS kodu.

Demo: SİMA təsdiqi ~3,5 saniyəyə özü gəlir; vəsiqə üçün istənilən düzgün formatlı FİN (`5ZK8H2P`) və seriya (`AZE12345678`), istənilən 6 rəqəmli kod. Şəkil reyestr əvəzinə demo siluetdir.

### Ekranlar

| Ekran | Nə var |
| --- | --- |
| Ana səhifə | SOS (yumşaq "nəfəs alan" halqalar), ən çox istifadə olunan şikayətlər (mobil 5, veb 10, biri həmişə "Digər"), "Digər seçimlər" — axtarışlı tam siyahı. Siyahını müdir idarə edir (`GET /reasons`; server cavab verməsə sabit 18 növ). Qeyd + səs yalnız "Digər"də. Kiçik xəritə və son məlum məkan, ailə üzvlərinin status kartları |
| SOS pəncərəsi | Dövlət / özəl, xidmət növü, xəstəxana (təcili qəbul statusu ilə), qeyd + WhatsApp üslubunda səs |
| Çağırış izləmə (`/track`) | SOS göndərilən kimi açılır: tam ekran xəritə, ekipajdan sizə marşrut, böyük ETA, ekipaj kartı — **Ekipaja zəng** (yolu tapa bilmirsə) və **Mesaj** (ekipaj və dispetçerə mətn və ya səs), ailənin cavabları, ləğv. Ana səhifəyə qayıdanda "Çağırış aktivdir · N dəq" paneli |
| İlk yardım | 13 təcili vəziyyət kartı (illüstrasiya, "Dərhal 103, əgər", addımlar, "Etməyin"), axtarış, ritm sayğacı (ürək masajı tempi), girişsiz açılış |
| Xəritə | Xəstəxanalar (məsafə, təcili qəbul statusu) və apteklər (iş saatı, indi açıq / bağlı) |
| Dərmanlar | Gündə 1–6 qəbul (hər saatı istifadəçi özü qoyur, hər qəbulda neçə ədəd — ½ addımla), yeməkdən əvvəl / sonra, müalicə müddəti (davamlı, 7 / 14 gün, 1 / 3 ay və ya tarix seçimi). Hər doza ayrıca "Qəbul etdim"; həftəlik cədvəldə qismən qəbul (məs. 2/3); bitməyə bir gün qalmış xəbərdarlıq və "uzat"; "Bitmiş" bölməsi və "Yenidən başlat" |
| Profil | Şəxsiyyət vəsiqəsi (FİN və seriya, göz ikonu ilə açılır), şəkil (öz şəkliniz və ya sənəd şəkli; ad, yaş, sənəd şəkli reyestrdən — dəyişmir), təcili tibbi kart (qan qrupu, allergiya, daimi dərmanlar, xroniki xəstəliklər — vizual plitələr), tibbi tarixçə (yalnız oxunur, xəstəxana daxil edir), ailə, tarixçə, ayarlar, Yardım (rəsmi üslubda mövzulara bölünmüş suallar və müraciət forması: növ (hər növün öz nümunə mətni), mövzu, mətn, cavab üçün e-poçt, razılıq → qeydiyyat nömrəsi) |

Alt menyu (mobil): seçilən bölmə ikon + yazı ilə dolu kapsul olur, başqasına keçəndə kapsul ora keçir. Bölmələr arası keçiddə yeni ekran menyudakı istiqamətdən yumşaq sürüşüb gəlir (sistemdə "hərəkəti azalt" açıqdırsa, animasiya olmur).

**Ailə:** dəvət kodu ilə üzv əlavə olunur; başqasının kodunu "Kodla qoşul" ilə yazıb ona müraciət göndərmək olur (təsdiqlənəndə "Mən kimin təcili əlaqəsiyəm" siyahısında görünür; demo kodlar: TTY-5512, TTY-7340); SOS göndəriləndə qəbul etmiş üzvlərə bildiriş gedir, onların cavabı ("Yoldayam" və s.) izləmə ekranında və ana səhifədə görünür. Demo: bildirişi mock server yaradır, cavab 6 saniyədən sonra avtomatik gəlir; real SMS / push backend işidir.

**Çağırışın mərhələləri (v0.15):** izləmə ekranında bütün addımlar dispetçer panelindəki rənglərlə görünür: Gözləmədə (qırmızı) → Qəbul edildi → Yoldadır → Yerə çatdı (sarı) → Hospitalizasiya icazəsi (narıncı) → Xəstəxana seçildi (firuzəyi) → Xəstəxanaya aparılır (mavi) → təhvil / Tamamlandı (yaşıl) / imtina (qara). Demo rejimdə dispetçer və ekipajın addımları özü gəlir (`?demoFlow=4000` — addım vaxtı, `0` — söndür).
**Başqası üçün çağırış (v0.17):** SOS pəncərəsinin sonunda "Kim üçün çağırırsınız?" — **Özüm üçün / Başqası üçün**. Başqası üçün: xəstənin adı (bilinmirsə boş), təxmini yaşı, cinsi, sizə münasibəti (qohum, qonşu, yoldan keçən) və harada olduğu — yanınızda və ya başqa ünvanda (ünvan axtarışı: küçə + ev, metro, rayon). Bu halda **ailənizə bildiriş getmir, tibbi məlumatınız paylaşılmır**, statusu öz tətbiqinizdə izləyirsiniz; izləmə ekranında xəritə hadisə yerini göstərir. Xəstəxana seçimi dispetçerə yalnız "istək" kimi gedir — xəstəxananı ekipaj aparmaq lazım olanda dispetçer seçir.
**İlk yardım (v0.16):** "Köməkçi" bölməsi (Tibbi Məsləhətçi və həkim yazışmaları) çıxarıldı, yerinə **İlk yardım** gəldi: 13 kart (ürək-ağciyər reanimasiyası, ürək tutması, boğulma, qanaxma, yanıq, sınıq, insult, huşunu itirmə, allergik şok, zəhərlənmə, qıcolma, günvurma, dişləmə) — hər birində "Dərhal 103, əgər", addımlar, "Etməyin" və öz illüstrasiyası. **Ritm sayğacı:** dəqiqədə 110 tık səsi, böyüyüb-kiçilən dairə, 30 basqı + 2 nəfəs (və ya yalnız basın), vibrasiya, hər 2 dəqiqədə növbələşmə xatırlatması. Giriş ekranından **girişsiz** açılır; ana səhifədə qısa yol; SOS-dan sonra izləmə ekranında simptoma uyğun kart. Mətn həkim tərəfindən yoxlanılmalıdır.
**Yaxının çağırışı:** "Kodla qoşul" ilə **TTY-5512** yazın — Leyla Həsənova təsdiqlədikdən bir neçə saniyə sonra SOS göndərir; onun çağırışı ana səhifədə və Profil → Ailə bölməsində bütün mərhələləri ilə görünür, hər addımda bildiriş gəlir. Ailə kartında xəritə var: xəstənin yeri, ekipajın canlı hərəkəti və aparıldığı xəstəxana.

## Dispetçer, müdir və admin paneli (`/dispetcer`, `/admin`)

Yalnız kompüter (veb) üçündür — mobil tətbiqə keçmir.

### Rollar və tablar

- Hər dispetçerin **masası** var (**müdir** təyin edir, Komanda bölməsində): `Zəng` və ya `Tətbiq`. Yuxarıdakı tablardan yalnız öz masasınınkı açıqdır, qalanları kilidlidir.
- Ayrıca təyinat dispetçeri yoxdur: çağırışı açan dispetçer ən yaxın ambulansı özü təyin edir və çağırış sonadək onun adına qalır. Stansiya yoxdur.
- Demo komanda: 1 müdir, 15 dispetçer (10 zəng, 5 tətbiq). Admin → İşçilər → **Komandalar**: dispetçeri başqa müdirə keçirmək (masa adminə yalnız görünür). Yeni dispetçer «Zənglər» masasından başlayır.
- Müdir: dispetçer xətdən çıxanda onun açıq çağırışını başqasına ötürə bilir.

### Vahid status sistemi (vətəndaş və ailəsi də eyni rəngləri görür)

**Dispetçer paneli (v0.18):** Gözləmədə (qırmızı) → **İcrada** (sarı: ekipaj göndərilən andan həkim bağlayana qədər) → **İcazə** (narıncı: həkim hospitalizasiya icazəsi istəyir) → Bağlanıb. Sol paneldəki tablar hər iki masada eynidir: Aktiv · Gözləmədə · İcrada · İcazə · Bağlanıb.

**Müdir, vətəndaş və ailə (ətraflı):** Gözləmədə (qırmızı) → Qəbul edildi / Yoldadır / Yerə çatdı (sarı) → Hospitalizasiya icazəsi istənib (narıncı) → Xəstəxana seçildi (firuzəyi) → Xəstəxanaya aparılır (mavi) → Xəstəxanaya təhvil verildi (mavi) / Tamamlandı (yaşıl) / Xəstə imtina etdi (qara) / Ləğv edilib (boz).
Mənbə: `src/core/data/callStatus.js`, rənglər `src/core/theme/tokens.js` (`st*`).

### Zəng dispetçeri (Zənglər)

- Zəng çalır → "Cavab ver" → **çağırış vərəqəsi**: 1 Ünvan (rayon, küçə, korpus, mərtəbə, mənzil, oriyentir, tam ünvan avtomatik) · 2 Səbəb (axtarışlı siyahı + dərəcə təklifi: Qırmızı / Sadə) · 3 Xəstə (FİN → Sorğula, ad, yaş, cins, çağıran nömrə).
- Nömrə tətbiqdə qeydiyyatlıdırsa, təsdiqlənmiş məlumat dərhal görünür ("Xəstəyə köçür"). Son 24 saatda eyni nömrədən çağırış varsa — "Təkrar zəng".
- Altdakı zəng paneli: gözlət, səssiz, bitir, nömrə yığ (geri zəng). Solda: zəng sayı, uğurlu, buraxılmış, ümumi danışıq.
- Demo: `?phoneSim=10000` — hər 10 saniyədən bir zəng (default 30 s, `0` — söndür). İlk zəng tətbiqdə qeydiyyatlı nömrədən gəlir.

### Tətbiq dispetçeri (Tətbiq)

Gözləyən SOS-lar və öz çağırışları. "Qəbul et" → çağırış sizin adınıza keçir, vətəndaşa bildiriş gedir. Qırmızı bayraqda birbaşa "Qəbul et və yola sal". "Geri zəng" — SOS göndərənə zəng.
Klaviatura: `↑/↓` növbə, `N` növbəti addım, `/` axtarış, `?` siyahı. Test: `?simulate=5000` — yeni SOS; `?mockFail=getCalls` — xəta ekranı.

### v0.19 yenilikləri

- **Xəritədə seç:** dolu ekipajlar da görünür. Filtr: **Hamısı · Boş · Dolu** (sayları ilə). Dolu ekipajın sətrində məşğul olduğu çağırışın protokolu yazılır; dolu ekipaja "Davam et" basılmır.
- **Giriş:** dispetçer və müdir yalnız xidməti ID + şifrə ilə daxil olur (6 rəqəmli kod çıxdı). Admin üçün kod qalır.
- **Zəng tarixçəsi:** zəng gələndə nömrənin son 30 gündəki bütün çağırışları göstərilir (əvvəl ən çox 6 idi).
- **Müdir → "Çağırış növləri":** yeni növ əlavə edir (məs. "Suda boğulma"), hər növə **Qırmızı** və ya **Sadə** seçir, lazımsızı söndürür. Qırmızı növ dispetçerdə qırmızı bayraqla gəlir (növbənin üstündə, təsdiqə qədər səs siqnalı). Dəyişiklik zəng vərəqəsinə dərhal düşür, jurnala yazılır. Hər növ üçün **"Vətəndaş tətbiqində"** seçilir — açıqdırsa vətəndaşın SOS ekranında da görünür. Sabit növlərin adı dəyişmir, "Digər" həmişə aktivdir və vətəndaş tətbiqindədir.
- **Backend:** `GET/POST/PATCH /reasons`, WebSocket `reasons` kanalı; `symptomId` artıq sərbəst sətirdir (müdirin növləri `rsn-…`). `docs/CONTRACT.md` və `openapi.yaml` yeniləndi.

### v0.18 yenilikləri

- **Xəritədə seç → Davam et:** xəritədə ekipaja basanda "Davam et" çıxır, hadisə səhifəsinə qayıdırsınız, seçilmiş ekipaj yaşıl qutuda görünür → **"Təsdiqlə və göndər"**. Fikrinizi dəyişsəniz "Dəyiş" xəritəni yenidən açır. Yuxarıda "Hadisəyə qayıt" qalır. Hər iki masada.
- **İcrada:** "Yerə çatdı" düyməsi və N-in "çatdı" addımı çıxdı. Ekipaj göndərilən andan çağırış "İcrada"dır; həkim işi bitirəndə çağırışı özü bağlayır və o "Bağlanıb" tabına keçir. Demoda həkimi `?crewSim=` simulyasiya edir.
- **İcazə tabı:** həkim hospitalizasiya icazəsi istəyəndə tabın sayı narıncı yanıb-sönür, çağırış növbənin ən üstünə çıxır. "İcazə ver" (xəstəxana seçilir) və ya "İcazə vermə: yerində yardım". Xəstəxanaya aparılma da "İcrada"dır.
- **Ehtiyat əməliyyatlar:** həkimin planşeti işləmirsə — "Həkim icazə istədi (ratsiya ilə)" və "Əl ilə bağla" (nəticə + səbəb məcburi, jurnala yazılır).
- **İmtina:** "Xəstə imtina etdi" (ekipaj çatmamış) və "Həkimə imtina" (yerində) vərəqələrini dispetçer doldurur — düymə vəziyyətə görə dəyişir.
- **Zəng masasında da tablar:** Aktiv · Gözləmədə · İcrada · İcazə · Bağlanıb (əvvəl yalnız açıq siyahı və son 8 bağlanmış idi).
- **Hesablar:** dispetçer müraciət edə bilmir — giriş ekranından "Müraciət göndərin", admindən "Hesab müraciətləri" və ayar çıxarıldı. Admin hesab yaradıb xidməti ID + müvəqqəti şifrə verir; işçi təsdiq gözləmədən daxil olur və ilk girişdə şifrəsini dəyişir. Redaktə, blok / aktiv və şifrə sıfırlama qalır.
- **Müdir paneli dəyişmədi** (ətraflı statusları görür).
- **Backend üçün:** `docs/CONTRACT.md` — hər class-ın sahələri (JSON tipi, Java tipi, məcburi / null), enum-lar, sorğu DTO-ları və endpoint-lər; `docs/openapi.yaml` — eyni məlumat OpenAPI 3.0 formatında (Spring Boot-da class-ları ondan yaratmaq olar).

### v0.17 yenilikləri

- **Ünvan axtarışı:** "Xəritədə seç"də koordinat yox, xəritə proqramlarındakı kimi axtarış — küçə + ev nömrəsi ("nizami 45"), metro, meydan, rayon. Xəstənin ünvanı yazıldığı kimi gəlir. Demo: Bakının kiçik siyahısı (`src/core/data/places.js`); real axtarış backend-də (`GET /geo/search`).
- **Ünvanı dəyiş:** hər iki dispetçer (məs. vətəndaş başqası üçün çağırıb və ya yeri səhv göstərib): axtarış + bina, korpus, mərtəbə, mənzil, oriyentir.
- **Xəritədə seç** pəncərə yox, orta sahədə açılır — soldakı zənglər, çağırışlar və gözləmə siyahısı görünür. "Yalnız boş" filtri əvvəlcədən açıqdır.
- **Ekipaj gözləyir:** uyğun boş ekipaj yoxdursa "Boşalanda göndər" → çağırış sol paneldə ayrıca siyahıya düşür. Ekipaj boşalanda səs, bildiriş və yaşıl sətir; göndərmə qərarı dispetçerdədir. Yola salınanda və ya bağlananda siyahıdan özü çıxır.
- **Xəritə:** halqa çıxarıldı — boş ekipaj parlaq + yaşıl nöqtə, dolu ekipaj solğun + status rəngində nöqtə.
- **Xəstəxana təyinatdan çıxarıldı:** vətəndaşın seçimi "Vətəndaşın istəyi" kimi görünür və hospitalizasiya addımında əvvəlcədən seçilir.
- **İmtina vərəqəsi:** həm zəng, həm tətbiq çağırışında özü dolur (ləğv edən şəxs və nömrə də), istənilən sahə düzəldilə bilər — düzəlişlər çağırışa yazılır.
- **Müdir:** masanı (Zənglər / Tətbiq) özü seçir — dispetçerin tabı dərhal dəyişir, açıq işi varsa iş bitəndən sonra; komandada axtarış və "Zənglər N · Tətbiq N" balansı; Zəng yazılarında "Mənbə" filtri (103 zəngi / Tətbiq geri zəng); çağırış pəncərəsi yenə yığcam; xəstəxanalarda boş yer sayı.
- **Başqası üçün çağırış** (vətəndaş tətbiqindən): çağırışda "Başqası üçün" nişanı, xəstə və zəng edən ayrıca; zəng edənin tibbi məlumatı göndərilmir.

### v0.16 yenilikləri

- **Zəng vərəqəsi:** Bina və Təvəllüd (yaş özü hesablanır, FİN sorğusu da doldurur). Nömrənin açıq çağırışı varsa "Bu protokola bağla"; son 30 günün çağırışları tarixçə kimi (köhnə protokol açılmır — protokol hadisəyə verilir).
- **Rədd et:** gələn zəng başqa hazır zəng dispetçerinə keçir.
- **Zəngin nəticəsi:** çağırış yaranmayan zəng bitəndə soruşulur — Məlumat zəngi / Təkrar zəng (protokola bağlanır) / Səhv-yalan / Səssiz. Zəng yazılarında protokol və ya nəticə görünür.
- **Geri zəng:** çağırışdan edilirsə ona, klaviaturadan edilirsə nömrənin açıq çağırışına bağlanır.
- **İmtina:** "Xəstə imtina etdi" (ekipaj çatmamış) və "Həkimə imtina" (ekipaj yerində). İmtina vərəqəsi əvvəlki məlumatlarla dolu açılır, ləğv edən şəxs və nömrəsi yazılır, çağırış qara rəngdə bağlanır.
- **Daxili qeydlər:** dispetçer ↔ müdir (vətəndaş görmür). Vətəndaşla yazışma yalnız tətbiq çağırışında qalır, yazı sahəsi genişləndi.
- **Xəritədə seç:** böyük xəritədə hadisə yeri və bütün ekipajlar məsafə və çatma vaxtı ilə; ekipaja basanda kart və "Bu ekipajı təyin et"; hadisə yerini xəritəyə basaraq dəqiqləşdirmək (v0.17: + ünvan axtarışı).
- **Xəritə rəngləri:** hər nəqliyyat növünün öz rəngi (filtr düymələri də eyni rəngdə), forma: dövlət dördbucaq / özəl dairə, halqa: yaşıl boş / statusun rəngi dolu. Nəqliyyata basanda ekipaj kartı.
- **Müdir:** Briqadalarda rəngli filtrlər və axtarış, Zəng yazılarında axtarış.
- Status bildirişi: "Status dəyişdi: …" (əvvəl "jurnala yazıldı").

### İcra mərhələsi (v0.18)

Ekipaj göndəriləndən sonra çağırış "İcrada"dır. Həkim hospitalizasiya icazəsi istəyəndə (narıncı, "İcazə" tabı) dispetçer xəstəxananı seçib "İcazə ver" basır və ya "İcazə vermə: yerində yardım". Çağırışı həkim bağlayır (yerində yardım və ya xəstəxanaya təhvil). Ekipaj yerindəykən xəstə imtina edərsə — "Həkimə imtina" (vərəqəni dispetçer doldurur).
Demo həkim bu addımları özü edir: `?crewSim=15000` (default; `0` — söndür, onda "Ehtiyat əməliyyatlar" ilə əl ilə).

### Triaj qaydaları

`src/core/data/triageRules.js` — kod dəyişmədən əvəz olunan konfiq (backend eyni formatı JSON kimi verə bilər).
**Hazırkı qaydalar nümunədir.** Real istifadə üçün tibbi ekspert təsdiqi lazımdır (103-ün işlətdiyi protokol: MPDS, Criteria Based Dispatch və ya daxili protokol); təsdiqdən sonra `approvedBy` doldurulur.

## Backend-ə qoşmaq

1. `.env.example` → `.env`, `VITE_API_MODE=http`, `VITE_API_URL` və `VITE_WS_URL`-i yazın.
2. Endpoint-lər, iş qaydaları, real-time hadisələr: [`docs/API.md`](docs/API.md). Hər class-ın dəqiq sahələri (Java tipləri ilə): [`docs/CONTRACT.md`](docs/CONTRACT.md), OpenAPI: [`docs/openapi.yaml`](docs/openapi.yaml).

UI heç vaxt `fetch` çağırmır — hər şey `src/core/services/api/` qatından keçir (`mockApi.js` ↔ `httpApi.js`, eyni metod adları).

### Test üçün URL parametrləri (yalnız mock)
`?mockFail=getCalls,getMedications` — sadalanan metodlar xəta qaytarır. Oflayn: DevTools → Network → Offline.

## Qovluq strukturu

```
src/
  main.jsx              yeganə giriş nöqtəsi → web/bootstrap.jsx → web/RootApp.jsx
  core/                 platformadan asılı deyil — vətəndaş hissəsi React Native-ə olduğu kimi köçür
    data/               şikayətlər, xidmətlər, statuslar, triaj qaydaları, mock seed
    services/api/       mockApi.js ↔ httpApi.js (eyni metod adları)
    context/ hooks/ i18n/ navigation/ theme/ utils/
  web/                  brauzer UI
    RootApp.jsx         ünvana görə: CitizenApp (/) və ya StaffApp (/dispetcer, /admin — lazy)
    portal.js           ünvanlar və keçid (goPortal)
    CitizenApp.jsx      vətəndaş tətbiqi
    StaffApp.jsx        dispetçer, müdir, admin
    AppFrame.jsx        provayderlər, tema, oflayn zolağı, toast (ikisi üçün ortaq)
    components/         Icon, UI, GeoMap (Leaflet / demo), VoiceNoteInput…
    features/           Auth, Home, SosModal, Track, FirstAid, Profile… · Dispatcher, Manager, Admin
public/                 manifest, sw.js (oflayn: tətbiq faylları; API keşlənmir), ikonlar, _redirects (Netlify)
docs/                   API.md, CONTRACT.md, openapi.yaml, RN-MIGRATION.md
vercel.json             Vercel üçün SPA fallback
```

## Nə realdır, nə demodur

| Hissə | Vəziyyət |
| --- | --- |
| SOS axını, izləmə, yazışma, ailə, dərman, tarixçə, bildirişlər | İşləyir (mock server üzərində) |
| Ekipajın hərəkəti xəritədə | Mövqe statikdir; real vaxtda yerdəyişmə backend-in `ambulance.location` hadisəsi ilə gələcək |
| Ekipaja zəng | `tel:` linki — nömrə backend-dən (`Ambulance.phone`) |
| İlk yardım mətnləri | Ümumi qəbul olunmuş qaydalara əsaslanır, həkim tərəfindən yoxlanılmalıdır |
| Səsli zəng, push, fayl yükləmə | Düymələr var, funksiya backend mərhələsi |
| Dil | az / en / ru — interfeys tam; demo data (adlar, ünvanlar) olduğu kimi |
