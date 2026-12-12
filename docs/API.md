# RTTTYM — Backend API müqaviləsi

Frontend bu sənəddəki endpoint-ləri gözləyir. Hamısı `src/core/services/api/httpApi.js`-də yazılıb;
işlək nümunə davranış isə `mockApi.js`-dədir (backend üçün istinad implementasiya kimi oxumaq olar).

> **Java class-ları üçün:** hər modelin və sorğunun dəqiq sahələri (JSON tipi, Java tipi, məcburi / null) **`docs/CONTRACT.md`**-də,
> maşın üçün eyni məlumat **`docs/openapi.yaml`**-dadır (OpenAPI 3.0 — Spring Boot-da class-ları ondan yaratmaq olar).
> Bu sənəd isə iş qaydalarını izah edir: kim nəyi görür, server nəyi hesablayır.

## Ümumi qaydalar

- Baza ünvan: `VITE_API_URL` (məsələn `https://api.example.az/api/v1`). Format: JSON, UTF-8.
- Avtorizasiya: `Authorization: Bearer <token>`. Token `POST /auth/login` və `/auth/register` cavabında gəlir.
- `401` → frontend sessiyanı silir və login ekranına qaytarır.
- Xəta cavabı: `{ "message": "İstifadəçiyə göstəriləcək mətn", "code": "machine_code" }`. `message` olduğu kimi toast-da göstərilir.
- Tarixlər ISO 8601 (`2026-11-13T14:05:00.000Z`). Dərman günü üçün `YYYY-MM-DD`.
- Rol: `user` (vətəndaş), `dispatcher`, `manager` və ya `admin`. Dispetçer endpoint-ləri (`GET /calls`, `PATCH /calls/:id`) yalnız dispetçerə, `/admin/*` yalnız adminə açıq olmalıdır (əks halda `403`).
- Mətnlər və dil: frontend az/en/ru dillərindədir. İstifadəçiyə göstərilən server mətnləri (`message`, bildirişin `title`/`body`, hadisənin `text`, audit `action`) **Azərbaycan dilində şablon** kimi göndərilir, dəyişən hissə isə `params`-da gəlir:
  `{ "title": "Ekipaj təyin edildi: {unit}", "params": { "unit": "TTY-07" } }`. Frontend şablonu öz lüğətində (`src/core/i18n/en.js`, `ru.js`) tapıb tərcümə edir, `{unit}`-i `params`-dan doldurur. Lüğətdə olmayan mətn olduğu kimi göstərilir, yəni yeni mətn heç nəyi sındırmır. Alternativ: backend `Accept-Language` başlığına görə mətni özü tərcümə edə bilər — o halda `params` boş qalır.

## Modellər

```jsonc
// User (sessiya). İşçi üçün əlavə: login (xidməti ID), rank, desk, managerId, presence, mustChangePassword
{ "id": "u-1", "role": "user|dispatcher|manager|admin", "name": "Nigar Həsənova", "phone": "+994 50 555 12 34",
  "login": "DSP-0103", "rank": "dispatcher|manager|admin",
  "desk": "phone|app|null",          // dispetçerin masası: phone — 103 zəngləri ("Zənglər" tabı), app — mobil SOS ("Tətbiq" tabı)
  "managerId": "mgr-1",              // dispetçerin bağlı olduğu müdir (komanda); müdir və admin üçün null
  "presence": "ready|busy|break|offline",
  "mustChangePassword": false }

// Staff (admin panelində işçi). Şifrə heç vaxt qaytarılmır. Stansiya yoxdur — ekipaj həmişə ən yaxından təyin edilir.
{ "id": "d-1", "role": "dispatcher|manager|admin", "rank": "dispatcher|manager|admin", "login": "DSP-0103",   // müdir: MDR-0001
  "desk": "phone|app", "pendingDesk": "app | null", "managerId": "mgr-1", "managerName": "Səadət Kərimli", "presence": "ready",   // desk-i müdir təyin edir; pendingDesk — açıq işi bitəndən sonra keçəcəyi masa
  "name": "…", "phone": "…", "status": "active|invited|blocked",   // hesabı yalnız admin yaradır (invited), müraciət yoxdur
  "mustChangePassword": false, "lastLoginAt": "ISO | null", "createdAt": "ISO" }

// TeamMember (GET /team — müdir): Staff + bugünkü göstəricilər
{ …Staff, "stats": { "phoneCalls": 6, "talkSeconds": 690, "avgAnswerSeconds": 9, "openCalls": 2, "closedToday": 1 } }

// PhoneCall (103 telefoniyası — zəng paneli)
{ "id": "pc-1", "number": "+994 55 …", "direction": "in|out", "state": "ringing|dialing|active|held|ended|missed",
  "dispatcherId": "d-2", "at": "ISO", "answeredAt": "ISO | null", "endedAt": "ISO | null",
  "waitSeconds": 6, "seconds": 94,                // cavab gözləmə və danışıq müddəti
  "callId": "ph-0415 | null",                      // zəngdən yaranan çağırış
  "recording": true,                               // yazı telefoniya serverində saxlanılır
  "registered": { "name": "…", "age": 31, "gender": "female", "finMasked": "5Z•••H2P", "blood": "…", "allergies": "…", "conditions": "…", "verified": true } | null,  // nömrə tətbiqdə qeydiyyatlıdırsa
  "repeat": { "count": 1, "protocol": "260070308", "callId": "…", "status": "accepted" } | null,   // bu nömrənin AÇIQ çağırışı (eyni hadisə → eyni protokol)
  "history": [{ "callId": "…", "protocol": "…", "createdAt": "ISO", "symptom": "…", "status": "closed", "outcome": "done" }],   // son 30 gün, yalnız məlumat üçün
  "outcome": "info|repeat|false|silent | null",   // çağırış yaranmayan zəngin nəticəsi (zəng yazılarında protokolun yerində)
  "rejectedBy": ["d-2"] }

// AuditEntry (dəyişdirilə və silinə bilməz)
{ "id": "…", "at": "ISO", "actor": "Rəşad Məmmədov", "action": "Dispetçer dəvət edildi", "target": "Səbinə Əhmədova (DSP-0124)", "params": {} }

// Profile (tibbi profil)
{ "userId": "u-1", "name": "…", "age": 31, "birthDate": "14.03.1995",            // birthDate "dd.MM.yyyy"; age — server birthDate-dən hesablayır (yalnız oxunur). Təsdiqlənmiş hesabda name və birthDate reyestrdən, dəyişməz
  "verified": { "method": "sima|id", "at": "ISO" }, "idPhoto": "URL", "photo": "URL | null",   // idPhoto — sənəd şəkli; photo — istifadəçinin öz şəkli
  "idCard": { "fin": "5ZK8H2P", "serial": "AZE12345678" },   // yalnız sahibinin öz profilində; dəyişdirilmir
  "blood": "A(II) Rh+", "allergies": "Penisillin", "conditions": "Miqren", "permanentMedications": "…",
  "notes": "kartda olmayan əlavə tibbi qeyd (sərbəst mətn)",
  "phone": "…", "shareLocation": true, "shareMedical": true,
  "records": [{ "id": "r1", "title": "…", "date": "12.09.2026", "note": "…", "doctor": "…", "specialty": "…", "hospital": "…",
                "prescription": [{ "name": "…", "dose": "50 mg", "instruction": "…" }] }] }

// FamilyMember
{ "id": "f-1", "name": "…", "relation": "Qardaş", "phone": "…", "status": "pending|accepted",
  "shareLocation": true, "shareMedical": false, "inviteCode": "TTY-4821" }

// Hospital / Ambulance (ekipaj: ambulans, moto, helikopter, səyyar həkim və s.)
{ "id": "gov-1", "type": "government|private", "name": "…", "short": "…", "address": "…", "distance": 2.1, "eta": 7, "emergency": "open|limited|closed", "active": true, "lat": 40.39, "lng": 49.86 }
{ "id": "TTY-07", "service": "ambulance", "type": "Reanimasiya (ALS)", "crew": "…", "provider": "government|private", "status": "available|service", "phone": "+994 12 …", "lat": 40.40, "lng": 49.88 }
// distance: km (rəqəm), eta: dəqiqə (rəqəm) — mətnə çevirmək frontend-in işidir (dil istifadəçidədir).
// active = false olan xəstəxana istifadəçi və dispetçerə göstərilmir (yalnız adminə).
// emergency: təcili qəbul imkanı. Boş yer və şöbə saxlanmır — yeri dispetçer / ekipaj xəstəxana ilə danışıb dəqiqləşdirir.
// Ambulance.phone: ekipajın birbaşa telefonu — istifadəçi izləmə ekranından zəng edir (ekipaj ünvanı tapa bilmirsə).

// SosCall (çağırış) — həm tətbiqdən SOS, həm 103 zəngindən yaranan
{ "id": "sos-172094", "protocol": "260070394",          // protokol nömrəsi: server ardıcıl verir
  "source": "app|phone",                                // app — mobil tətbiq, phone — zəng dispetçerinin vərəqəsi
  "userId": "u-1", "createdAt": "ISO",
  "status": "pending|accepted|on-way|arrived|hosp-request|hosp-selected|transporting|closed",   // bax: "Vahid status sistemi"
  "outcome": "done|hospitalized|refused|doctor-refused | null",   // yalnız status = closed olanda
  "dispatcherId": "d-1", "dispatcherName": "Fəridə Dadaşova",   // çağırışın sahibi; pending-də null
  "cancelled": false,                                   // true → istifadəçi ləğv edib (status "closed" olur)
  // yalnız source = phone:
  "address": { "districtId": "xatai", "street": "Nobel prospekti 15", "block": "2", "floor": "3", "apt": "41", "landmark": "…" },
  "address": { …, "building": "3" },   // v0.16: bina
  "callerPhone": "+994 …", "callerExtra": "", "callerName": "Qızı", "gender": "male|female|null", "fin": "3KD72PA | null", "birthDate": "1942-02-06 | null",
  // v0.17: ünvan tətbiq çağırışında da ola bilər (dispetçer ünvanı dəyişəndə və ya "Başqası üçün"da başqa ünvan seçiləndə)
  "forOther": { "relation": "relative|neighbor|passerby|other" } | null,   // vətəndaş başqası üçün çağırıb (callerName / callerPhone = vətəndaş)
  "waitingCrew": { "at": "ISO", "by": "Fəridə Dadaşova" } | null,          // "Ekipaj gözləyir" siyahısı; yola salınanda / bağlananda null
  // imtina (outcome: refused | doctor-refused): imtina vərəqəsindən
  "refusal": { "byName": "Xəstənin qızı", "byPhone": "+994 …", "note": "…", "at": "ISO", "dispatcher": "Orxan Quliyev" } | null,
  // daxili qeydlər (dispetçer ↔ müdir, vətəndaşa göndərilmir)
  "notes": [{ "id": "…", "by": "Orxan Quliyev", "role": "dispatcher|manager", "text": "…", "at": "ISO" }],
  "name": "…", "age": 31, "symptomId": "chest", "symptom": "Sinə ağrısı",
  "reason": "…", "summary": "…", "condition": "Miqren | Paylaşılmır",
  "suggestedRedFlag": true,          // triajın təklifi (dəyişmir); redFlag — dispetçerin son qərarı (true: Qırmızı, false: Sadə)
  "levelConfirmed": false,           // dispetçer təsdiqləyənə / dəyişənə / ekipajı yola salana qədər false
  "redFlag": true, "triageFlags": ["symptom", "nəfəs ala bilmir"],   // dərəcə: true — Qırmızı, false — Sadə (bal yoxdur); səbəbi (növ və ya qeyddəki söz)
  "location": "ünvan mətni", "lat": 40.41, "lng": 49.87, "phone": "+994 50 …",
  "provider": "government", "service": "ambulance",     // xidmət növü — aşağıdakı cədvələ baxın
  "doctor": { "patientType": "adult|child", "specialty": "therapist" },   // yalnız service = "doctor", əks halda null
  "hospitalId": null, "ambulanceId": "TTY-07", "eta": 6,       // hospitalId: dövlətdə null → dispetçer icazədə seçir, özəldə klinika; eta dəqiqə, bilinmirsə null
  "duplicate": false, "note": "…",
  "voice": { "seconds": 12, "url": "https://…/voice.webm" },             // səs qeydi, yoxdursa null
  "medical": { "blood": "…", "allergies": "…", "conditions": "…", "notes": "…", "permanentMedications": "…", "records": [{ "title": "…", "date": "…", "doctor": "…", "hospital": "…" }] },   // shareMedical = false olduqda null
  "events":        [{ "id": "…", "type": "created|accepted|assigned|on-way|arrived|hosp-request|hosp-selected|transporting|closed|cancelled|transfer|update|level", "at": "ISO", "actor": "…", "text": "{unit} yola salındı", "params": { "unit": "TTY-07" } }],
  "messages":      [{ "id": "…", "from": "user|dispatcher", "text": "…", "at": "ISO" }],
  "familyReplies": [{ "memberId": "f-1", "name": "…", "reply": "Yoldayam", "at": "ISO" }] }

// Medication / Intake
{ "id": "med-1", "name": "…", "dose": "500 mg",
  "times": ["08:00", "14:00", "20:00"],      // gündə neçə dəfə — hər saatı istifadəçi özü qoyur (1–6)
  "amounts": { "08:00": 2 },                 // bir qəbulda neçə ədəd (½ addımla); yazılmayan saat = 1
  "meal": "before|after|any",                // yeməklə əlaqə (yalnız qeyd)
  "days": [0, 1, 2, 3, 4, 5, 6],             // 0 = bazar … 6 = şənbə
  "start": "2026-11-06", "end": "2026-11-19" } // müalicə aralığı; end = null → davamlı
{ "id": "…", "medId": "med-1", "date": "2026-11-13", "time": "14:00", "status": "taken|skipped" }   // hər doza ayrıca
// Köhnə format ({ "time": "09:00" }) da oxunur: bir elementli times kimi.

// Notification
{ "id": "…", "userId": "u-1", "type": "sos|family|medication|message", "title": "Ekipaj təyin edildi: {unit}", "body": "…", "params": { "unit": "TTY-07" }, "at": "ISO", "read": false }

// Həkim chatı və Tibbi Məsləhətçi (bot) v0.16-da çıxarıldı: yerinə "İlk yardım" bölməsi gəldi.
// İlk yardım kartları frontend-dədir (src/core/data/firstAid.js) — backend lazım deyil, internetsiz də işləyir.
// Gələcəkdə kartları serverdən yeniləmək istəsəniz: GET /first-aid → eyni struktur ({ id, title, short, call103[], steps[{title,text}], dont[], note }).
```

### Vahid status sistemi (dispetçer, vətəndaş və ailə eyni rəngi görür)

| status / outcome | Ad | Rəng | Kim dəyişir |
| --- | --- | --- | --- |
| `pending` | Gözləmədə | qırmızı | — (tətbiqdən SOS gəlib, heç kim qəbul etməyib) |
| `accepted` | Qəbul edildi | sarı | dispetçer (`POST /calls/:id/accept`; zəngdən yaranan çağırış birbaşa bu statusdadır) |
| `on-way` | Yoldadır | sarı | dispetçer (ekipaj təyin edilib, "Təsdiqlə və göndər") |
| `arrived` | Yerə çatdı | sarı | həkimin planşeti / GPS (dispetçerdə düymə yoxdur) |
| `hosp-request` | Hospitalizasiya icazəsi istənib | **narıncı** | həkim (ehtiyat: dispetçer, "ratsiya ilə") |
| `hosp-selected` | Xəstəxana seçildi | firuzəyi | dispetçer (`hospitalId` ilə) — icazə verdi |
| `transporting` | Xəstəxanaya aparılır | **mavi** | həkim |
| `closed` + `done` | Tamamlandı | yaşıl | həkim (ehtiyat: dispetçer, `manualReason` ilə) |
| `closed` + `hospitalized` | Xəstəxanaya təhvil verildi | mavi | həkim (ehtiyat: dispetçer, `manualReason` ilə) |
| `closed` + `refused` | Xəstə imtina etdi (ekipaj çatmamış, telefonla) | **qara** | dispetçer (imtina vərəqəsi) |
| `closed` + `doctor-refused` | Həkimə imtina (ekipaj yerində, imza ilə) | **qara** | dispetçer (imtina vərəqəsi) |
| `closed` + `cancelled: true` | Ləğv edilib | boz | vətəndaş |

İcazə verilən keçidlər: `pending → accepted → on-way → arrived → hosp-request → hosp-selected → transporting → closed`; həmçinin `on-way → hosp-request` (həkim ratsiya ilə icazə istəyib) və `hosp-request → arrived` (dispetçer icazə vermədi, event `hosp-denied`); istənilən açıq addımdan `closed`-a. Başqa keçid → `409`.

**Dispetçer görünüşü (v0.18):** dispetçer paneli (zəng və tətbiq masası) `on-way`, `arrived`, `hosp-selected`, `transporting` statuslarını bir ad altında — **"İcrada"** — göstərir; `hosp-request` ayrıca **"İcazə"** tabındadır (narıncı, növbənin ən üstündə). Sol paneldəki tablar hər iki masada eynidir: Aktiv · Gözləmədə (`pending`, `accepted`) · İcrada · İcazə · Bağlanıb. Müdir, vətəndaş və ailə ətraflı statusları görməyə davam edir. Çağırışı həkim bağlayır; dispetçer yalnız ehtiyat halında bağlayır (`manualReason` məcburi, `manualClose: { reason, by, at }` yazılır, event "Dispetçer əl ilə bağladı. Səbəb: {reason}"). Adlar və rənglər: `src/core/data/callStatus.js` və `core/theme/tokens.js` (`stRed`, `stYellow` …).

### Xidmət növləri (`service`)

| `provider` | `service` | Ad | Təcili? |
| --- | --- | --- | --- |
| government | `ambulance` | Ambulans | bəli |
| government | `moto` | Moto-Tibb Briqadası | bəli |
| government | `air` | Hava Təcili Tibbi Yardımı | bəli |
| government | `disaster` | Fövqəladə Tibbi Briqada | bəli |
| private | `ambulance` | Ambulans | bəli |
| private | `doctor` | Evə həkim çağırışı | xeyr |
| private | `transport` | Tibbi Nəqliyyat | xeyr |

Siyahı, qiymət mətni və həkim ixtisasları (`therapist`, `pediatrician`, `cardiologist`, `neurologist`, `ent`, `traumatologist`, `auto` = klinika seçsin) hazırda frontend-də `core/data/reference.js`-dədir. Real qiymətləri və ixtisas siyahısını backend verməlidir.

Koordinatlar `lat`, `lng` (WGS84) ilə göndərilir; xəritə OpenStreetMap + Leaflet-dir (`VITE_MAP_PROVIDER=leaflet`). Köhnə `x`, `y` (demo xəritənin faiz koordinatları) hələ qəbul olunur: `lat`/`lng` yoxdursa, frontend onları Bakı sərhədləri daxilində çevirir (`core/utils/geo.js`). Yeni backend yalnız `lat`, `lng` göndərməlidir.
`POST /calls`-da `location`: `{ label, lat, lng }` (məkan paylaşılmırsa `null`).

## Endpoint-lər

### Sessiya
| Metod | Yol | Göndərilən | Qaytarılan |
| --- | --- | --- | --- |
| POST | `/auth/login` | `{ identifier, password, role, desk?, code? }` — `desk` dispetçer girişində məcburidir | `{ token, user }` və ya admin üçün birinci addımda `{ otpRequired: true, phone: "+••• … 01 03" }` |
| POST | `/auth/sima/start` | `{ purpose: "login" \| "register" }` | `{ requestId, qr, deepLink, expiresIn }` |
| GET | `/auth/sima/:requestId` | — | `{ status: "pending" \| "expired" \| "rejected" }` və ya təsdiqdən sonra: giriş + hesab var → `{ status: "approved", token, user }`; hesab yoxdur → `{ status: "approved", registered: false, identity }`; qeydiyyat → `{ status: "approved", identity }` |
| POST | `/auth/identity/verify` | `{ method: "sima" \| "id", fin, serial? }` | `{ token, name, birthDate, age, gender, photo, finMasked, method }` |
| POST | `/auth/register` | `{ identityToken, phone, password }` (telefon əvvəlcə OTP ilə təsdiqlənir) | `{ token, user }` |
| POST | `/auth/otp/request` | `{ phone }` | `{ sent: true }` |
| POST | `/auth/otp/verify` | `{ phone, code }` | `{ verified: true }` |
| POST | `/auth/password/reset` | `{ phone, code, password }` | `{ ok: true }` |
| POST | `/auth/logout` | — | `{ ok: true }` |
| POST | `/auth/password/change` | `{ current, next }` | `{ user }` (`mustChangePassword: false`) |

**SİMA ilə giriş və qeydiyyat (FİN / vəsiqə soruşulmur):**
1. `POST /auth/sima/start` → backend SİMA-da sorğu yaradır. Kompüterdə `qr` QR kod kimi göstərilir (telefondakı SİMA ilə skan olunur), telefonda `deepLink` SİMA tətbiqini açır.
2. Frontend hər 1,5 saniyədən bir `GET /auth/sima/:requestId` ilə statusu yoxlayır (və ya WebSocket hadisəsi). İstifadəçi SİMA-da üzü ilə təsdiqləyir.
3. Qeydiyyatda `identity` (ad, doğum tarixi, şəkil, SİMA-dakı telefon) gəlir. Telefon dəyişdirilməyibsə SMS kodu lazım deyil — `POST /auth/register { identityToken, phone, password }`.
4. SİMA-sı olmayan istifadəçi vəsiqə ilə qeydiyyata (aşağıda) və ya telefon + şifrə girişinə yönləndirilir.
- Real inteqrasiya şərtləri (hansı məlumatların, o cümlədən şəklin verildiyi, müqavilə) SİMA operatoru ilə razılaşdırılmalıdır — backend işidir.

**Vətəndaş qeydiyyatı vəsiqə ilə (şəxsiyyət + telefon məcburidir):**
1. `POST /auth/identity/verify`: `method: "sima"` — server SİMA-ya təsdiq sorğusu göndərir və istifadəçi telefonda təsdiqləyənə qədər gözləyir (və ya `202` + polling); `method: "id"` — FİN + seriya nömrəsi reyestrdə yoxlanır. Cavabda ad, doğum tarixi, sənəd şəkli və qısa ömürlü `token` (məs. 10 dəq).
2. `POST /auth/otp/request` + `/auth/otp/verify` — telefon nömrəsi.
3. `POST /auth/register` `{ identityToken, phone, password }` — profil reyestr məlumatı ilə yaradılır: `name`, `birthDate`, `age`, `idPhoto`, `verified: { method, at }`.
- Eyni FİN ilə ikinci hesab açılmamalıdır (`409`). FİN-in özü frontend-ə qaytarılmır, yalnız maskalanmış forma.
- Şəxsi məlumatların (FİN, sənəd şəkli) işlənməsi üçün hüquqi əsas və dövlət xidmətləri ilə razılaşma lazımdır — bu backend / hüquq məsələsidir.
- `PATCH /profile`: `age` heç vaxt göndərilmir — server `birthDate`-dən hesablayır. Şəxsiyyəti təsdiqlənmiş hesabda `name`, `birthDate`, `idPhoto`, `verified` dəyişdirilə bilməz (server nəzərə almamalıdır); təsdiqlənməmiş hesabda vətəndaş `birthDate`-i ("dd.MM.yyyy") "Profili hazırlayaq" və profil ekranında daxil edir (gələcək tarix / 120 yaşdan çox → `400`). `photo` — istifadəçinin öz profil şəkli (istəyə bağlı, data URL və ya yüklənmiş fayl URL-i).
- `SosCall.photo` = istifadəçinin `idPhoto`-su: dispetçer və ekipaj pasiyenti tanısın deyə.

**Dispetçer, müdir və admin girişi (2 addım):**
Frontend bir saytdır, üç ünvan: `/` (vətəndaş), `/dispetcer` (dispetçer və müdir), `/admin` (admin). Ünvan yalnız hansı giriş formasının açılacağını seçir — rolu və icazələri **backend** yoxlayır.

1. `POST /auth/login` → `{ identifier: "DSP-0103", password, role: "dispatcher" | "admin", desk? }`. `role: "dispatcher"` həm dispetçer, həm müdir (`MDR-…`) hesabını qəbul edir — cavabdakı `user.role` hansı panelin açılacağını təyin edir. **Dispetçer və müdir:** ID və şifrə düzdürsə, dərhal `{ token, user }` qaytarılır (SMS kodu yoxdur).
   - **`desk`** (dispetçer girişində məcburi): `"app"` | `"phone"` | `"manager"` — girişdə seçilən masa (Tətbiq · Zəng · Müdir). Yoxlama ID + şifrə və blok yoxlamasından **sonra**:
     - yoxdur / tanınmır → `400` "Masanı seçin: Tətbiq, Zəng və ya Müdir."
     - müdir hesabı, `desk ≠ manager` → `403` "Bu hesab müdir hesabıdır. «Müdir» seçib daxil olun."
     - dispetçer hesabı, `desk = manager` → `403` "Bu hesab müdir hesabı deyil. Öz masanızı seçin."
     - dispetçer, `desk ≠ hesabın masası` → `403` "Bu hesab zəng masasına təyin olunub. «Zəng» seçin." (və ya «Tətbiq»). Masanı müdir təyin edir; gözləyən dəyişiklik (`pendingDesk`) dispetçerin açıq işi yoxdursa əvvəlcə tətbiq olunur.
2. **Admin:** ID və şifrə düzdürsə, server iş telefonuna 6 rəqəmli kod göndərir və `{ otpRequired: true, phone }` qaytarır (telefon maskalanmış). Eyni sorğu `code` ilə: `{ identifier, password, role: "admin", code: "123456" }` → `{ token, user }`. Səhv kod → `401`. Kod 5 dəqiqə etibarlıdır, 5 səhv cəhddən sonra blok tövsiyə olunur.
3. **Vətəndaş:** SMS kodu qeydiyyatda və şifrə bərpasında istifadə olunur (`/auth/otp/*`).
- Telefon nömrəsi giriş adı deyil, yalnız ikinci addımdır. Hesabı həmişə admin yaradır.
- Səhv ID/şifrə → `401` + `message`; `blocked` hesab → `403`.
- **Hesabı yalnız admin yaradır** (v0.18): dispetçer və ya müdir özü müraciət edə bilməz — `/auth/settings`, `/staff/requests`, `/admin/staff/:id/approve|reject` və `/admin/settings` çıxarıldı. Admin xidməti ID + müvəqqəti şifrə verir, işçi heç bir təsdiq gözləmədən daxil olur və ilk girişdə şifrəsini dəyişir.
- `mustChangePassword: true` olan istifadəçi (dəvət və ya şifrə sıfırlamadan sonra) tətbiqə buraxılmır — frontend şifrə dəyişmə ekranını açır. Server də bu hesabla `/auth/password/change`-dən başqa sorğunu rədd etməlidir.
- Uğurlu girişdə `lastLoginAt` yenilənir, `invited` → `active` şifrə dəyişəndən sonra olur.

### Admin (`role: admin`)
| Metod | Yol | Göndərilən | Qaytarılan |
| --- | --- | --- | --- |
| GET | `/admin/staff` | — | `Staff[]` |
| POST | `/admin/staff` | `{ name, phone, role: "dispatcher" \| "manager", managerId? }` | `{ member: Staff, tempPassword }` — xidməti ID (`DSP-…` / `MDR-…`) və müvəqqəti şifrəni server yaradır, şifrə **yalnız bu cavabda** bir dəfə qaytarılır |
| PATCH | `/admin/staff/:id` | `{ name?, phone?, managerId? }` — komanda dəyişikliyi (masanı müdir dəyişir) | `Staff` (audit: "Komanda dəyişdirildi") |
| POST | `/admin/staff/:id/status` | `{ status: "active" \| "blocked" }` | `Staff` (öz hesabını bloklamaq → `409`) |
| POST | `/admin/staff/:id/reset-password` | — | `{ member, tempPassword }` (`mustChangePassword: true`) |
| GET | `/hospitals` | — | adminə deaktiv xəstəxanalar da qaytarılır |
| PATCH | `/admin/hospitals/:id` | `{ emergency?, active?, freeBeds? }` | `Hospital` |
| POST | `/admin/ambulances` | `{ id, provider, service, type, crew }` | `Ambulance` (eyni kod varsa `409`) |
| PATCH | `/admin/ambulances/:id` | `{ status: "available" \| "service" }` | `Ambulance` (`service` = texniki baxış, dispetçerə təklif olunmur) |
| GET | `/admin/audit` | — | `AuditEntry[]` (yenidən köhnəyə) |

Server hər admin əməliyyatını audit jurnalına yazmalıdır (`actor` = tokendəki admin). Silmə əvəzinə bloklama istifadə olunur ki, keçmiş çağırışlarda və auditdə ad qalsın.

### Tibbi profil və ailə
| Metod | Yol | Göndərilən | Qaytarılan |
| --- | --- | --- | --- |
| GET | `/profile` | — | `Profile` |
| PATCH | `/profile` | dəyişən sahələr | `Profile` |
| POST | `/profile/records` | **yalnız xəstəxana** (istifadəçi yox): `{ title, date, doctor, hospital, note }` | `Profile` |
| GET | `/family` | — | `FamilyMember[]` |
| POST | `/family` | `{ name, relation, phone }` | `FamilyMember` (status `pending`, `inviteCode` server yaradır) |
| POST | `/family/:id/accept` | — | `FamilyMember` (demo; real sistemdə dəvəti qarşı tərəf kodla qəbul edir) |
| PATCH | `/family/:id` | `{ shareLocation?, shareMedical? }` | `FamilyMember` |
| DELETE | `/family/:id` | — | `{ ok: true }` |
| GET | `/family/links` | — | `FamilyLink[]` — `{ id, code, name, relation, status: "requested" \| "accepted" }`: mənim təcili əlaqəsi olduğum şəxslər |
| POST | `/family/links` | `{ code: "TTY-5512" }` — başqasının dəvət kodu ilə müraciət | `FamilyLink` (status `requested`); səhv kod → `404`, öz kodu → `400`, təkrar → `409` |
| DELETE | `/family/links/:id` | — | `{ ok: true }` |

**Yaxının çağırışı:** `FamilyLink` təsdiqlənibsə və kod sahibinin aktiv çağırışı varsa, `GET /family/links` cavabında `call` sahəsi olur: `{ id, symptom, status, outcome, cancelled, ambulanceId, hospital, createdAt, updatedAt, events: [{ type, at }], patient: { lat, lng, label }, unit: { lat, lng }, hospitalPoint: { short, lat, lng } | null }` (tibbi məlumat yoxdur). Ailə üzvü xəritədə xəstənin yerini, ekipajın canlı mövqeyini (ekipajın GPS-i, `family` kanalı ilə hər bir neçə saniyədən) və aparıldığı xəstəxananı görür. Hər dəyişiklikdə `family` kanalı ilə `link.updated` və bildiriş: `"{name}: {status}"`. Demo: `TTY-5512` kodu ilə qoşulun — təsdiqdən sonra Leyla Həsənovanın çağırışı bütün mərhələlərdən keçir.

**Ailə müraciəti:** kod sahibi müraciəti təsdiqləyəndə server `family` kanalı ilə `{ type: "link.updated", link }` göndərir və müraciət edənə bildiriş yaradır: `"{name} müraciətinizi təsdiqlədi"`. Bundan sonra kod sahibi SOS göndərəndə müraciət edənə bildiriş gedir.

### Çağırış növləri (müdir idarə edir)
Zəng vərəqəsindəki səbəblər kataloqu. Müdir (həkim) yeni növ əlavə edir, hər növə **"Qırmızı"** və ya **"Sadə"** seçir (dərəcə yalnız bu ikisidir — bal / prioritet yoxdur), növün **vətəndaş tətbiqinin SOS ekranında** görünüb-görünməyəcəyini (`citizen`) seçir, lazımsızı söndürür. Server triajı bu kataloqla hesablayır: `redFlag: true` → çağırış qırmızı gəlir (`SosCall.redFlag` (dispetçerdə qırmızı bayraq, təsdiqə qədər səs siqnalı). Qeyddəki açar sözlər ("huşsuz", "nəfəs almır"…) əvvəlki kimi qırmızı bayraq verir. Hər dəyişiklik audit jurnalına yazılır və `reasons` kanalı ilə bütün masalara gedir.

| Metod | Yol | Kim | Göndərilən | Qaytarılan |
| --- | --- | --- | --- | --- |
| GET | `/reasons` | hamı (token olmadan da) | — | `Reason[]` — vətəndaşa / tokensiz: `active && citizen`; dispetçerə: `active`; müdirə: hamısı. Sıra: sabit növlər, müdirin növləri, sonda `other` |
| POST | `/reasons` | müdir | `{ label, redFlag, citizen? }` — `citizen` verilməsə false | `Reason`; ad boş / 60-dan uzun → `400`, eyni ad → `409` |
| PATCH | `/reasons/:id` | müdir | `{ redFlag?, active?, citizen?, label? }` | `Reason`; sabit növün adı dəyişmir (`400`), `other` söndürülmür və vətəndaş tətbiqindən çıxarılmır (`400`) |

`Reason`: `{ id, label, icon, redFlag, active, builtIn, citizen, updatedAt, updatedBy }`. Sabit növlərin `id`-si `chest`, `choking`, `childbirth`… kimidir, müdirin əlavə etdiyi növə server id verir (`rsn-…`), ona görə `symptomId` hər yerdə sərbəst sətirdir. `POST /calls/phone` yalnız aktiv növü qəbul edir. Vətəndaş tətbiqi SOS kartlarını `GET /reasons`-dan alır (cavab gəlməsə və ya xəta olsa, tətbiqdəki sabit 18 növ göstərilir — SOS siyahını gözləmir); `POST /calls` müdirin növünü də qəbul edir, qırmızı növdə çağırış `redFlag` ilə gəlir. Deaktiv edilmiş növ köhnə çağırışlarda adı ilə qalır.

### Çağırışlar
| Metod | Yol | Kim | Göndərilən | Qaytarılan |
| --- | --- | --- | --- | --- |
| GET | `/hospitals` | hamı | — | `Hospital[]` (hər tipdə məsafəyə görə sıralı) |
| GET | `/ambulances` | hamı | — | `Ambulance[]` |
| GET | `/calls` | dispetçer, müdir, ekipaj | — | `SosCall[]` — dispetçerə: özünə aid olanlar + öz masasının `pending` çağırışları; müdirə: hamısı; ekipaja: `ambulanceId = user.unitId` olan aktiv çağırışlar + son 24 saatda bağladıqları |
| GET | `/ambulances` | dispetçer, müdir | — | `Ambulance[]` + `activeCall: { id, protocol, status } \| null` — ekipajın hazırkı çağırışı **bütün** dispetçerlərin çağırışlarına görə (boş / dolu; xəritədə boş ekipaj parlaq + yaşıl nöqtə, dolu ekipaj solğun + statusun rəngində nöqtə). Dəyişəndə `calls` kanalındakı çağırışdan yenilənir |
| POST | `/calls/:id/accept` | tətbiq dispetçeri | — | `SosCall` (`pending → accepted`, `dispatcherId` = mən); artıq başqası qəbul edibsə `409` |
| POST | `/calls/phone` | zəng dispetçeri | `{ phoneCallId?, address: { districtId, street, block, floor, apt, landmark }, symptomId, note, patient: { fin, name, surname, patronymic, age, gender }, caller: { phone, extraPhone, name }, provider }` | `SosCall` (`source: "phone"`, `status: "accepted"`) — server ünvanı geokodlayır, triajı hesablayır, zəngə `callId` yazır |
| POST | `/calls/:id/transfer` | müdir | `{ to: "d-7" }` | `SosCall` (`events`: `transfer`) |
| POST | `/registry/lookup` | zəng dispetçeri | `{ fin }` | `{ fin, name, surname, patronymic, birthDate, age, gender, address }`; tapılmadı → `404` |
| GET | `/calls/mine` | istifadəçi | — | `SosCall[]` |
| POST | `/calls` | istifadəçi | `{ symptomId, provider, service, hospitalId, doctor, note, voice, shareMedical, location: { label, lat, lng, address? } \| null, forOther: { name, age, gender, relation, addressNote? } \| null }` | `SosCall` — `forOther` ("Başqası üçün"): xəstənin adı / yaşı formadan, `callerName` / `callerPhone` = vətəndaş, `forOther: { relation, addressNote }` (`addressNote` — istəyə bağlı: mənzil, mərtəbə, giriş və ya dəqiq ünvan bilinmirsə bildiyi, maks. 300; dispetçerə göstərilir); vətəndaşın **tibbi məlumatı və sənəd şəkli göndərilmir, ailəsinə bildiriş getmir**, çağırış onun tibbi tarixçəsinə yazılmır. `hospitalId` — yalnız özəl xidmətdə (klinika). Dövlət təcili yardımında vətəndaş xəstəxana seçmir: server `hospitalId: null` saxlayır, həkim icazə istəyəndə dispetçer seçir (`hosp-selected`) |
| POST | `/calls/:id/cancel` | istifadəçi | — | `SosCall` (`status: "closed"`, `cancelled: true`) |
| PATCH | `/calls/:id` | dispetçer (sahibi) | `{ status?, outcome?, refusal?, manualReason?, location?, provider?, service?, hospitalId?, ambulanceId?, redFlag?, levelReason?, confirmLevel? }` — `status: "hosp-selected"` üçün `hospitalId` məcburidir; `status: "closed"` üçün `outcome`; `outcome: refused \| doctor-refused` üçün `refusal: { byName (məcburi), byPhone, note }` (`refused` yalnız ekipaj çatmamış, `doctor-refused` yalnız yerində → əks halda `409`); `location: { lat?, lng?, label?, address?: { districtId, street, building, block, floor, apt, landmark } }` — dispetçer ünvan axtarışından yer seçir, xəritəyə basır və ya ünvanı düzəldir (server `address`-i köhnəsi ilə birləşdirir, `location` mətnini yığır, ETA-nı yenidən hesablayır; event "Ünvan dəyişdirildi: {address}" və ya "Hadisə yeri dəqiqləşdirildi"); xidmət ərazisindən kənar → `400`. `details: { name?, age?, gender?, birthDate?, callerName?, callerPhone? }` — xəstə / çağıran məlumatının düzəlişi (imtina vərəqəsindən; event "Məlumat düzəldildi: {fields}"). `manualReason` — dispetçer `status: closed` + `outcome: done \| hospitalized` göndərirsə məcburi (əl ilə bağlama, `400`); `status: "arrived"` yalnız `hosp-request`-dən (icazə verilmədi). `waitCrew: true \| false` — "Ekipaj gözləyir" siyahısı (`waitingCrew: { at, by } \| null`); `status: on-way \| closed` olanda server `waitingCrew`-u özü silir | `SosCall`; başqa dispetçerin çağırışı → `403` |
| POST | `/calls/:id/notes` | dispetçer, müdir | `{ text }` | `SosCall` (daxili qeyd əlavə olunur; vətəndaşa getmir) |
| POST | `/calls/:id/messages` | hər ikisi | `{ text?, voice?: { url, seconds } }` (səs əvvəlcə `/uploads`-a yüklənir) | `SosCall` |
| POST | `/calls/:id/family-replies` | ailə üzvü | `{ memberId, reply }` | `SosCall` |

**Serverin görməli olduğu işlər** (frontend bunları özü etmir, yalnız nəticəni göstərir):

- `POST /calls`: `id`, `protocol`, `createdAt`, `source: "app"`, `status: "pending"` təyin etmək (tətbiq dispetçerlərinin növbəsinə düşür); triaj dərəcəsini (`redFlag` — Qırmızı / Sadə, `reason`, `summary`) hesablamaq; **seçilmiş xidmət növünün** ən yaxın boş ekipajını və `eta`-nı seçmək; təcili olmayan xidmətdə (`doctor`, `transport`) şikayət ağırdırsa (sinə ağrısı, nəfəs darlığı, qanaxma, boğulma) `summary`-də dispetçeri xəbərdar etmək; `medical` obyektini profildən doldurmaq; `shareMedical: false` olduqda tibbi məlumatı nə triage-də, nə `condition`-da istifadə etməmək; `events`-ə `created` yazmaq; istifadəçiyə və qəbul etmiş ailə üzvlərinə bildiriş göndərmək.
- `PATCH /calls/:id`: hər dəyişiklik üçün `events`-ə qeyd əlavə etmək (status dəyişəndə `type` = yeni status; ambulans dəyişəndə `assigned`; digərləri `update`), `actor` = dispetçerin adı; ambulans dəyişəndə `eta`-nı yeniləmək; status dəyişəndə istifadəçiyə bildiriş yaratmaq. Statistika `created → on-way → arrived → closed` hadisələrinin vaxtlarından hesablanır.
- Hər status dəyişikliyində istifadəçiyə bildiriş (`title` = statusun adı) və **təcili əlaqələrinə** (`FamilyLink.call` yenilənir, `family` kanalı) xəbər göndərmək — yaxınları da xəstəxana seçimini və daşınmanı görür.
- Ekipaj planşeti (`/ekipaj`, v0.22): `arrived`, `hosp-request`, `transporting`, `closed { outcome: "done" | "hospitalized" }` addımlarını həkim planşetdən göndərir; dispetçer `hosp-selected` (icazə + xəstəxana) və ya `arrived` (icazə vermədi) verir. Ətraflı: aşağıda **Ekipaj planşeti**. Planşetə qoşulmamış maşınlar üçün demo rejimdə bu addımları `crewSimMs` simulyasiya edir.
- `POST /calls/:id/cancel`: yalnız çağırışın sahibi və yalnız `pending` / `accepted` / `on-way` mərhələsində (əks halda `409`); `status: "closed"`, `cancelled: true` qoymaq, `events`-ə `cancelled` yazmaq, dispetçerə real-time bildirmək.
- **Triaj (dərəcə: Qırmızı / Sadə — bal yoxdur):** server `POST /calls`-da qaydalara görə `redFlag` = `suggestedRedFlag` və `triageFlags` hesablayır, `levelConfirmed: false` qoyur. Qırmızı: çağırış növü (`Reason.redFlag`) qırmızıdır və ya qeyddə təhlükə sözü var. Qaydaların formatı `src/core/data/triageRules.js`-dəki kimidir (versiya, qırmızı növlər, təhlükə sözləri) — real qaydaları tibbi ekspert təsdiqləməlidir və `approvedBy` doldurulmalıdır.
  - `PATCH { confirmLevel: true }` → `levelConfirmed: true`, `events`-ə `level` ("Dərəcə təsdiqləndi: {level}").
  - `PATCH { redFlag, levelReason }` → `levelReason` **məcburidir** (yoxsa `400`); `levelConfirmed: true`, `events`-ə `level` ("Dərəcə dəyişdirildi: {from} → {to}. Səbəb: {reason}").
  - `PATCH { status: "on-way" }` təsdiqlənməmiş dərəcəni avtomatik təsdiqlənmiş sayır (hadisə jurnalına yazılır).
  - Qırmızı çağırış dispetçer növbəsində ən üstdə yanıb-sönür və ekipaj göndərilənə qədər səs siqnalı təkrarlanır (`alarmRepeatSeconds`).
  - v0.22: dispetçer panelindən triaj bloku (təsdiqlə / dəyiş) çıxarıldı — dərəcəni çağırış növü təyin edir. `confirmLevel` / `redFlag` + `levelReason` server tərəfdə qala bilər, frontend hazırda göndərmir.
- `PATCH /calls/:id` ilə `provider` dəyişəndə köhnə `service` yeni tipdə yoxdursa, `ambulance`-a qaytarmaq.
- `POST /calls/:id/messages`: `from` sahəsini tokendəki rola görə təyin etmək; dispetçer yazanda istifadəçiyə bildiriş yaratmaq. İstifadəçinin mesajı (mətn və ya səs — məs. yolu izah etmək) dispetçerə və təyin olunmuş ekipajın planşetinə çatdırılmalıdır.

### Ekipaj planşeti (`role: crew`, v0.22)
Təcili yardım maşınındakı planşet — `/ekipaj` ünvanı. Bir hesab = bir maşın (həkim dəyişsə də hesab eyni qalır).

- **Giriş:** `POST /auth/login { identifier: "TTY-07", password, role: "crew" }` → `{ token, user: { id, role: "crew", unitId: "TTY-07", name, provider, service } }`. SMS kodu yoxdur (planşet maşında qalır). Planşet şifrəsini admin verir — backend-də ekipaj hesabları admin panelindən idarə olunmalıdır (frontend-də bu ekran hələ yoxdur, növbəti addım).
  - Səhv kod / şifrə → `401` "Ekipaj kodu və ya şifrə yanlışdır."; maşın xətdə deyil (təmir, texniki baxış) → `403`.
- **GET `/calls`:** yalnız bu maşına göndərilmiş çağırışlar (`on-way`, `arrived`, `hosp-request`, `hosp-selected`, `transporting`) və son 24 saatda bağladıqları. Real-time: `calls` kanalı yalnız bu çağırışları göndərməlidir.
- **PATCH `/calls/:id`:** yalnız `{ status, outcome? }`, yalnız öz maşınının çağırışı (əks halda `403`) və yalnız bu keçidlər (əks halda `409`):

| İndiki status | Planşetdəki düymə | Göndərilən |
| --- | --- | --- |
| `on-way` | Çatdıq | `{ status: "arrived" }` |
| `arrived` | Yerində yardım göstərildi — bağla | `{ status: "closed", outcome: "done" }` |
| `arrived` | Xəstəxanaya aparmaq lazımdır — icazə istə | `{ status: "hosp-request" }` |
| `hosp-selected` | Xəstəxanaya aparırıq | `{ status: "transporting" }` |
| `transporting` | Xəstəxanaya təhvil verdim — bağla | `{ status: "closed", outcome: "hospitalized" }` |

  `hosp-request`-də planşet gözləyir: dispetçer xəstəxana seçir (`hosp-selected`, `hospitalId`) və ya icazə vermir (`arrived` + `events`-də `hosp-denied`). `actor` = maşının kodu. İmtina (`refused` / `doctor-refused`) hələlik dispetçerdə qalır.
- Planşet göstərir: xəstə (ad, yaş, cins), çağırış növü və dərəcə, tam ünvan (blok / mərtəbə / mənzil / bələdçi, "Ünvana əlavə"), xəstənin telefonu (`tel:` link), qeyd, dispetçerin qeydləri, tibbi məlumat (`shareMedical` olsa), xəritə (maşın → xəstə → xəstəxana), vaxt xətti. Yeni çağırış gələndə səs siqnalı.
- **Gələcək (backend):** maşının GPS yeri (`POST /crew/location { lat, lng }` hər 10–15 san.) — indi mövqeyi server hesablayır; planşetdən mesaj yazmaq.

### Zəng paneli (103 telefoniyası) və komanda
| Metod | Yol | Kim | Göndərilən | Qaytarılan |
| --- | --- | --- | --- | --- |
| GET | `/phone/calls` | dispetçer, müdir | — | `PhoneCall[]` — dispetçerə öz zəngləri + çalanlar; müdirə komandanın hamısı |
| POST | `/phone/calls/:id/answer` | zəng dispetçeri | — | `PhoneCall` (`ringing → active`, yazı başlayır, `presence: busy`) |
| POST | `/phone/calls/:id/hold` | dispetçer | `{ held: true \| false }` | `PhoneCall` |
| POST | `/phone/calls/:id/end` | dispetçer | — | `PhoneCall` (`ended`, `seconds`) |
| POST | `/phone/calls` | dispetçer | `{ number, callId? }` — geri zəng. `callId` yoxdursa, server nömrənin **açıq** çağırışını tapıb ona bağlayır (yeni protokol yaranmır) | `PhoneCall` (`dialing → active`) |
| POST | `/phone/calls/:id/reject` | zəng dispetçeri | — | `{ phoneCall, forwardedTo }` — "Rədd et": zəng növbədə başqa hazır zəng dispetçerinə keçir (`rejectedBy[]`); hazır dispetçer yoxdursa `409` |
| POST | `/phone/calls/:id/outcome` | dispetçer | `{ outcome: "info" \| "repeat" \| "false" \| "silent", callId? }` | `PhoneCall` — çağırış yaranmayan zəngin nəticəsi; `repeat` → `callId` (açıq çağırış) məcburidir, çağırışa "Təkrar zəng" hadisəsi yazılır |
| PUT | `/staff/me/presence` | dispetçer, müdir | `{ presence: "ready" \| "busy" \| "break" }` | `{ presence }` |
| GET | `/team` | müdir | — | `TeamMember[]` (adminin bu müdirə bağladığı dispetçerlər; `desk`, `pendingDesk`) |
| PUT | `/team/:id/desk` | müdir | `{ desk: "phone" \| "app" }` | `TeamMember` — masanı müdir seçir (admin yox). Dispetçerin açıq çağırışı və ya aktiv zəngi varsa `pendingDesk` qoyulur, iş bitəndə server `desk`-i özü dəyişir. Hər dəfə `staff` kanalı ilə dispetçerə `staff.updated` göndərilir (tab dərhal dəyişir), audit jurnalına yazılır. Başqa müdirin dispetçeri → `403` |
| GET | `/geo/search?q=` | dispetçer, istifadəçi | — | `Place[]` — `{ id, kind: "street" \| "place" \| "district", label, street, building, districtId, district, lat, lng }`. Ünvan axtarışı (küçə + ev nömrəsi, metro, meydan, rayon); server xəritə xidmətinə (Google Places, OSM Nominatim və s.) yönləndirir. Demo: `core/data/places.js` |

- Real telefoniya (SIP / WebRTC, məs. Asterisk) backend-ə qoşulur: zəng gələndə server `phone` kanalı ilə `phone.updated` (`state: "ringing"`) göndərir, növbəni yalnız `presence: "ready"` olan zəng dispetçerlərinə paylayır. 45 saniyəyə cavab verilməsə `missed`.
- Zəng gələndə server nömrəni tətbiq istifadəçiləri ilə tutuşdurur (`registered`), nömrənin açıq çağırışını (`repeat`) və son 30 günün tarixçəsini (`history`) qaytarır.
- **Protokol qaydası:** protokol hadisəyə verilir, nömrəyə yox. Nömrənin açıq çağırışı varsa — təkrar zəng (eyni protokol). Çağırış bağlanıbsa (məs. bir həftə əvvəl) — yeni hadisə, yeni protokol; köhnəsi yalnız tarixçədə görünür.
- Cavab verilən, amma çağırış yaranmayan zəngin nəticəsi dispetçerdən istənilir (`/outcome`), ona görə zəng yazılarında hər zəngdə ya protokol, ya nəticə olur.
- Yazı faylını müdir "Zəng yazıları" bölməsindən dinləyir — `GET /phone/calls/:id/recording` (audio) əlavə ediləcək.
- **Admin və masa:** `PATCH /admin/staff/:id` artıq `desk` qəbul etmir (yalnız `name`, `phone`, `managerId`); yeni dispetçer (`/admin/staff`) `desk: "phone"` ilə yaranır.
- **Rollar və tablar:** dispetçerdə yalnız `desk`-ə uyğun tab açıqdır (Zənglər və ya Tətbiq), Xəritə və Hesabatlar kilidlidir. Müdirin sol menyusu: Ümumi ekran, Xəritə, Komanda, Zəng yazıları, Briqadalar, Xəstəxanalar, Hesabatlar. Server də bu qaydanı yoxlamalıdır (məs. tətbiq dispetçeri `/calls/phone`-a `403`).

### Dərmanlar, bildirişlər
| Metod | Yol | Göndərilən | Qaytarılan |
| --- | --- | --- | --- |
| GET | `/pharmacies` | — | `Pharmacy[]` — `{ id, name, address, distance, eta, hours: { open, close } \| null (24 saat), lat, lng }`, istifadəçinin məkanına görə |
| GET | `/medications` | — | `Medication[]` |
| POST | `/medications` | `{ name, dose, times, amounts, meal, days, start, end }` | `Medication` |
| PATCH | `/medications/:id` | `{ end?, start?, … }` — müddəti uzatmaq, yenidən başlatmaq | `Medication` |
| DELETE | `/medications/:id` | — | `{ ok: true }` |

**Dərman xatırlatmaları (server):** hər `times` saatında, yalnız `days` və `start…end` aralığındakı günlərdə push / bildiriş göndərilir: `"{name}, {dose}, {meal}. Saat {time}."`. `end`-dən bir gün əvvəl `"Müalicə bitir"` bildirişi. `end` keçəndən sonra xatırlatma dayanır (dərman silinmir — "Bitmiş" kimi göstərilir).
| GET | `/intakes` | — | `Intake[]` (ən azı son 7 gün) |
| PUT | `/intakes` | `{ medId, date, time, status }` | `Intake` (eyni `medId` + `date` + `time` üçün əvəz edir) |
| GET | `/notifications` | — | `Notification[]` (yenidən köhnəyə) |
| POST | `/notifications/read` | — | `{ ok: true }` |

## Real-time (WebSocket)

Qoşulma: `VITE_WS_URL?token=<token>`. Server JSON mesajlar göndərir, frontend heç nə göndərmir.

```jsonc
{ "channel": "calls",         "type": "call.upserted",        "call": { …SosCall } }
{ "channel": "notifications", "type": "notification.created", "notification": { …Notification } }
{ "channel": "family",        "type": "link.updated",         "link": { …FamilyLink, "call": { … } | null } }
{ "channel": "phone",         "type": "phone.updated",        "phoneCall": { …PhoneCall } }
{ "channel": "staff",         "type": "staff.updated",        "member": { …TeamMember } }   // müdir masanı dəyişəndə (desk / pendingDesk) — dispetçerin tabı dərhal dəyişir
{ "channel": "reasons",       "type": "reason.upserted",      "reason": { …Reason } }       // müdir çağırış növünü əlavə edəndə / dəyişəndə — bütün dispetçer və müdirlərə
{ "channel": "units",         "type": "unit.updated",         "ambulance": { …Ambulance, "activeCall": { … } | null } }   // tövsiyə: ekipajın boş/dolu vəziyyəti (dispetçer başqasının çağırışını almır)
```

- `calls`: çağırış yarananda və hər dəyişəndə **tam obyekt** göndərilir. Müdirə hamısı; dispetçerə öz çağırışları və öz masasının `pending` çağırışları (başqası qəbul edəndə də göndərilir ki, növbədən çıxsın); istifadəçiyə yalnız özününkülər.
- Bağlantı qopanda frontend 3 saniyədən bir yenidən qoşulur.

## İstəyə bağlı

- `GET /stats`: dispetçer statistikası hazırda frontend-də `/calls` cavabından hesablanır (`core/utils/stats.js`, son 24 saat). Çağırış sayı artanda server eyni formanı qaytaran endpoint verə bilər.
- Fayl və səs yükləmə: hazırda səs qeydi brauzerdə yazılır və `voice.url` / mesajın `url` sahəsi yalnız həmin brauzerdə işləyən müvəqqəti (`blob:`) ünvandır; şəkil və fayl üçün yalnız ad göndərilir. Real sistemdə `multipart` yükləmə endpoint-i lazımdır: frontend faylı yükləyib qayıdan daimi URL-i bu sahələrə yazacaq.
- Push bildirişlər: `public/sw.js` `push` hadisəsini qəbul edir (`{ title, body, tag, url }` JSON). Backend Web Push (VAPID) qoşanda frontend-ə yalnız abunə endpoint-i (`POST /push/subscriptions`) əlavə ediləcək.
- SOS geri sayımı ayarı (söndürülüb / 5 / 10 / 15 / 30 saniyə) hər cihazda lokal saxlanılır, serverə göndərilmir.
