# RTTTYM — Məlumat müqaviləsi (Java backend üçün)

> Bu sənəd `docs/openapi.yaml` ilə birlikdə avtomatik yaradılıb. Sahələr frontendin indi göndərdiyi və gözlədiyi JSON-dan götürülüb (demo serverin real cavabları ilə yoxlanılıb). Endpoint-lərin iş qaydaları (kim nəyi görür, server nəyi hesablayır) `docs/API.md`-dədir.

## Bu sənəd nədir

Frontend ilə backend bir-biri ilə JSON ilə danışır. Hər bölmə bir **Java class**-dır: cədvəldə sahənin adı, JSON tipi, Java tipi, məcburi olub-olmaması və null ola bilməsi var. Adlar hər iki tərəfdə **eyni** olmalıdır, əks halda məlumat itir.

- **Modellər** — serverin qaytardığı obyektlər (`User`, `SosCall`, `Hospital`...).
- **Sorğu DTO-ları** — frontendin göndərdiyi JSON (`LoginRequest`, `CallCreateRequest`...).
- **Cavab wrapper-ləri** — `{ token, user }` kimi qısa cavablar.
- **Endpoint-lər** — hansı ünvana hansı DTO gedir, nə qayıdır.

`openapi.yaml` faylından Spring Boot-da class-ları avtomatik yaratmaq olar (məs. `openapi-generator` → `spring` generatoru, `modelPackage`), və ya class-ları bu cədvəllərə baxıb əl ilə yazmaq olar.

## Ümumi qaydalar

| Qayda | Dəyər |
| --- | --- |
| Format | JSON, UTF-8. Sorğuda `Content-Type: application/json` |
| Baza ünvan | `VITE_API_URL`, məs. `https://api.example.az/api/v1` |
| Avtorizasiya | `Authorization: Bearer <token>` (token `POST /auth/login` cavabındadır). `401` → frontend login ekranına qayıdır |
| Adlar | `camelCase` (`createdAt`, `ambulanceId`). Java sahə adları ilə eyni yazın |
| ID-lər | həmişə **string** (`"sos-172"`, `"TTY-07"`), rəqəm deyil |
| Tarix-saat | ISO 8601: `"2026-11-26T19:32:46.790Z"` → `OffsetDateTime` / `Instant`. Jackson-da `WRITE_DATES_AS_TIMESTAMPS=false` |
| Gün | `"2026-11-26"` → `LocalDate` (dərmanlar) |
| Reyestr tarixi | `"14.03.1995"` (dd.MM.yyyy) — hazırda **mətn** kimi göndərilir və göstərilir (`birthDate`, tibbi qeydin `date`-i) |
| Saat | `"08:00"` (HH:mm) |
| Enum-lar | kiçik hərflə, bəzisi defislə: `"on-way"`, `"doctor-refused"`. Java-da `ON_WAY` + `@JsonValue` (aşağıda nümunə) |
| null | "null: bəli" olan sahə JSON-da `null` ola bilər. Frontend `null` ilə sahənin olmamasını eyni qəbul edir, amma ən təhlükəsizi sahəni həmişə göndərməkdir (`null` olsa da) |
| Xəta | `4xx/5xx` + [ApiError](#apierror): `{ "message": "...", "code": "..." }`. `message` istifadəçiyə olduğu kimi göstərilir |
| Şablon mətnlər | Server mətnləri (`events[].text`, bildirişin `title`/`body`) Azərbaycanca **şablondur**: `"{unit} yola salındı"` + `params: { "unit": "TTY-07" }`. Frontend tərcümə edib doldurur |
| Koordinat | `lat`, `lng` (WGS84). Köhnə `x`, `y` sahələrini göndərməyin |

### Rollar və "User" class-ı

Bir hesab class-ı var: **User**. `role` dörd dəyər alır: `user` (vətəndaş), `dispatcher`, `manager`, `admin`.

- **Vətəndaşın** yaşı, qan qrupu, allergiyaları, xəstəlikləri `User`-də deyil, ayrıca **[Profile](#profile)** class-ındadır (1 vətəndaş = 1 profil, `Profile.userId = User.id`). Səbəb: tibbi məlumat həssasdır, ayrıca saxlanılır və yalnız vətəndaşın icazəsi ilə (`shareMedical`) çağırışa gedir.
- **İşçinin** əlavə sahələri (`login` — xidməti ID, `desk`, `managerId`, `presence`, `mustChangePassword`) `User`-də var, vətəndaşda isə `null`-dur. Admin panelindəki tam forması **[Staff](#staff)**, müdirin komandasında **[TeamMember](#teammember)**-dir.
- Bazada belə saxlamaq olar: `users` cədvəli (bütün rollar, işçi sahələri nullable) + `profiles` cədvəli (yalnız vətəndaş). JSON forması dəyişməsə, daxili quruluşu backend özü seçir.

### Java nümunəsi

```java
public enum Role {
  USER("user"),
  DISPATCHER("dispatcher"),
  MANAGER("manager"),
  ADMIN("admin"),
  CREW("crew");

  private final String json;
  Role(String json) { this.json = json; }

  @JsonValue            // JSON-da "user" kimi yazılır və oxunur
  public String json() { return json; }
}

// Sessiya istifadəçisi (giriş cavabında `user`). Vətəndaşın yaşı, xəstəlikləri və s. burada deyil, `Profile`-dadır. İşçi sahələri (`login`, `desk`...) yalnız işçidə doludur, vətəndaşda yoxdur və ya null-dur.
public class User {
  private String id;  // Unikal ID (məs. "u-1", "d-1", "mgr-1", "adm-1")
  private Role role;  // Rol: hansı panelin açılacağını təyin edir
  private String name;  // Ad və soyad
  private String phone;  // Telefon (+994 50 555 12 34)
  private String login;  // Yalnız işçi: xidməti ID (DSP-0103, MDR-0001, ADM-0001)
  private Role rank;  // Yalnız işçi: hazırda role ilə eynidir (köhnə sahə)
  private Desk desk;  // Yalnız dispetçer: masası; müdir və admin üçün null
  private Desk pendingDesk;  // Yalnız dispetçer: müdirin seçdiyi yeni masa, açıq işi bitəndən sonra keçəcək
  private String managerId;  // Yalnız dispetçer: bağlı olduğu müdirin ID-si
  private Presence presence;  // Yalnız işçi
  private Boolean mustChangePassword;  // Yalnız işçi: true → tətbiqə buraxılmır, əvvəl şifrəni dəyişməlidir
  private String unitId;  // Yalnız ekipaj (role = crew): maşının ID-si (TTY-07). Ekipaj yalnız ambulanceId = unitId olan çağırışları görür
  // getter / setter (və ya Lombok @Data)
}
```

Bütün enum-lar eyni qayda ilə yazılır. Tarix üçün `jackson-datatype-jsr310` modulu lazımdır (Spring Boot-da hazırdır).

## Enum-lar

### Enum: Role

Hesabın rolu. Vətəndaş "user"-dir.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"user"` | `USER` | vətəndaş (mobil tətbiq) |
| `"dispatcher"` | `DISPATCHER` | dispetçer |
| `"manager"` | `MANAGER` | müdir (baş tibb bacısı) |
| `"admin"` | `ADMIN` | admin |
| `"crew"` | `CREW` | ekipaj planşeti (təcili yardım maşını) |

### Enum: LoginRole

Giriş ekranında seçilən rol. "dispatcher" həm dispetçer, həm müdir hesabını qəbul edir.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"user"` | `USER` | vətəndaş |
| `"dispatcher"` | `DISPATCHER` | dispetçer və ya müdir |
| `"admin"` | `ADMIN` | admin |
| `"crew"` | `CREW` | ekipaj (/ekipaj): identifier = maşının kodu, məs. TTY-07 |

### Enum: LoginDesk

Dispetçer girişində seçilən masa (/dispetcer: Tətbiq · Zəng · Müdir). Hesabla uyğun gəlməlidir, əks halda 403.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"app"` | `APP` | "Tətbiq" — dispetçerin masası app olmalıdır |
| `"phone"` | `PHONE` | "Zəng" — dispetçerin masası phone olmalıdır |
| `"manager"` | `MANAGER` | "Müdir" — yalnız müdir hesabı |

### Enum: Desk

Dispetçerin masası (açıq tab). Müdir təyin edir.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"phone"` | `PHONE` | 103 zəngləri ("Zənglər") |
| `"app"` | `APP` | mobil tətbiqdən SOS ("Tətbiq") |

### Enum: Presence

İşçinin iş vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"ready"` | `READY` | hazır |
| `"busy"` | `BUSY` | məşğul |
| `"break"` | `BREAK` | fasilə |
| `"offline"` | `OFFLINE` | xətdə deyil |

### Enum: StaffStatus

İşçi hesabının vəziyyəti. Hesabı yalnız admin yaradır, müraciət yoxdur.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"invited"` | `INVITED` | yaradılıb, ilk girişdə şifrəni dəyişməlidir |
| `"active"` | `ACTIVE` | aktiv |
| `"blocked"` | `BLOCKED` | bloklanıb (silinmir) |

### Enum: CallStatus

Çağırışın iş axını addımı. Bağlanmış çağırışın nəticəsi `outcome`-dadır.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"pending"` | `PENDING` | Gözləmədə — tətbiqdən gəlib, heç kim qəbul etməyib |
| `"accepted"` | `ACCEPTED` | Qəbul edildi — dispetçer götürüb, ekipaj hələ göndərilməyib |
| `"on-way"` | `ON_WAY` | Ekipaj yola salınıb (dispetçer panelində "İcrada") |
| `"arrived"` | `ARRIVED` | Ekipaj yerə çatıb — həkimin planşeti və ya GPS qeyd edir (dispetçer panelində "İcrada") |
| `"hosp-request"` | `HOSP_REQUEST` | Həkim hospitalizasiya icazəsi istəyir — dispetçerin təsdiqini gözləyir ("İcazə") |
| `"hosp-selected"` | `HOSP_SELECTED` | Dispetçer icazə verib, xəstəxana seçilib ("İcrada") |
| `"transporting"` | `TRANSPORTING` | Xəstə xəstəxanaya aparılır ("İcrada") |
| `"closed"` | `CLOSED` | Bağlanıb |

### Enum: CallOutcome

Bağlanmış çağırışın nəticəsi (yalnız status = closed).

| JSON | Java | Mənası |
| --- | --- | --- |
| `"done"` | `DONE` | Tamamlandı — yerində yardım |
| `"hospitalized"` | `HOSPITALIZED` | Xəstəxanaya təhvil verildi |
| `"refused"` | `REFUSED` | Xəstə imtina etdi (ekipaj çatmamış) |
| `"doctor-refused"` | `DOCTOR_REFUSED` | Həkimə imtina (ekipaj yerində) |

### Enum: CallSource

Çağırış haradan gəlib.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"app"` | `APP` | mobil tətbiq (SOS) |
| `"phone"` | `PHONE` | 103 zəngi (dispetçerin vərəqəsi) |

### Enum: Provider

Briqada tipi.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"government"` | `GOVERNMENT` | dövlət |
| `"private"` | `PRIVATE` | özəl |

### Enum: ServiceType

Xidmət növü. government: ambulance, moto, air, disaster; private: ambulance, doctor, transport.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"ambulance"` | `AMBULANCE` | Ambulans |
| `"moto"` | `MOTO` | Moto-Tibb Briqadası |
| `"air"` | `AIR` | Hava Təcili Tibbi Yardımı |
| `"disaster"` | `DISASTER` | Fövqəladə Tibbi Briqada |
| `"doctor"` | `DOCTOR` | Evə həkim çağırışı (təcili deyil) |
| `"transport"` | `TRANSPORT` | Tibbi nəqliyyat (təcili deyil) |

### Enum: Gender

Cins.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"male"` | `MALE` | kişi |
| `"female"` | `FEMALE` | qadın |

### Enum: Relation

"Başqası üçün" çağırışda vətəndaşın xəstəyə kim olduğu.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"relative"` | `RELATIVE` | qohum |
| `"neighbor"` | `NEIGHBOR` | qonşu |
| `"passerby"` | `PASSERBY` | yoldan keçən |
| `"other"` | `OTHER` | digər |

### Enum: PatientType

Evə həkim çağırışında xəstə.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"adult"` | `ADULT` | böyük |
| `"child"` | `CHILD` | uşaq |

### Enum: Specialty

Evə həkim ixtisası.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"therapist"` | `THERAPIST` | terapevt |
| `"pediatrician"` | `PEDIATRICIAN` | pediatr |
| `"cardiologist"` | `CARDIOLOGIST` | kardioloq |
| `"neurologist"` | `NEUROLOGIST` | nevroloq |
| `"ent"` | `ENT` | LOR |
| `"traumatologist"` | `TRAUMATOLOGIST` | travmatoloq |
| `"auto"` | `AUTO` | klinika seçsin |

### Enum: EmergencyStatus

Xəstəxananın təcili qəbulu.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"open"` | `OPEN` | açıq |
| `"limited"` | `LIMITED` | məhdud |
| `"closed"` | `CLOSED` | bağlı |

### Enum: AmbulanceStatus

Ekipajın texniki vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"available"` | `AVAILABLE` | xətdə |
| `"service"` | `SERVICE` | texniki baxışda (təklif olunmur) |

### Enum: PhoneDirection

Zəngin istiqaməti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"in"` | `IN` | gələn |
| `"out"` | `OUT` | geri zəng |

### Enum: PhoneState

Telefon zənginin vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"ringing"` | `RINGING` | çalır |
| `"dialing"` | `DIALING` | yığılır |
| `"active"` | `ACTIVE` | danışıq |
| `"held"` | `HELD` | gözləmədə |
| `"ended"` | `ENDED` | bitib |
| `"missed"` | `MISSED` | buraxılıb (45 san.) |

### Enum: PhoneOutcome

Çağırış yaranmayan zəngin nəticəsi.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"info"` | `INFO` | məlumat |
| `"repeat"` | `REPEAT` | təkrar zəng (açıq çağırışa bağlanır) |
| `"false"` | `FALSE` | yalan çağırış |
| `"silent"` | `SILENT` | səssiz zəng |

### Enum: MessageFrom

Yazışmada kim yazıb.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"user"` | `USER` | vətəndaş |
| `"dispatcher"` | `DISPATCHER` | dispetçer |

### Enum: NoteRole

Daxili qeydi kim yazıb.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"dispatcher"` | `DISPATCHER` | dispetçer |
| `"manager"` | `MANAGER` | müdir |

### Enum: EventType

Çağırışın vaxt xəttindəki hadisə. Status dəyişəndə type = yeni status.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"created"` | `CREATED` | yarandı |
| `"accepted"` | `ACCEPTED` |  |
| `"assigned"` | `ASSIGNED` | ekipaj təyin edildi |
| `"on-way"` | `ON_WAY` |  |
| `"arrived"` | `ARRIVED` |  |
| `"hosp-request"` | `HOSP_REQUEST` |  |
| `"hosp-denied"` | `HOSP_DENIED` | dispetçer icazə vermədi |
| `"hosp-selected"` | `HOSP_SELECTED` |  |
| `"transporting"` | `TRANSPORTING` |  |
| `"closed"` | `CLOSED` |  |
| `"cancelled"` | `CANCELLED` | vətəndaş ləğv etdi |
| `"transfer"` | `TRANSFER` | başqa dispetçerə ötürüldü |
| `"level"` | `LEVEL` | dərəcə (Qırmızı / Sadə) təsdiqləndi / dəyişdi |
| `"update"` | `UPDATE` | digər dəyişiklik (ünvan, məlumat, gözləmə siyahısı) |

### Enum: FamilyStatus

Ailə dəvətinin vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"pending"` | `PENDING` | dəvət göndərilib |
| `"accepted"` | `ACCEPTED` | qəbul edilib |

### Enum: FamilyLinkStatus

Başqasının koduna müraciətin vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"requested"` | `REQUESTED` | müraciət göndərilib |
| `"accepted"` | `ACCEPTED` | təsdiqlənib |

### Enum: NotificationType

Bildirişin növü.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"sos"` | `SOS` | çağırış statusu |
| `"family"` | `FAMILY` | ailə |
| `"medication"` | `MEDICATION` | dərman |
| `"message"` | `MESSAGE` | dispetçerdən mesaj |

### Enum: Meal

Dərmanın yeməklə əlaqəsi.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"before"` | `BEFORE` | yeməkdən əvvəl |
| `"after"` | `AFTER` | yeməkdən sonra |
| `"any"` | `ANY` | fərqi yoxdur |

### Enum: IntakeStatus

Dozanın qəbulu.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"taken"` | `TAKEN` | qəbul edildi |
| `"skipped"` | `SKIPPED` | buraxıldı |

### Enum: PlaceKind

Ünvan axtarışının nəticə növü.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"street"` | `STREET` | küçə (+ ev nömrəsi) |
| `"place"` | `PLACE` | metro, meydan və s. |
| `"district"` | `DISTRICT` | rayon |

### Enum: DistrictId

Bakı rayonları.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"binagadi"` | `BINAGADI` |  |
| `"xatai"` | `XATAI` |  |
| `"xazar"` | `XAZAR` |  |
| `"qaradag"` | `QARADAG` |  |
| `"narimanov"` | `NARIMANOV` |  |
| `"nasimi"` | `NASIMI` |  |
| `"nizami"` | `NIZAMI` |  |
| `"pirallahi"` | `PIRALLAHI` |  |
| `"sabunchu"` | `SABUNCHU` |  |
| `"sabail"` | `SABAIL` |  |
| `"suraxani"` | `SURAXANI` |  |
| `"yasamal"` | `YASAMAL` |  |

### Enum: SymptomId

Sabit çağırış növlərinin id-ləri (ilk 18-i vətəndaş tətbiqində, hamısı zəng vərəqəsində). Müdir yeni növ əlavə edəndə server yeni id verir (`rsn-…`), ona görə `symptomId` sahələri Java-da **String**-dir; aktual siyahı `GET /reasons`-dan gəlir ([Reason](#reason)).

| JSON | Java | Mənası |
| --- | --- | --- |
| `"chest"` | `CHEST` | Sinə ağrısı |
| `"breath"` | `BREATH` | Nəfəs darlığı |
| `"bleeding"` | `BLEEDING` | Güclü qanaxma |
| `"injury"` | `INJURY` | Travma, yıxılma |
| `"infarct"` | `INFARCT` | İnfarkt |
| `"stroke"` | `STROKE` | İnsult |
| `"heartpain"` | `HEARTPAIN` | Ürək ağrısı |
| `"burn"` | `BURN` | Yanıq |
| `"choking"` | `CHOKING` | Boğulma |
| `"seizure"` | `SEIZURE` | Qıcolma |
| `"fever"` | `FEVER` | Temperatur |
| `"childbirth"` | `CHILDBIRTH` | Doğuş |
| `"pregnancy"` | `PREGNANCY` | Hamiləlik patologiyası |
| `"pressure"` | `PRESSURE` | Arterial təzyiq |
| `"car"` | `CAR` | Avtoqəza |
| `"pedestrian"` | `PEDESTRIAN` | Piyada vurma |
| `"co"` | `CO` | Dəm qazı |
| `"other"` | `OTHER` | Digər |
| `"allergy"` | `ALLERGY` | Allergiya |
| `"nosebleed"` | `NOSEBLEED` | Burun qanaxması |
| `"foreign"` | `FOREIGN` | Yad cisim |
| `"febrile"` | `FEBRILE` | Febril qıcolma |
| `"heatstroke"` | `HEATSTROKE` | Gün vurma |
| `"animal"` | `ANIMAL` | Heyvan dişləməsi |
| `"insect"` | `INSECT` | Həşərat sancması |
| `"snake"` | `SNAKE` | İlan sancması |
| `"poison"` | `POISON` | Zəhərlənmə |
| `"abdominal"` | `ABDOMINAL` | Qarın ağrısı |
| `"fracture"` | `FRACTURE` | Sınıq |
| `"headache"` | `HEADACHE` | Baş ağrısı |

### Enum: VerifyMethod

Şəxsiyyət təsdiqi üsulu.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"sima"` | `SIMA` | SİMA |
| `"id"` | `ID` | FİN + vəsiqə seriyası |

### Enum: SimaPurpose

SİMA sorğusunun məqsədi.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"login"` | `LOGIN` | giriş |
| `"register"` | `REGISTER` | qeydiyyat |

### Enum: SimaStatus

SİMA sorğusunun vəziyyəti.

| JSON | Java | Mənası |
| --- | --- | --- |
| `"pending"` | `PENDING` | gözləyir |
| `"expired"` | `EXPIRED` | vaxtı keçdi |
| `"rejected"` | `REJECTED` | rədd edildi |
| `"approved"` | `APPROVED` | təsdiqləndi |

## Modellər (serverin qaytardığı class-lar)

### User

Sessiya istifadəçisi (giriş cavabında `user`). Vətəndaşın yaşı, xəstəlikləri və s. burada deyil, `Profile`-dadır. İşçi sahələri (`login`, `desk`...) yalnız işçidə doludur, vətəndaşda yoxdur və ya null-dur.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — | Unikal ID (məs. "u-1", "d-1", "mgr-1", "adm-1") |
| `role` | enum [Role](#enum-role) | `Role` | bəli | — | Rol: hansı panelin açılacağını təyin edir |
| `name` | string | `String` | bəli | — | Ad və soyad |
| `phone` | string | `String` | bəli | — | Telefon (+994 50 555 12 34) |
| `login` | string | `String` | xeyr | bəli | Yalnız işçi: xidməti ID (DSP-0103, MDR-0001, ADM-0001) |
| `rank` | enum [Role](#enum-role) | `Role` | xeyr | bəli | Yalnız işçi: hazırda role ilə eynidir (köhnə sahə) |
| `desk` | enum [Desk](#enum-desk) | `Desk` | xeyr | bəli | Yalnız dispetçer: masası; müdir və admin üçün null |
| `pendingDesk` | enum [Desk](#enum-desk) | `Desk` | xeyr | bəli | Yalnız dispetçer: müdirin seçdiyi yeni masa, açıq işi bitəndən sonra keçəcək |
| `managerId` | string | `String` | xeyr | bəli | Yalnız dispetçer: bağlı olduğu müdirin ID-si |
| `presence` | enum [Presence](#enum-presence) | `Presence` | xeyr | bəli | Yalnız işçi |
| `mustChangePassword` | boolean | `Boolean` | xeyr | — | Yalnız işçi: true → tətbiqə buraxılmır, əvvəl şifrəni dəyişməlidir |
| `unitId` | string | `String` | xeyr | bəli | Yalnız ekipaj (role = crew): maşının ID-si (TTY-07). Ekipaj yalnız ambulanceId = unitId olan çağırışları görür |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "d-2",
  "role": "dispatcher",
  "rank": "dispatcher",
  "desk": "phone",
  "pendingDesk": null,
  "managerId": "mgr-1",
  "login": "DSP-0117",
  "name": "Orxan Quliyev",
  "phone": "+994 12 400 17 31",
  "presence": "ready",
  "mustChangePassword": false
}
```

</details>

### Staff

Admin panelində işçi (dispetçer, müdir, admin). Şifrə heç vaxt qaytarılmır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `role` | enum [Role](#enum-role) | `Role` | bəli | — | dispatcher | manager | admin |
| `rank` | enum [Role](#enum-role) | `Role` | bəli | — | role ilə eyni |
| `login` | string | `String` | bəli | — | Xidməti ID; server yaradır |
| `name` | string | `String` | bəli | — |  |
| `phone` | string | `String` | bəli | — | İş telefonu: girişdə ikinci addımın kodu bura gedir |
| `status` | enum [StaffStatus](#enum-staffstatus) | `StaffStatus` | bəli | — |  |
| `presence` | enum [Presence](#enum-presence) | `Presence` | bəli | — |  |
| `desk` | enum [Desk](#enum-desk) | `Desk` | xeyr | bəli | Dispetçerin masası (admin yalnız görür, müdir dəyişir) |
| `pendingDesk` | enum [Desk](#enum-desk) | `Desk` | xeyr | bəli |  |
| `managerId` | string | `String` | xeyr | bəli | Dispetçerin müdiri |
| `managerName` | string | `String` | xeyr | bəli | Müdirin adı (server doldurur) |
| `mustChangePassword` | boolean | `Boolean` | bəli | — |  |
| `lastLoginAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | bəli |  |
| `createdAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "d-10",
  "role": "dispatcher",
  "rank": "dispatcher",
  "desk": "phone",
  "managerId": "mgr-1",
  "login": "DSP-0141",
  "name": "Gülşən Əlizadə",
  "phone": "+994 12 400 41 38",
  "status": "active",
  "presence": "busy",
  "mustChangePassword": false,
  "lastLoginAt": "2026-12-10T20:10:09.690Z",
  "createdAt": "2026-08-12T20:40:09.690Z",
  "managerName": "Səadət Kərimli"
}
```

</details>

### TeamStats

Dispetçerin bugünkü göstəriciləri (müdir paneli).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phoneCalls` | integer | `Integer` | bəli | — | Zəng sayı |
| `talkSeconds` | integer | `Integer` | bəli | — | Ümumi danışıq, saniyə |
| `avgAnswerSeconds` | integer | `Integer` | bəli | bəli | Orta cavab vaxtı, saniyə |
| `openCalls` | integer | `Integer` | bəli | — | Açıq çağırışlar |
| `closedToday` | integer | `Integer` | bəli | — | Bu gün bağlananlar |

### TeamMember

`GET /team` (müdir): Staff-ın bütün sahələri + `stats`.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| *…Staff* | [Staff](#staff) | `extends Staff` | — | — | Staff-ın bütün sahələri (eyni səviyyədə, iç-içə deyil) |
| `stats` | [TeamStats](#teamstats) | `TeamStats` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "d-10",
  "role": "dispatcher",
  "rank": "dispatcher",
  "desk": "phone",
  "managerId": "mgr-1",
  "login": "DSP-0141",
  "name": "Gülşən Əlizadə",
  "phone": "+994 12 400 41 38",
  "status": "active",
  "presence": "busy",
  "mustChangePassword": false,
  "lastLoginAt": "2026-12-10T20:10:09.690Z",
  "createdAt": "2026-08-12T20:40:09.690Z",
  "managerName": "Səadət Kərimli",
  "stats": {
    "phoneCalls": 5,
    "talkSeconds": 756,
    "avgAnswerSeconds": 8,
    "openCalls": 1,
    "closedToday": 0
  }
}
```

</details>

### Verification

Şəxsiyyət necə təsdiqlənib.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `method` | enum [VerifyMethod](#enum-verifymethod) | `VerifyMethod` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### IdCard

Şəxsiyyət vəsiqəsi. Yalnız sahibinin öz profilində qaytarılır, dəyişdirilmir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `fin` | string | `String` | bəli | — | FİN (7 simvol) |
| `serial` | string | `String` | bəli | — | Seriya (AZE12345678) |

### Prescription

Resept sətri.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | bəli | — |  |
| `dose` | string | `String` | bəli | — |  |
| `instruction` | string | `String` | xeyr | — |  |

### MedicalRecord

Tibbi tarixçə qeydi (xəstəxana əlavə edir, vətəndaş yox).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `title` | string | `String` | bəli | — |  |
| `date` | string (dd.MM.yyyy) | `String` | bəli | — | dd.MM.yyyy |
| `note` | string | `String` | xeyr | — |  |
| `doctor` | string | `String` | xeyr | — |  |
| `specialty` | string | `String` | xeyr | — |  |
| `hospital` | string | `String` | xeyr | — |  |
| `prescription` | [Prescription](#prescription)[] | `List<Prescription>` | xeyr | — |  |

### Profile

Vətəndaşın tibbi profili ("tibbi kart"). Şəxsiyyəti təsdiqlənibsə `name`, `birthDate`, `idPhoto`, `verified`, `idCard` reyestrdən gəlir — vətəndaş dəyişə bilməz. `age` həmişə serverin `birthDate`-dən hesabladığı sahədir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `userId` | string | `String` | bəli | — | User.id |
| `name` | string | `String` | bəli | — | reyestrdən |
| `age` | integer | `Integer` | bəli | bəli | Yalnız oxunur: server birthDate-dən hesablayır |
| `birthDate` | string (dd.MM.yyyy) | `String` | bəli | bəli | dd.MM.yyyy. Təsdiqlənmiş hesabda reyestrdən; yoxsa vətəndaş "Profili hazırlayaq"da və profildə daxil edir |
| `verified` | [Verification](#verification) | `Verification` | bəli | bəli |  |
| `idCard` | [IdCard](#idcard) | `IdCard` | xeyr | bəli |  |
| `idPhoto` | string | `String` | xeyr | bəli | Sənəd şəkli (URL). Dispetçerə çağırışda `photo` kimi gedir |
| `photo` | string | `String` | xeyr | bəli | Vətəndaşın öz şəkli (URL), istəyə bağlı |
| `phone` | string | `String` | bəli | — |  |
| `blood` | string | `String` | xeyr | — | Qan qrupu: "0(I) Rh+", "A(II) Rh−", ... (8 dəyər) |
| `allergies` | string | `String` | xeyr | — | Sərbəst mətn |
| `conditions` | string | `String` | xeyr | — | Xroniki xəstəliklər, sərbəst mətn |
| `permanentMedications` | string | `String` | xeyr | — | Daimi dərmanlar, sərbəst mətn |
| `notes` | string | `String` | xeyr | — | Əlavə tibbi qeyd |
| `shareLocation` | boolean | `Boolean` | bəli | — | SOS-da məkan paylaşılsın |
| `shareMedical` | boolean | `Boolean` | bəli | — | SOS-da tibbi məlumat paylaşılsın |
| `records` | [MedicalRecord](#medicalrecord)[] | `List<MedicalRecord>` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "userId": "u-1",
  "name": "Nigar Həsənova",
  "birthDate": "14.03.1995",
  "verified": {
    "method": "id",
    "at": "2026-09-01T10:00:00Z"
  },
  "idCard": {
    "fin": "5ZK8H2P",
    "serial": "AZE12345678"
  },
  "idPhoto": "https://files.example.az/photo/123.jpg",
  "photo": null,
  "blood": "A(II) Rh+",
  "allergies": "Penisillin",
  "permanentMedications": "Metformin 500 mg, gündə 2 dəfə",
  "conditions": "Miqren",
  "notes": "Lateksə həssaslığım var. Hər axşam maqnezium qəbul edirəm.",
  "phone": "+994 50 555 12 34",
  "shareLocation": true,
  "shareMedical": true,
  "records": [
    {
      "id": "r1",
      "title": "Miqren müayinəsi",
      "date": "12.09.2026",
      "note": "Planlı nəzarət. 3 aydan sonra təkrar müayinə.",
      "doctor": "Dr. Leyla Məmmədova",
      "specialty": "Nevroloq",
      "hospital": "Mərkəzi Klinika",
      "prescription": [
        {
          "name": "Sumatriptan",
          "dose": "50 mg",
          "instruction": "Ağrı başlayanda 1 tablet"
        },
        {
          "name": "Maqnezium",
          "dose": "1 kapsul",
          "instruction": "Gündə 1 dəfə, axşam"
        }
      ]
    },
    {
      "id": "r2",
      "title": "Qan analizi",
      "date": "18.08.2026",
      "note": "Nəticələr normaldır.",
      "doctor": "Dr. Kamran Əliyev",
      "specialty": "Terapevt",
      "hospital": "Kliniki Tibbi Mərkəz",
      "prescription": []
    }
  ],
  "age": 31
}
```

</details>

### FamilyMember

Vətəndaşın dəvət etdiyi ailə üzvü (SOS-da ona bildiriş gedir).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `relation` | string | `String` | bəli | — | Sərbəst mətn: "Qardaş", "Ana" |
| `phone` | string | `String` | bəli | — |  |
| `status` | enum [FamilyStatus](#enum-familystatus) | `FamilyStatus` | bəli | — |  |
| `shareLocation` | boolean | `Boolean` | bəli | — |  |
| `shareMedical` | boolean | `Boolean` | bəli | — |  |
| `inviteCode` | string | `String` | bəli | — | TTY-1234 (server yaradır) |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "f-2",
  "name": "Günel Əliyeva",
  "relation": "Rəfiqə",
  "phone": "+994 70 318 90 02",
  "status": "pending",
  "shareLocation": true,
  "shareMedical": false,
  "inviteCode": "TTY-9034"
}
```

</details>

### GeoPoint

Xəritə nöqtəsi (WGS84).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |
| `label` | string | `String` | xeyr | bəli |  |

### HospitalPoint

Xəstəxananın yeri.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `short` | string | `String` | bəli | — |  |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |

### FamilyEvent

Yaxının çağırışında qısa hadisə.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `type` | enum [EventType](#enum-eventtype) | `EventType` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### FamilyCall

Yaxının aktiv çağırışı (tibbi məlumatsız).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `symptom` | string | `String` | bəli | — |  |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | bəli | — |  |
| `outcome` | enum [CallOutcome](#enum-calloutcome) | `CallOutcome` | bəli | bəli |  |
| `cancelled` | boolean | `Boolean` | bəli | — |  |
| `ambulanceId` | string | `String` | bəli | bəli |  |
| `hospital` | string | `String` | bəli | bəli | Xəstəxananın qısa adı |
| `createdAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `updatedAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `events` | [FamilyEvent](#familyevent)[] | `List<FamilyEvent>` | bəli | — |  |
| `patient` | [GeoPoint](#geopoint) | `GeoPoint` | bəli | — | Xəstənin yeri |
| `unit` | [GeoPoint](#geopoint) | `GeoPoint` | bəli | bəli | Ekipajın canlı yeri |
| `hospitalPoint` | [HospitalPoint](#hospitalpoint) | `HospitalPoint` | bəli | bəli |  |

### FamilyLink

Mənim təcili əlaqəsi olduğum şəxs (onun kodu ilə müraciət etmişəm).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `code` | string | `String` | bəli | — | TTY-5512 |
| `name` | string | `String` | bəli | — |  |
| `relation` | string | `String` | bəli | — |  |
| `status` | enum [FamilyLinkStatus](#enum-familylinkstatus) | `FamilyLinkStatus` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `call` | [FamilyCall](#familycall) | `FamilyCall` | bəli | bəli | Yalnız təsdiqlənibsə və aktiv çağırışı varsa |

### Hospital

Xəstəxana. `active = false` olan yalnız adminə qaytarılır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `type` | enum [Provider](#enum-provider) | `Provider` | bəli | — | government | private |
| `name` | string | `String` | bəli | — |  |
| `short` | string | `String` | bəli | — | Qısa ad |
| `address` | string | `String` | bəli | — |  |
| `distance` | number | `Double` | xeyr | bəli | km, istifadəçiyə məsafə |
| `eta` | integer | `Integer` | xeyr | bəli | dəqiqə |
| `emergency` | enum [EmergencyStatus](#enum-emergencystatus) | `EmergencyStatus` | bəli | — |  |
| `freeBeds` | integer | `Integer` | bəli | bəli | Boş yer sayı (admin yeniləyir) |
| `active` | boolean | `Boolean` | bəli | — |  |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "active": true,
  "freeBeds": 7,
  "id": "gov-2",
  "type": "government",
  "name": "Mərkəzi Şəhər Xəstəxanası №1",
  "short": "Şəhər Xəstəxanası №1",
  "distance": 3.4,
  "eta": 11,
  "address": "Nərimanov küçəsi 76",
  "emergency": "open",
  "lat": 40.36758,
  "lng": 49.8806
}
```

</details>

### Reason

Çağırış növü (səbəb). Müdir (həkim) idarə edir: yeni növ əlavə edir, "Qırmızı" və ya "Sadə" seçir, lazımsızı söndürür. Dərəcə yalnız bu ikisidir — bal / prioritet yoxdur. Server triajı bu kataloqla hesablayır: `redFlag = true` (və ya qeyddə təhlükə sözü) → çağırış qırmızı gəlir. Dəyişiklik `reasons` kanalı ilə bütün masalara gedir və audit jurnalına yazılır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — | Sabit növlərdə SymptomId (məs. "choking"), müdirin əlavə etdiyində server verir ("rsn-…") |
| `label` | string | `String` | bəli | — | Ad (Azərbaycanca; sabit növlərdə tərcümə açarıdır) |
| `icon` | string | `String` | bəli | — | İkon adı (frontend) |
| `redFlag` | boolean | `Boolean` | bəli | — | true → "Qırmızı": dispetçerdə qırmızı bayraq, təsdiqə qədər səs siqnalı |
| `active` | boolean | `Boolean` | bəli | — | false → zəng vərəqəsində görünmür (köhnə çağırışlarda adı qalır). "other" həmişə true |
| `builtIn` | boolean | `Boolean` | bəli | — | Sabit siyahıdandır (adı dəyişmir) |
| `citizen` | boolean | `Boolean` | bəli | — | Vətəndaş tətbiqinin SOS ekranında görünür (müdir seçir; "other" həmişə true) |
| `updatedAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | bəli | Son dəyişiklik (sabit növdə dəyişilməyibsə null) |
| `updatedBy` | string | `String` | bəli | bəli | Dəyişən müdirin adı |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "headache",
  "label": "Baş ağrısı",
  "icon": "brain",
  "redFlag": true,
  "active": true,
  "builtIn": true,
  "citizen": false,
  "updatedAt": "2026-12-10T20:40:13.724Z",
  "updatedBy": "Səadət Kərimli"
}
```

</details>

### OpeningHours

İş saatları.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `open` | string (HH:mm) | `String` | bəli | — |  |
| `close` | string (HH:mm) | `String` | bəli | — |  |

### Pharmacy

Aptek (vətəndaşın yaxınlığında).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `address` | string | `String` | bəli | — |  |
| `distance` | number | `Double` | bəli | — | km |
| `eta` | integer | `Integer` | bəli | — | dəqiqə |
| `hours` | [OpeningHours](#openinghours) | `OpeningHours` | bəli | bəli | null → 24 saat |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "ph-5",
  "name": "Yaşıl Aptek",
  "address": "Əhməd Rəcəbli küçəsi 3",
  "distance": 2.3,
  "eta": 8,
  "hours": {
    "open": "09:00",
    "close": "20:00"
  },
  "lat": 40.37352,
  "lng": 49.8468
}
```

</details>

### ActiveCall

Ekipajın hazırkı çağırışı (boş / dolu üçün).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `protocol` | string | `String` | bəli | — |  |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | bəli | — |  |

### Ambulance

Ekipaj (ambulans, moto, helikopter, səyyar həkim...).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — | Kod (TTY-07) |
| `provider` | enum [Provider](#enum-provider) | `Provider` | bəli | — |  |
| `service` | enum [ServiceType](#enum-servicetype) | `ServiceType` | bəli | — |  |
| `type` | string | `String` | bəli | — | Briqada: "Reanimasiya (ALS)" |
| `crew` | string | `String` | bəli | — | Tərkib: "2 paramedik, 1 həkim" |
| `phone` | string | `String` | xeyr | bəli | Ekipajın birbaşa telefonu |
| `status` | enum [AmbulanceStatus](#enum-ambulancestatus) | `AmbulanceStatus` | bəli | — |  |
| `lat` | number | `Double` | bəli | — | Canlı GPS |
| `lng` | number | `Double` | bəli | — |  |
| `activeCall` | [ActiveCall](#activecall) | `ActiveCall` | xeyr | bəli | Yalnız işçi panelinə: null → boş |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "TTY-22",
  "service": "ambulance",
  "phone": "+994 12 555 25 35",
  "type": "Xətti briqada (BLS)",
  "crew": "1 feldşer, 1 tibb bacısı, sürücü",
  "provider": "government",
  "status": "available",
  "lat": 40.36758,
  "lng": 49.891,
  "activeCall": {
    "id": "ph-0412",
    "protocol": "260070306",
    "status": "hosp-selected"
  }
}
```

</details>

### Address

Strukturlu ünvan (zəng vərəqəsi, ünvan düzəlişi, "Başqası üçün").

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `districtId` | enum [DistrictId](#enum-districtid) | `DistrictId` | bəli | bəli |  |
| `street` | string | `String` | bəli | — | Küçə (ev nömrəsi olmadan da ola bilər) |
| `building` | string | `String` | xeyr | — | Bina |
| `block` | string | `String` | xeyr | — | Korpus |
| `floor` | string | `String` | xeyr | — | Mərtəbə |
| `apt` | string | `String` | xeyr | — | Mənzil |
| `landmark` | string | `String` | xeyr | — | Oriyentir |

### ForOther

"Başqası üçün" çağırış.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `relation` | enum [Relation](#enum-relation) | `Relation` | bəli | — |  |
| `addressNote` | string | `String` | xeyr | bəli | Çağıranın ünvan qeydi: mənzil, mərtəbə, giriş və ya dəqiq ünvan bilinmirsə bildiyi (maks. 300) |

### WaitingCrew

"Ekipaj gözləyir" siyahısı.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `by` | string | `String` | bəli | — | Dispetçerin adı |

### Refusal

İmtina vərəqəsi (dispetçer doldurur).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `byName` | string | `String` | bəli | — | Çağırışı ləğv edən şəxs |
| `byPhone` | string | `String` | xeyr | — |  |
| `note` | string | `String` | xeyr | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `dispatcher` | string | `String` | bəli | — |  |

### ManualClose

Dispetçerin əl ilə bağlaması (həkimin planşeti işləmirsə).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `reason` | string | `String` | bəli | — |  |
| `by` | string | `String` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### CallNote

Daxili qeyd (dispetçer ↔ müdir, vətəndaş görmür).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `by` | string | `String` | bəli | — |  |
| `role` | enum [NoteRole](#enum-noterole) | `NoteRole` | bəli | — |  |
| `text` | string | `String` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### CallEvent

Vaxt xəttinin bir sətri. `text` Azərbaycanca şablondur, `{unit}` kimi yerlər `params`-dan doldurulur.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `type` | enum [EventType](#enum-eventtype) | `EventType` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `actor` | string | `String` | bəli | — | Kim etdi (ad və ya ekipaj kodu) |
| `text` | string | `String` | bəli | — | Şablon: "{unit} yola salındı" |
| `params` | object | `Map<String, Object>` | xeyr | bəli | {"unit": "TTY-07"} |

### Voice

Səs qeydi.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `url` | string | `String` | bəli | bəli | Fayl URL-i (əvvəlcə yüklənir) |
| `seconds` | integer | `Integer` | bəli | — |  |

### CallMessage

Vətəndaş ↔ dispetçer yazışması.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `from` | enum [MessageFrom](#enum-messagefrom) | `MessageFrom` | bəli | — |  |
| `text` | string | `String` | bəli | — |  |
| `voice` | [Voice](#voice) | `Voice` | xeyr | bəli |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### FamilyReply

Ailə üzvünün SOS-a cavabı.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `memberId` | string | `String` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `reply` | string | `String` | bəli | — | "Zəng edirəm" | "Yoldayam" | "103-ə bildirdim" |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |

### DoctorRequest

Evə həkim çağırışı (yalnız service = doctor).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `patientType` | enum [PatientType](#enum-patienttype) | `PatientType` | bəli | — |  |
| `specialty` | enum [Specialty](#enum-specialty) | `Specialty` | bəli | — |  |

### MedicalRecordSummary

Çağırışa gedən qısa tibbi tarixçə.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `title` | string | `String` | bəli | — |  |
| `date` | string (dd.MM.yyyy) | `String` | bəli | — |  |
| `doctor` | string | `String` | xeyr | — |  |
| `hospital` | string | `String` | xeyr | — |  |

### MedicalShare

SOS-da paylaşılan tibbi məlumat (profildən; shareMedical = false → null).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `blood` | string | `String` | xeyr | — |  |
| `allergies` | string | `String` | xeyr | — |  |
| `conditions` | string | `String` | xeyr | — |  |
| `permanentMedications` | string | `String` | xeyr | — |  |
| `notes` | string | `String` | xeyr | — |  |
| `records` | [MedicalRecordSummary](#medicalrecordsummary)[] | `List<MedicalRecordSummary>` | xeyr | — |  |

### SosCall

Çağırış — həm tətbiqdən SOS, həm 103 zəngindən yaranan. Ən böyük class-dır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — | sos-… (tətbiq) və ya ph-… (zəng) |
| `protocol` | string | `String` | bəli | — | Protokol nömrəsi; server ardıcıl verir |
| `source` | enum [CallSource](#enum-callsource) | `CallSource` | bəli | — |  |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | bəli | — |  |
| `outcome` | enum [CallOutcome](#enum-calloutcome) | `CallOutcome` | bəli | bəli | Yalnız status = closed |
| `cancelled` | boolean | `Boolean` | bəli | — | true → vətəndaş ləğv edib |
| `createdAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `userId` | string | `String` | bəli | bəli | Vətəndaşın ID-si (zəng çağırışında null) |
| `dispatcherId` | string | `String` | bəli | bəli | Sahibi; pending-də null |
| `dispatcherName` | string | `String` | bəli | bəli |  |
| `name` | string | `String` | bəli | — | Xəstənin adı ("Naməlum şəxs" ola bilər) |
| `age` | integer | `Integer` | bəli | bəli |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | xeyr | bəli |  |
| `birthDate` | string (dd.MM.yyyy) | `String` | xeyr | bəli | Reyestrdən (zəng) |
| `fin` | string | `String` | xeyr | bəli | Reyestrdən (zəng) |
| `photo` | string | `String` | xeyr | bəli | Vətəndaşın sənəd şəkli (öz SOS-unda) |
| `phone` | string | `String` | bəli | — | Əlaqə nömrəsi |
| `callerName` | string | `String` | xeyr | bəli | Çağıran şəxs (zəng və "Başqası üçün") |
| `callerPhone` | string | `String` | xeyr | bəli |  |
| `callerExtra` | string | `String` | xeyr | bəli | Əlavə nömrə |
| `forOther` | [ForOther](#forother) | `ForOther` | xeyr | bəli | "Başqası üçün" çağırış |
| `symptomId` | string | `String` | bəli | — | [Reason](#reason) id-si (sabitlər: SymptomId) |
| `symptom` | string | `String` | bəli | — | Şikayətin adı |
| `redFlag` | boolean | `Boolean` | bəli | — | Dərəcə: true — Qırmızı, false — Sadə (dispetçerin son qərarı). Bal / prioritet yoxdur |
| `suggestedRedFlag` | boolean | `Boolean` | bəli | — | Triajın təklifi (dəyişmir) |
| `levelConfirmed` | boolean | `Boolean` | bəli | — | Dispetçer dərəcəni təsdiqləyib və ya dəyişib |
| `triageFlags` | string[] | `List<String>` | bəli | — | Qırmızı bayrağın səbəbi |
| `reason` | string | `String` | bəli | — | Triajın izahı |
| `summary` | string | `String` | bəli | — | Dispetçerə qısa təklif |
| `condition` | string | `String` | bəli | — | Xroniki xəstəlik və ya "Paylaşılmır" |
| `location` | string | `String` | bəli | — | Ünvan mətni |
| `lat` | number | `Double` | bəli | bəli |  |
| `lng` | number | `Double` | bəli | bəli |  |
| `address` | [Address](#address) | `Address` | xeyr | bəli | Strukturlu ünvan |
| `provider` | enum [Provider](#enum-provider) | `Provider` | bəli | — |  |
| `service` | enum [ServiceType](#enum-servicetype) | `ServiceType` | bəli | — |  |
| `doctor` | [DoctorRequest](#doctorrequest) | `DoctorRequest` | bəli | bəli |  |
| `hospitalId` | string | `String` | bəli | bəli | Dövlət təcili yardımı: null, həkim icazə istəyəndə dispetçer seçir (hosp-selected). Özəl xidmət: vətəndaşın seçdiyi klinika |
| `ambulanceId` | string | `String` | bəli | bəli |  |
| `eta` | integer | `Integer` | bəli | bəli | dəqiqə |
| `waitingCrew` | [WaitingCrew](#waitingcrew) | `WaitingCrew` | xeyr | bəli |  |
| `refusal` | [Refusal](#refusal) | `Refusal` | xeyr | bəli |  |
| `manualClose` | [ManualClose](#manualclose) | `ManualClose` | xeyr | bəli |  |
| `duplicate` | boolean | `Boolean` | bəli | — | Təkrar çağırış ola bilər |
| `note` | string | `String` | bəli | — | Vətəndaşın / zəngin qeydi |
| `voice` | [Voice](#voice) | `Voice` | bəli | bəli |  |
| `medical` | [MedicalShare](#medicalshare) | `MedicalShare` | bəli | bəli |  |
| `events` | [CallEvent](#callevent)[] | `List<CallEvent>` | bəli | — |  |
| `messages` | [CallMessage](#callmessage)[] | `List<CallMessage>` | bəli | — |  |
| `notes` | [CallNote](#callnote)[] | `List<CallNote>` | bəli | — |  |
| `familyReplies` | [FamilyReply](#familyreply)[] | `List<FamilyReply>` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "ph-212747e3",
  "protocol": "260070420",
  "source": "phone",
  "userId": null,
  "createdAt": "2026-12-10T20:40:12.747Z",
  "status": "accepted",
  "outcome": null,
  "dispatcherId": "d-2",
  "dispatcherName": "Orxan Quliyev",
  "cancelled": false,
  "name": "Soyad Ad Ata",
  "photo": null,
  "phone": "+994 50 111 22 33",
  "age": 60,
  "symptomId": "chest",
  "symptom": "Sinə ağrısı",
  "redFlag": true,
  "suggestedRedFlag": true,
  "levelConfirmed": false,
  "triageFlags": [
    "symptom"
  ],
  "reason": "Sinə ağrısı · nümunə triaj qaydası",
  "summary": "Ambulans: Sinə ağrısı.",
  "condition": "Telefonla",
  "medical": null,
  "location": "Xətai rayonu, Nobel prospekti, bina 15, korpus 2, mərtəbə 3, mənzil 41",
  "lat": 40.36362,
  "lng": 49.8858,
  "provider": "government",
  "service": "ambulance",
  "doctor": null,
  "hospitalId": null,
  "ambulanceId": "TTY-02",
  "eta": 3,
  "duplicate": false,
  "note": "x",
  "voice": null,
  "events": [
    {
      "id": "e-mxi0tvwr4o4v",
      "type": "created",
      "at": "2026-12-10T20:40:12.747Z",
      "actor": "Orxan Quliyev",
      "text": "Zəng qəbul edildi, çağırış yaradıldı",
      "params": null
    }
  ],
  "messages": [],
  "familyReplies": [],
  "notes": [],
  "address": {
    "districtId": "xatai",
    "street": "Nobel prospekti",
    "building": "15",
    "block": "2",
    "floor": "3",
    "apt": "41",
    "landmark": "aptek"
  },
  "birthDate": null,
  "callerPhone": "+994 50 111 22 33",
  "callerExtra": "",
  "callerName": "Qızı",
  "gender": "male",
  "fin": null
}
```

</details>

### RegisteredCaller

Zəng edən nömrə tətbiqdə qeydiyyatlıdırsa.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | bəli | — |  |
| `age` | integer | `Integer` | bəli | bəli |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | bəli | bəli |  |
| `finMasked` | string | `String` | bəli | bəli | 5Z•••2P |
| `blood` | string | `String` | xeyr | — |  |
| `allergies` | string | `String` | xeyr | — |  |
| `conditions` | string | `String` | xeyr | — |  |
| `verified` | boolean | `Boolean` | bəli | — |  |

### RepeatInfo

Bu nömrənin açıq çağırışı (təkrar zəng).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `count` | integer | `Integer` | bəli | — |  |
| `protocol` | string | `String` | bəli | — |  |
| `callId` | string | `String` | bəli | — |  |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | bəli | — |  |

### CallHistoryItem

Nömrənin son 30 gündəki çağırışı.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `callId` | string | `String` | bəli | — |  |
| `protocol` | string | `String` | bəli | — |  |
| `createdAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `symptom` | string | `String` | bəli | — |  |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | bəli | — |  |
| `outcome` | enum [CallOutcome](#enum-calloutcome) | `CallOutcome` | bəli | bəli |  |
| `cancelled` | boolean | `Boolean` | bəli | — |  |

### PhoneCall

103 telefon zəngi (zəng paneli, zəng yazıları).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `number` | string | `String` | bəli | — |  |
| `direction` | enum [PhoneDirection](#enum-phonedirection) | `PhoneDirection` | bəli | — |  |
| `state` | enum [PhoneState](#enum-phonestate) | `PhoneState` | bəli | — |  |
| `dispatcherId` | string | `String` | bəli | bəli |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `answeredAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | bəli |  |
| `endedAt` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | bəli |  |
| `waitSeconds` | integer | `Integer` | bəli | — |  |
| `seconds` | integer | `Integer` | bəli | — | Danışıq müddəti |
| `callId` | string | `String` | bəli | bəli | Zəngdən yaranan çağırış |
| `outcome` | enum [PhoneOutcome](#enum-phoneoutcome) | `PhoneOutcome` | xeyr | bəli | Çağırış yaranmayıbsa |
| `recording` | boolean | `Boolean` | bəli | — |  |
| `registered` | [RegisteredCaller](#registeredcaller) | `RegisteredCaller` | xeyr | bəli |  |
| `repeat` | [RepeatInfo](#repeatinfo) | `RepeatInfo` | xeyr | bəli |  |
| `history` | [CallHistoryItem](#callhistoryitem)[] | `List<CallHistoryItem>` | xeyr | — |  |
| `rejectedBy` | string[] | `List<String>` | xeyr | — | Rədd edən dispetçerlərin ID-ləri |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "pc-app-1",
  "number": "+994 50 880 59 51",
  "direction": "out",
  "state": "ended",
  "dispatcherId": "d-1",
  "at": "2026-12-10T20:23:09.694Z",
  "answeredAt": "2026-12-10T20:23:15.694Z",
  "endedAt": "2026-12-10T20:24:13.694Z",
  "waitSeconds": 0,
  "seconds": 64,
  "callId": "sos-415",
  "outcome": null,
  "recording": true
}
```

</details>

### Place

Ünvan axtarışının nəticəsi.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `kind` | enum [PlaceKind](#enum-placekind) | `PlaceKind` | bəli | — |  |
| `label` | string | `String` | bəli | — | Göstərilən mətn |
| `street` | string | `String` | xeyr | bəli |  |
| `building` | string | `String` | xeyr | bəli |  |
| `districtId` | enum [DistrictId](#enum-districtid) | `DistrictId` | bəli | bəli |  |
| `district` | string | `String` | bəli | bəli | Rayonun adı |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "street-elesger-qayibov-kucesi-45",
  "kind": "street",
  "label": "Ələsgər Qayıbov küçəsi 45",
  "street": "Ələsgər Qayıbov küçəsi",
  "building": "45",
  "districtId": "nizami",
  "district": "Nizami",
  "lat": 40.40608,
  "lng": 49.9168
}
```

</details>

### RegistryPerson

FİN ilə reyestr sorğusunun cavabı.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `fin` | string | `String` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `surname` | string | `String` | bəli | — |  |
| `patronymic` | string | `String` | xeyr | — |  |
| `birthDate` | string (dd.MM.yyyy) | `String` | bəli | — |  |
| `age` | integer | `Integer` | bəli | — |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | bəli | — |  |
| `address` | string | `String` | xeyr | — | Qeydiyyat ünvanı |

<details><summary>Nümunə JSON</summary>

```json
{
  "fin": "3KD72PA",
  "name": "Tamara",
  "surname": "Orlova",
  "patronymic": "İvanovna",
  "birthDate": "06.02.1942",
  "gender": "female",
  "address": "Xətai rayonu, Nobel prospekti 15",
  "age": 84
}
```

</details>

### Medication

Dərman və qəbul cədvəli.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `dose` | string | `String` | bəli | — | "500 mg" |
| `times` | string (HH:mm)[] | `List<String>` | bəli | — | 1–6 saat |
| `amounts` | { "HH:mm": number } | `Map<String, Double>` | xeyr | — | Bir qəbulda neçə ədəd, saata görə; yazılmayan saat = 1 |
| `meal` | enum [Meal](#enum-meal) | `Meal` | bəli | — |  |
| `days` | integer[] | `List<Integer>` | bəli | — | 0 = bazar … 6 = şənbə |
| `start` | string (YYYY-MM-DD) | `LocalDate` | bəli | — |  |
| `end` | string (YYYY-MM-DD) | `LocalDate` | bəli | bəli | null → davamlı |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "med-3",
  "name": "Metformin",
  "dose": "500 mg",
  "times": [
    "09:00",
    "21:00"
  ],
  "amounts": {
    "09:00": 2
  },
  "meal": "before",
  "days": [
    0,
    1
  ],
  "start": "2026-10-12",
  "end": null
}
```

</details>

### Intake

Bir dozanın qəbulu.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `medId` | string | `String` | bəli | — |  |
| `date` | string (YYYY-MM-DD) | `LocalDate` | bəli | — |  |
| `time` | string (HH:mm) | `String` | bəli | — |  |
| `status` | enum [IntakeStatus](#enum-intakestatus) | `IntakeStatus` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "in-seed-100",
  "medId": "med-3",
  "date": "2026-12-07",
  "time": "21:00",
  "status": "skipped"
}
```

</details>

### Notification

Bildiriş. `title` və `body` Azərbaycanca şablondur, `params` ilə doldurulur.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `userId` | string | `String` | bəli | — |  |
| `type` | enum [NotificationType](#enum-notificationtype) | `NotificationType` | bəli | — |  |
| `title` | string | `String` | bəli | — |  |
| `body` | string | `String` | bəli | — |  |
| `params` | object | `Map<String, Object>` | xeyr | bəli |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `read` | boolean | `Boolean` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "n-seed-77",
  "userId": "u-1",
  "type": "medication",
  "title": "Müalicə bitir",
  "body": "Sabah {name} müalicəsinin son günüdür. Həkim uzadıbsa, Dərmanlar bölməsindən müddəti uzadın.",
  "params": {
    "name": "Amoksisillin"
  },
  "at": "2026-12-10T19:10:09.691Z",
  "read": false
}
```

</details>

### AuditEntry

Admin jurnalı (dəyişdirilmir, silinmir).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — |  |
| `at` | string (ISO tarix-saat) | `OffsetDateTime` | bəli | — |  |
| `actor` | string | `String` | bəli | — |  |
| `action` | string | `String` | bəli | — |  |
| `target` | string | `String` | bəli | — |  |
| `params` | object | `Map<String, Object>` | xeyr | bəli |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "id": "au-mxi0twjfrixm",
  "at": "2026-12-10T20:40:13.563Z",
  "actor": "Səadət Kərimli",
  "action": "Yeni çağırış növü",
  "target": "Suda boğulma (qırmızı, vətəndaş tətbiqində)"
}
```

</details>

### ApiError

Bütün xəta cavabları (4xx, 5xx). `message` istifadəçiyə olduğu kimi göstərilir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `message` | string | `String` | bəli | — | Azərbaycanca mətn |
| `code` | string | `String` | xeyr | bəli | Maşın kodu (istəyə bağlı) |

## Cavab wrapper-ləri

### LoginResponse

Uğurlu giriş.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `token` | string | `String` | bəli | — | Bearer token |
| `user` | [User](#user) | `User` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "token": "demo-token-u-1",
  "user": {
    "id": "u-1",
    "role": "user",
    "name": "Nigar Həsənova",
    "phone": "+994 50 555 12 34"
  }
}
```

</details>

### OtpRequiredResponse

Admin girişinin birinci addımı: kod iş telefonuna göndərildi. Dispetçer və müdirdə bu addım yoxdur.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `otpRequired` | boolean | `Boolean` | bəli | — | həmişə true |
| `phone` | string | `String` | bəli | — | Maskalanmış telefon |

<details><summary>Nümunə JSON</summary>

```json
{
  "otpRequired": true,
  "phone": "+••• •• ••• 00 01"
}
```

</details>

### SimaStartResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `requestId` | string | `String` | bəli | — |  |
| `qr` | string | `String` | bəli | — | QR kodun mətni |
| `deepLink` | string | `String` | bəli | — | Telefonda SİMA-nı açır |
| `expiresIn` | integer | `Integer` | bəli | — | saniyə |

<details><summary>Nümunə JSON</summary>

```json
{
  "requestId": "sima-mxi0tv5zzfph",
  "qr": "https://sima.az/auth?request=sima-mxi0tv5zzfph",
  "deepLink": "sima://auth?request=sima-mxi0tv5zzfph",
  "expiresIn": 120
}
```

</details>

### Identity

Reyestrdən/SİMA-dan gələn şəxsiyyət (qeydiyyat üçün).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `token` | string | `String` | bəli | — | Qısa ömürlü identityToken (≈10 dəq) |
| `method` | enum [VerifyMethod](#enum-verifymethod) | `VerifyMethod` | bəli | — |  |
| `name` | string | `String` | bəli | — |  |
| `birthDate` | string (dd.MM.yyyy) | `String` | bəli | — |  |
| `age` | integer | `Integer` | bəli | — |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | bəli | bəli |  |
| `finMasked` | string | `String` | bəli | — |  |
| `photo` | string | `String` | bəli | bəli | Sənəd şəkli URL |
| `phone` | string | `String` | xeyr | bəli | SİMA-dakı telefon |

<details><summary>Nümunə JSON</summary>

```json
{
  "token": "idv-mxi0tv1jm6oe",
  "method": "id",
  "name": "Nigar Həsənova",
  "birthDate": "14.03.1995",
  "gender": "female",
  "age": 31,
  "finMasked": "5Z•••2P",
  "photo": "https://files.example.az/photo/123.jpg"
}
```

</details>

### SimaStatusResponse

SİMA sorğusunun vəziyyəti. approved olanda: hesab var → token + user; hesab yoxdur → registered: false + identity; qeydiyyat → identity.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `status` | enum [SimaStatus](#enum-simastatus) | `SimaStatus` | bəli | — |  |
| `token` | string | `String` | xeyr | bəli |  |
| `user` | [User](#user) | `User` | xeyr | bəli |  |
| `registered` | boolean | `Boolean` | xeyr | bəli |  |
| `identity` | [Identity](#identity) | `Identity` | xeyr | bəli |  |

### CredentialsResponse

İşçi hesabı yaradılanda və ya şifrə sıfırlananda. Şifrə yalnız bu cavabda bir dəfə qaytarılır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `member` | [Staff](#staff) | `Staff` | bəli | — |  |
| `tempPassword` | string | `String` | bəli | — | Müvəqqəti şifrə |

<details><summary>Nümunə JSON</summary>

```json
{
  "member": {
    "id": "d-mxi0txnksmkj",
    "role": "dispatcher",
    "rank": "dispatcher",
    "desk": "phone",
    "managerId": "mgr-1",
    "login": "DSP-0150",
    "name": "Test Test",
    "phone": "+994 50 000 00 00",
    "status": "invited",
    "presence": "offline",
    "mustChangePassword": true,
    "lastLoginAt": null,
    "createdAt": "2026-12-10T20:40:15.008Z",
    "managerName": "Səadət Kərimli"
  },
  "tempPassword": "Tmp-7929"
}
```

</details>

### OkResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `ok` | boolean | `Boolean` | bəli | — | true |

### SentResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `sent` | boolean | `Boolean` | bəli | — | true |

### VerifiedResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `verified` | boolean | `Boolean` | bəli | — | true |

### PresenceResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `presence` | enum [Presence](#enum-presence) | `Presence` | bəli | — |  |

### RejectPhoneResponse


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phoneCall` | [PhoneCall](#phonecall) | `PhoneCall` | bəli | — |  |
| `forwardedTo` | string | `String` | bəli | — | Zəngin keçdiyi dispetçerin adı |

## Sorğu DTO-ları (frontendin göndərdiyi JSON)

### LoginRequest

Vətəndaş (/): telefon + şifrə. Dispetçer və müdir (/dispetcer): masa + xidməti ID + şifrə. Admin (/admin): xidməti ID + şifrə, ikinci dəfə eyni sorğu `code` ilə.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `identifier` | string | `String` | bəli | — | Telefon (vətəndaş) və ya xidməti ID (işçi) |
| `password` | string | `String` | bəli | — |  |
| `role` | enum [LoginRole](#enum-loginrole) | `LoginRole` | bəli | — |  |
| `desk` | enum [LoginDesk](#enum-logindesk) | `LoginDesk` | xeyr | bəli | role = dispatcher olanda məcburi: hesabın masası ilə uyğun gəlməsə 403, yoxdursa 400 |
| `code` | string | `String` | xeyr | bəli | Yalnız admin: 6 rəqəmli kod (ikinci addım) |

<details><summary>Nümunə JSON</summary>

```json
{
  "identifier": "DSP-0117",
  "password": "••••••",
  "role": "dispatcher",
  "desk": "phone"
}
```

</details>

### SimaStartRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `purpose` | enum [SimaPurpose](#enum-simapurpose) | `SimaPurpose` | bəli | — |  |

### IdentityVerifyRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `method` | enum [VerifyMethod](#enum-verifymethod) | `VerifyMethod` | bəli | — |  |
| `fin` | string | `String` | bəli | — |  |
| `serial` | string | `String` | xeyr | bəli | method = id olanda məcburi |

### RegisterRequest

Telefon əvvəlcə OTP ilə təsdiqlənir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `identityToken` | string | `String` | bəli | — | Identity.token |
| `phone` | string | `String` | bəli | — |  |
| `password` | string | `String` | bəli | — |  |

### OtpRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phone` | string | `String` | bəli | — |  |

### OtpVerifyRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phone` | string | `String` | bəli | — |  |
| `code` | string | `String` | bəli | — | 6 rəqəm |

### PasswordResetRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phone` | string | `String` | bəli | — |  |
| `code` | string | `String` | bəli | — |  |
| `password` | string | `String` | bəli | — |  |

### PasswordChangeRequest

İşçinin ilk girişi və şifrə dəyişməsi.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `current` | string | `String` | bəli | — |  |
| `next` | string | `String` | bəli | — |  |

### StaffCreateRequest

Admin işçi hesabı yaradır. Xidməti ID və müvəqqəti şifrəni server yaradır; dispetçer "phone" masasından başlayır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | bəli | — |  |
| `phone` | string | `String` | bəli | — |  |
| `role` | enum [Role](#enum-role) | `Role` | bəli | — | dispatcher | manager |
| `managerId` | string | `String` | xeyr | bəli | Dispetçer üçün |

<details><summary>Nümunə JSON</summary>

```json
{
  "name": "Səbinə Əhmədova",
  "phone": "+994 12 400 01 24",
  "role": "dispatcher",
  "managerId": "mgr-1"
}
```

</details>

### StaffUpdateRequest

Masa (desk) burada dəyişmir — onu müdir dəyişir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | xeyr | — |  |
| `phone` | string | `String` | xeyr | — |  |
| `managerId` | string | `String` | xeyr | bəli |  |

### StaffStatusRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `status` | enum [StaffStatus](#enum-staffstatus) | `StaffStatus` | bəli | — | active | blocked |

### HospitalUpdateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `emergency` | enum [EmergencyStatus](#enum-emergencystatus) | `EmergencyStatus` | xeyr | — |  |
| `active` | boolean | `Boolean` | xeyr | — |  |
| `freeBeds` | integer | `Integer` | xeyr | — | 0–999 |

### AmbulanceCreateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `id` | string | `String` | bəli | — | Kod; eyni kod varsa 409 |
| `provider` | enum [Provider](#enum-provider) | `Provider` | bəli | — |  |
| `service` | enum [ServiceType](#enum-servicetype) | `ServiceType` | bəli | — |  |
| `type` | string | `String` | bəli | — |  |
| `crew` | string | `String` | bəli | — |  |

### AmbulanceUpdateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `status` | enum [AmbulanceStatus](#enum-ambulancestatus) | `AmbulanceStatus` | bəli | — |  |

### ProfileUpdateRequest

Yalnız dəyişən sahələr. `age` göndərilmir (server hesablayır). Şəxsiyyəti təsdiqlənmiş hesabda reyestr sahələrini (name, birthDate, idPhoto, verified, idCard) server nəzərə almamalıdır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `birthDate` | string (dd.MM.yyyy) | `String` | xeyr | bəli | dd.MM.yyyy — yalnız təsdiqlənməmiş hesabda; gələcək tarix və ya 120 yaşdan çox → 400 |
| `phone` | string | `String` | xeyr | — |  |
| `photo` | string | `String` | xeyr | bəli |  |
| `blood` | string | `String` | xeyr | — |  |
| `allergies` | string | `String` | xeyr | — |  |
| `conditions` | string | `String` | xeyr | — |  |
| `permanentMedications` | string | `String` | xeyr | — |  |
| `notes` | string | `String` | xeyr | — |  |
| `shareLocation` | boolean | `Boolean` | xeyr | — |  |
| `shareMedical` | boolean | `Boolean` | xeyr | — |  |

### RecordCreateRequest

Yalnız xəstəxana sistemi göndərir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `title` | string | `String` | bəli | — |  |
| `date` | string (dd.MM.yyyy) | `String` | bəli | — |  |
| `doctor` | string | `String` | xeyr | — |  |
| `hospital` | string | `String` | xeyr | — |  |
| `note` | string | `String` | xeyr | — |  |

### FamilyInviteRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | bəli | — |  |
| `relation` | string | `String` | bəli | — |  |
| `phone` | string | `String` | bəli | — |  |

### FamilyUpdateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `shareLocation` | boolean | `Boolean` | xeyr | — |  |
| `shareMedical` | boolean | `Boolean` | xeyr | — |  |

### FamilyJoinRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `code` | string | `String` | bəli | — | TTY-1234 |

### CallLocation

`POST /calls`-da məkan.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `label` | string | `String` | bəli | — | Ünvan mətni |
| `lat` | number | `Double` | bəli | — |  |
| `lng` | number | `Double` | bəli | — |  |
| `address` | [Address](#address) | `Address` | xeyr | bəli | "Başqası üçün"da başqa ünvan seçiləndə |

### ForOtherRequest

"Başqası üçün": xəstə haqqında.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | xeyr | bəli | Bilinmirsə boş → "Naməlum şəxs" |
| `age` | integer | `Integer` | xeyr | bəli |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | xeyr | bəli |  |
| `relation` | enum [Relation](#enum-relation) | `Relation` | bəli | — |  |
| `addressNote` | string | `String` | xeyr | bəli | İstəyə bağlı: mənzil, mərtəbə, giriş və ya bildiyi ünvan (maks. 300) |

### CallCreateRequest

Vətəndaş SOS göndərir. Server: id, protocol, triaj, ən yaxın ekipaj, tibbi məlumat (profildən).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `symptomId` | string | `String` | bəli | — | [Reason](#reason) id-si (sabitlər: SymptomId) |
| `provider` | enum [Provider](#enum-provider) | `Provider` | bəli | — |  |
| `service` | enum [ServiceType](#enum-servicetype) | `ServiceType` | bəli | — |  |
| `hospitalId` | string | `String` | xeyr | bəli | Yalnız özəl xidmətdə (klinika). Dövlət təcili yardımında server nəzərə almır |
| `doctor` | [DoctorRequest](#doctorrequest) | `DoctorRequest` | xeyr | bəli | service = doctor |
| `note` | string | `String` | xeyr | — |  |
| `voice` | [Voice](#voice) | `Voice` | xeyr | bəli |  |
| `shareMedical` | boolean | `Boolean` | bəli | — |  |
| `location` | [CallLocation](#calllocation) | `CallLocation` | bəli | bəli | null → məkan paylaşılmır |
| `forOther` | [ForOtherRequest](#forotherrequest) | `ForOtherRequest` | xeyr | bəli | null → özü üçün |

<details><summary>Nümunə JSON</summary>

```json
{
  "symptomId": "chest",
  "provider": "government",
  "service": "ambulance",
  "hospitalId": null,
  "doctor": null,
  "note": "Nəfəs almaqda çətinlik var",
  "voice": null,
  "shareMedical": true,
  "location": {
    "label": "Nərimanov, Atatürk prospekti 20",
    "lat": 40.4093,
    "lng": 49.8671,
    "address": null
  },
  "forOther": null
}
```

</details>

### PatientInput

Zəng vərəqəsində xəstə.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `fin` | string | `String` | xeyr | — |  |
| `name` | string | `String` | xeyr | — |  |
| `surname` | string | `String` | xeyr | — |  |
| `patronymic` | string | `String` | xeyr | — |  |
| `age` | integer | `Integer` | xeyr | bəli |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | xeyr | bəli |  |
| `birthDate` | string (dd.MM.yyyy) | `String` | xeyr | bəli |  |

### CallerInput

Zəng vərəqəsində çağıran.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phone` | string | `String` | bəli | — |  |
| `extraPhone` | string | `String` | xeyr | — |  |
| `name` | string | `String` | xeyr | — |  |

### PhoneCallCreateRequest

Zəng dispetçeri vərəqəni doldurur. Server ünvanı geokodlayır, triajı hesablayır, zəngə callId yazır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `phoneCallId` | string | `String` | xeyr | bəli | Cavab verilən zəng |
| `address` | [Address](#address) | `Address` | bəli | — | districtId və street məcburi |
| `symptomId` | string | `String` | bəli | — | [Reason](#reason) id-si (sabitlər: SymptomId) |
| `note` | string | `String` | xeyr | — |  |
| `patient` | [PatientInput](#patientinput) | `PatientInput` | bəli | — |  |
| `caller` | [CallerInput](#callerinput) | `CallerInput` | bəli | — |  |
| `provider` | enum [Provider](#enum-provider) | `Provider` | bəli | — |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "phoneCallId": "pc-12",
  "address": {
    "districtId": "xatai",
    "street": "Nobel prospekti",
    "building": "15",
    "block": "2",
    "floor": "3",
    "apt": "41",
    "landmark": "Aptekin yanı"
  },
  "symptomId": "pressure",
  "note": "Təzyiq 180/110",
  "patient": {
    "fin": "3KD72PA",
    "name": "Tamara",
    "surname": "Orlova",
    "patronymic": "İvanovna",
    "age": 84,
    "gender": "female",
    "birthDate": "06.02.1942"
  },
  "caller": {
    "phone": "+994 50 222 33 44",
    "extraPhone": "",
    "name": "Qızı"
  },
  "provider": "government"
}
```

</details>

### LocationPatch

Ünvan dəyişikliyi: koordinat və/və ya strukturlu ünvan.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `lat` | number | `Double` | xeyr | bəli |  |
| `lng` | number | `Double` | xeyr | bəli |  |
| `label` | string | `String` | xeyr | bəli |  |
| `address` | [Address](#address) | `Address` | xeyr | bəli | Köhnəsi ilə birləşdirilir |

### DetailsPatch

Xəstə / çağıran məlumatının düzəlişi.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | xeyr | — |  |
| `age` | integer | `Integer` | xeyr | bəli |  |
| `gender` | enum [Gender](#enum-gender) | `Gender` | xeyr | bəli |  |
| `birthDate` | string (dd.MM.yyyy) | `String` | xeyr | bəli |  |
| `callerName` | string | `String` | xeyr | — |  |
| `callerPhone` | string | `String` | xeyr | — |  |

### RefusalInput


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `byName` | string | `String` | bəli | — |  |
| `byPhone` | string | `String` | xeyr | — |  |
| `note` | string | `String` | xeyr | — |  |

### CallUpdateRequest

Dispetçerin dəyişikliyi. Yalnız göndərilən sahələr dəyişir; server hər dəyişikliyi `events`-ə yazır.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `status` | enum [CallStatus](#enum-callstatus) | `CallStatus` | xeyr | — | Keçid qaydalarına bax |
| `outcome` | enum [CallOutcome](#enum-calloutcome) | `CallOutcome` | xeyr | — | status = closed üçün |
| `refusal` | [RefusalInput](#refusalinput) | `RefusalInput` | xeyr | — | outcome = refused | doctor-refused üçün məcburi |
| `manualReason` | string | `String` | xeyr | — | Dispetçer closed + done/hospitalized göndərirsə məcburi (əl ilə bağlama) |
| `hospitalId` | string | `String` | xeyr | — | status = hosp-selected üçün məcburi |
| `ambulanceId` | string | `String` | xeyr | — |  |
| `provider` | enum [Provider](#enum-provider) | `Provider` | xeyr | — |  |
| `service` | enum [ServiceType](#enum-servicetype) | `ServiceType` | xeyr | — |  |
| `redFlag` | boolean | `Boolean` | xeyr | — | Dərəcəni dəyiş: true — Qırmızı, false — Sadə |
| `levelReason` | string | `String` | xeyr | — | redFlag dəyişəndə məcburi (yoxsa 400) |
| `confirmLevel` | boolean | `Boolean` | xeyr | — | Təklif olunan dərəcəni təsdiqlə |
| `location` | [LocationPatch](#locationpatch) | `LocationPatch` | xeyr | — |  |
| `details` | [DetailsPatch](#detailspatch) | `DetailsPatch` | xeyr | — |  |
| `waitCrew` | boolean | `Boolean` | xeyr | — | "Ekipaj gözləyir" siyahısına əlavə et / çıxar |

<details><summary>Nümunə JSON</summary>

```json
{
  "status": "closed",
  "outcome": "done",
  "manualReason": "Həkim ratsiya ilə bildirdi"
}
```

</details>

### TransferRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `to` | string | `String` | bəli | — | Dispetçerin ID-si |

### RegistryLookupRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `fin` | string | `String` | bəli | — | 7 simvol |

### NoteCreateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `text` | string | `String` | bəli | — |  |

### MessageCreateRequest

Mətn və ya səs (səs əvvəlcə yüklənir).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `text` | string | `String` | xeyr | — |  |
| `voice` | [Voice](#voice) | `Voice` | xeyr | bəli |  |

### FamilyReplyRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `memberId` | string | `String` | bəli | — |  |
| `reply` | string | `String` | bəli | — |  |

### HoldRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `held` | boolean | `Boolean` | bəli | — |  |

### DialRequest

Geri zəng.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `number` | string | `String` | bəli | — |  |
| `callId` | string | `String` | xeyr | bəli | Yoxdursa server nömrənin açıq çağırışına bağlayır |

### PhoneOutcomeRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `outcome` | enum [PhoneOutcome](#enum-phoneoutcome) | `PhoneOutcome` | bəli | — |  |
| `callId` | string | `String` | xeyr | bəli | outcome = repeat üçün məcburi |

### PresenceRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `presence` | enum [Presence](#enum-presence) | `Presence` | bəli | — | ready | busy | break |

### ReasonCreateRequest

Yeni çağırış növü (müdir). Eyni ad (böyük-kiçik hərf fərqi nəzərə alınmır) → 409.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `label` | string | `String` | bəli | — | 2–60 simvol |
| `redFlag` | boolean | `Boolean` | bəli | — | Qırmızı / Sadə |
| `citizen` | boolean | `Boolean` | xeyr | — | Vətəndaş tətbiqində göstər (verilməsə false; müdir ekranında default true) |

<details><summary>Nümunə JSON</summary>

```json
{
  "label": "Suda boğulma",
  "redFlag": true,
  "citizen": true
}
```

</details>

### ReasonUpdateRequest

Dəyişən sahələr. Sabit növün adı dəyişmir (400), "other" söndürülmür və vətəndaş tətbiqindən çıxarılmır (400).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `label` | string | `String` | xeyr | — | Yalnız müdirin əlavə etdiyi növdə |
| `redFlag` | boolean | `Boolean` | xeyr | — |  |
| `active` | boolean | `Boolean` | xeyr | — |  |
| `citizen` | boolean | `Boolean` | xeyr | — | Vətəndaş tətbiqində göstər |

<details><summary>Nümunə JSON</summary>

```json
{
  "redFlag": true,
  "citizen": false
}
```

</details>

### DeskRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `desk` | enum [Desk](#enum-desk) | `Desk` | bəli | — |  |

### MedicationCreateRequest


| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | bəli | — |  |
| `dose` | string | `String` | bəli | — |  |
| `times` | string (HH:mm)[] | `List<String>` | bəli | — |  |
| `amounts` | { "HH:mm": number } | `Map<String, Double>` | xeyr | — |  |
| `meal` | enum [Meal](#enum-meal) | `Meal` | bəli | — |  |
| `days` | integer[] | `List<Integer>` | bəli | — |  |
| `start` | string (YYYY-MM-DD) | `LocalDate` | bəli | — |  |
| `end` | string (YYYY-MM-DD) | `LocalDate` | xeyr | bəli |  |

<details><summary>Nümunə JSON</summary>

```json
{
  "name": "Metformin",
  "dose": "500 mg",
  "times": [
    "09:00",
    "21:00"
  ],
  "amounts": {
    "09:00": 2
  },
  "meal": "before",
  "days": [
    0,
    1,
    2,
    3,
    4,
    5,
    6
  ],
  "start": "2026-11-26",
  "end": null
}
```

</details>

### MedicationUpdateRequest

Dəyişən sahələr (məs. müddəti uzatmaq).

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `name` | string | `String` | xeyr | — |  |
| `dose` | string | `String` | xeyr | — |  |
| `times` | string (HH:mm)[] | `List<String>` | xeyr | — |  |
| `amounts` | { "HH:mm": number } | `Map<String, Double>` | xeyr | — |  |
| `meal` | enum [Meal](#enum-meal) | `Meal` | xeyr | — |  |
| `days` | integer[] | `List<Integer>` | xeyr | — |  |
| `start` | string (YYYY-MM-DD) | `LocalDate` | xeyr | — |  |
| `end` | string (YYYY-MM-DD) | `LocalDate` | xeyr | bəli |  |

### IntakeRequest

Eyni medId + date + time üçün əvvəlkini əvəz edir.

| Sahə | JSON tipi | Java tipi | Məcburi | null | İzah |
| --- | --- | --- | --- | --- | --- |
| `medId` | string | `String` | bəli | — |  |
| `date` | string (YYYY-MM-DD) | `LocalDate` | bəli | — |  |
| `time` | string (HH:mm) | `String` | bəli | — |  |
| `status` | enum [IntakeStatus](#enum-intakestatus) | `IntakeStatus` | bəli | — |  |

## Endpoint-lər

`{id}` — yolun parametri. "Sorğu" sütunu göndərilən JSON-un class-ıdır, "Cavab" — `200 OK`-da qayıdan. Xəta kodları: `400` yanlış məlumat, `401` giriş yoxdur / səhv, `403` icazə yoxdur, `404` tapılmadı, `409` vəziyyətə uyğun deyil (məs. icazəsiz status keçidi).

### Sessiya

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/auth/login` | token tələb etmir | [LoginRequest](#loginrequest) | [LoginResponse](#loginresponse) və ya [OtpRequiredResponse](#otprequiredresponse) | 400, 401, 403 | Giriş. Dispetçer və müdir: masa (`desk`) + ID + şifrə → `LoginResponse`. Admin: 2 addım — əvvəl `{otpRequired}`, sonra `code` ilə `LoginResponse`. Ekipaj: maşın kodu + planşet şifrəsi (admin verir); maşın xətdə deyilsə (təmir, texniki baxış) 403. |
| POST | `/auth/sima/start` | token tələb etmir | [SimaStartRequest](#simastartrequest) | [SimaStartResponse](#simastartresponse) | — | SİMA sorğusu yaradır |
| GET | `/auth/sima/{requestId}` | token tələb etmir | — | [SimaStatusResponse](#simastatusresponse) | 404 | SİMA statusu (1,5 san.-dən bir) |
| POST | `/auth/identity/verify` | token tələb etmir | [IdentityVerifyRequest](#identityverifyrequest) | [Identity](#identity) | 400 | FİN + vəsiqə ilə şəxsiyyət təsdiqi |
| POST | `/auth/register` | token tələb etmir | [RegisterRequest](#registerrequest) | [LoginResponse](#loginresponse) | 400, 409 | Vətəndaş qeydiyyatı |
| POST | `/auth/otp/request` | token tələb etmir | [OtpRequest](#otprequest) | [SentResponse](#sentresponse) | — | SMS kodu göndər |
| POST | `/auth/otp/verify` | token tələb etmir | [OtpVerifyRequest](#otpverifyrequest) | [VerifiedResponse](#verifiedresponse) | 401 | SMS kodunu yoxla |
| POST | `/auth/password/reset` | token tələb etmir | [PasswordResetRequest](#passwordresetrequest) | [OkResponse](#okresponse) | — | Şifrəni bərpa et (vətəndaş) |
| POST | `/auth/logout` | hamı | — | [OkResponse](#okresponse) | — | Çıxış |
| POST | `/auth/password/change` | işçi | [PasswordChangeRequest](#passwordchangerequest) | [User](#user) | 400 | Şifrəni dəyiş (ilk girişdə məcburi) |

### Admin

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/admin/staff` | admin | — | [Staff](#staff)[] | — | İşçilər |
| POST | `/admin/staff` | admin | [StaffCreateRequest](#staffcreaterequest) | [CredentialsResponse](#credentialsresponse) | 400 | İşçi hesabı yarat (xidməti ID + müvəqqəti şifrə) |
| PATCH | `/admin/staff/{id}` | admin | [StaffUpdateRequest](#staffupdaterequest) | [Staff](#staff) | 404 | Ad, telefon, müdir |
| POST | `/admin/staff/{id}/status` | admin | [StaffStatusRequest](#staffstatusrequest) | [Staff](#staff) | 404, 409 | Blokla / aktivləşdir |
| POST | `/admin/staff/{id}/reset-password` | admin | — | [CredentialsResponse](#credentialsresponse) | 404 | Şifrəni sıfırla |
| PATCH | `/admin/hospitals/{id}` | admin | [HospitalUpdateRequest](#hospitalupdaterequest) | [Hospital](#hospital) | 404 | Təcili qəbul, aktivlik, boş yer |
| POST | `/admin/ambulances` | admin | [AmbulanceCreateRequest](#ambulancecreaterequest) | [Ambulance](#ambulance) | 409 | Yeni ekipaj |
| PATCH | `/admin/ambulances/{id}` | admin | [AmbulanceUpdateRequest](#ambulanceupdaterequest) | [Ambulance](#ambulance) | 404 | Xəttə qaytar / texniki baxış |
| GET | `/admin/audit` | admin | — | [AuditEntry](#auditentry)[] | — | Audit jurnalı (yenidən köhnəyə) |

### Tibbi profil və ailə

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/profile` | vətəndaş | — | [Profile](#profile) | — | Tibbi profil |
| PATCH | `/profile` | vətəndaş | [ProfileUpdateRequest](#profileupdaterequest) | [Profile](#profile) | — | Profili dəyiş |
| POST | `/profile/records` | xəstəxana sistemi | [RecordCreateRequest](#recordcreaterequest) | [Profile](#profile) | — | Tibbi tarixçəyə qeyd |
| GET | `/family` | vətəndaş | — | [FamilyMember](#familymember)[] | — | Ailə üzvləri |
| POST | `/family` | vətəndaş | [FamilyInviteRequest](#familyinviterequest) | [FamilyMember](#familymember) | — | Ailə üzvünü dəvət et |
| POST | `/family/{id}/accept` | vətəndaş | — | [FamilyMember](#familymember) | 404 | Dəvəti qəbul et (demo) |
| PATCH | `/family/{id}` | vətəndaş | [FamilyUpdateRequest](#familyupdaterequest) | [FamilyMember](#familymember) | 404 | Paylaşma ayarları |
| DELETE | `/family/{id}` | vətəndaş | — | [OkResponse](#okresponse) | — | Sil |
| GET | `/family/links` | vətəndaş | — | [FamilyLink](#familylink)[] | — | Təcili əlaqəsi olduğum şəxslər |
| POST | `/family/links` | vətəndaş | [FamilyJoinRequest](#familyjoinrequest) | [FamilyLink](#familylink) | 400, 404, 409 | Kodla müraciət |
| DELETE | `/family/links/{id}` | vətəndaş | — | [OkResponse](#okresponse) | — | Müraciəti sil |

### Resurslar

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/hospitals` | hamı | — | [Hospital](#hospital)[] | — | Xəstəxanalar (adminə deaktivlər də) |
| GET | `/pharmacies` | vətəndaş | — | [Pharmacy](#pharmacy)[] | — | Yaxın apteklər |
| GET | `/ambulances` | hamı | — | [Ambulance](#ambulance)[] | — | Ekipajlar (işçiyə activeCall ilə) |
| GET | `/geo/search` | dispetçer, vətəndaş | — | [Place](#place)[] | — | Ünvan axtarışı: `?q=nizami 45` |

### Çağırış növləri

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/reasons` | hamı | — | [Reason](#reason)[] | — | Çağırış növləri: vətəndaşa (token olmadan da) aktiv + `citizen`, dispetçerə aktivlər, müdirə hamısı |
| POST | `/reasons` | müdir | [ReasonCreateRequest](#reasoncreaterequest) | [Reason](#reason) | 400, 403, 409 | Yeni növ: ad, Qırmızı / Sadə, vətəndaş tətbiqində |
| PATCH | `/reasons/{id}` | müdir | [ReasonUpdateRequest](#reasonupdaterequest) | [Reason](#reason) | 400, 403, 404, 409 | Qırmızı / Sadə, aktiv, vətəndaş tətbiqində, ad |

### Çağırışlar

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/calls` | dispetçer, müdir, ekipaj | — | [SosCall](#soscall)[] | — | Dispetçerə: özününkülər + öz masasının pending-ləri; müdirə: hamısı; ekipaja: yalnız öz maşınına göndərilmiş aktiv çağırışlar + son 24 saatda bağladıqları |
| GET | `/calls/mine` | vətəndaş | — | [SosCall](#soscall)[] | — | Vətəndaşın çağırışları |
| POST | `/calls` | vətəndaş | [CallCreateRequest](#callcreaterequest) | [SosCall](#soscall) | 400 | SOS göndər |
| POST | `/calls/phone` | zəng dispetçeri | [PhoneCallCreateRequest](#phonecallcreaterequest) | [SosCall](#soscall) | 400, 403 | Zəng vərəqəsindən çağırış |
| PATCH | `/calls/{id}` | dispetçer (sahibi), ekipaj (öz maşını) | [CallUpdateRequest](#callupdaterequest) | [SosCall](#soscall) | 400, 403, 404, 409 | Dispetçer: status, ekipaj, ünvan, dərəcə (Qırmızı / Sadə), imtina, əl ilə bağlama... Ekipaj yalnız `status` (+ bağlayanda `outcome`) göndərə bilər və yalnız bu keçidlər: on-way → arrived; arrived → closed (outcome done) və ya hosp-request; hosp-selected → transporting; transporting → closed (outcome hospitalized). Başqa sahə və ya keçid → 409, başqa maşının çağırışı → 403 |
| POST | `/calls/{id}/accept` | tətbiq dispetçeri | — | [SosCall](#soscall) | 409 | Qəbul et (pending → accepted) |
| POST | `/calls/{id}/cancel` | vətəndaş | — | [SosCall](#soscall) | 404, 409 | Ləğv et (yalnız pending / accepted / on-way) |
| POST | `/calls/{id}/transfer` | müdir | [TransferRequest](#transferrequest) | [SosCall](#soscall) | 404 | Başqa dispetçerə ötür |
| POST | `/calls/{id}/notes` | dispetçer, müdir | [NoteCreateRequest](#notecreaterequest) | [SosCall](#soscall) | 400, 403 | Daxili qeyd |
| POST | `/calls/{id}/messages` | vətəndaş, dispetçer | [MessageCreateRequest](#messagecreaterequest) | [SosCall](#soscall) | 400 | Yazışma |
| POST | `/calls/{id}/family-replies` | ailə üzvü | [FamilyReplyRequest](#familyreplyrequest) | [SosCall](#soscall) | 400 | SOS-a cavab |
| POST | `/registry/lookup` | zəng dispetçeri | [RegistryLookupRequest](#registrylookuprequest) | [RegistryPerson](#registryperson) | 400, 404 | FİN ilə reyestr |

### Telefoniya və komanda

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/phone/calls` | dispetçer, müdir | — | [PhoneCall](#phonecall)[] | — | Zənglər (dispetçerə özününkülər, müdirə komanda) |
| POST | `/phone/calls/{id}/answer` | zəng dispetçeri | — | [PhoneCall](#phonecall) | — | Cavab ver |
| POST | `/phone/calls/{id}/hold` | dispetçer | [HoldRequest](#holdrequest) | [PhoneCall](#phonecall) | — | Gözlət / davam |
| POST | `/phone/calls/{id}/end` | dispetçer | — | [PhoneCall](#phonecall) | — | Bitir |
| POST | `/phone/calls/{id}/reject` | zəng dispetçeri | — | [RejectPhoneResponse](#rejectphoneresponse) | 409 | Rədd et → başqa hazır dispetçerə |
| POST | `/phone/calls/{id}/outcome` | dispetçer | [PhoneOutcomeRequest](#phoneoutcomerequest) | [PhoneCall](#phonecall) | 400, 404 | Çağırış yaranmayan zəngin nəticəsi |
| POST | `/phone/calls` | dispetçer | [DialRequest](#dialrequest) | [PhoneCall](#phonecall) | 400, 403 | Geri zəng |
| PUT | `/staff/me/presence` | dispetçer, müdir | [PresenceRequest](#presencerequest) | [PresenceResponse](#presenceresponse) | — | İş vəziyyəti |
| GET | `/team` | müdir | — | [TeamMember](#teammember)[] | — | Komanda |
| PUT | `/team/{id}/desk` | müdir | [DeskRequest](#deskrequest) | [TeamMember](#teammember) | 403 | Dispetçerin masası |

### Dərmanlar və bildirişlər

| Metod | Yol | Kim | Sorğu | Cavab | Xətalar | İzah |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/medications` | vətəndaş | — | [Medication](#medication)[] | — | Dərmanlar |
| POST | `/medications` | vətəndaş | [MedicationCreateRequest](#medicationcreaterequest) | [Medication](#medication) | — | Dərman əlavə et |
| PATCH | `/medications/{id}` | vətəndaş | [MedicationUpdateRequest](#medicationupdaterequest) | [Medication](#medication) | 404 | Dəyiş |
| DELETE | `/medications/{id}` | vətəndaş | — | [OkResponse](#okresponse) | — | Sil |
| GET | `/intakes` | vətəndaş | — | [Intake](#intake)[] | — | Qəbullar (ən azı son 7 gün) |
| PUT | `/intakes` | vətəndaş | [IntakeRequest](#intakerequest) | [Intake](#intake) | — | Dozanı qeyd et |
| GET | `/notifications` | hamı | — | [Notification](#notification)[] | — | Bildirişlər (yenidən köhnəyə) |
| POST | `/notifications/read` | hamı | — | [OkResponse](#okresponse) | — | Hamısını oxunmuş et |

### Çağırışın status keçidləri (server yoxlamalıdır)

| Haradan | Hara | Kim |
| --- | --- | --- |
| `pending` | `accepted` | tətbiq dispetçeri (`POST /calls/{id}/accept`) |
| `pending / accepted` | `on-way` | dispetçer (`ambulanceId` lazımdır; pending-dən birbaşa — əvvəl accepted sayılır) |
| `on-way` | `arrived` | həkimin planşeti / GPS |
| `on-way / arrived` | `hosp-request` | həkim (planşet); ehtiyat: dispetçer ("ratsiya ilə") |
| `hosp-request` | `hosp-selected` | dispetçer (`hospitalId` məcburi) — icazə verdi |
| `hosp-request` | `arrived` | dispetçer — icazə vermədi (event `hosp-denied`) |
| `hosp-selected` | `transporting` | həkim |
| `arrived / transporting` | `closed + done / hospitalized` | həkim çağırışı bağlayır; ehtiyat: dispetçer `manualReason` ilə |
| `istənilən açıq` | `closed + refused / doctor-refused` | dispetçer (imtina vərəqəsi, `refusal.byName` məcburi). `refused` yalnız ekipaj çatmamış, `doctor-refused` yalnız yerində |
| `pending / accepted / on-way` | `closed + cancelled` | vətəndaş (`POST /calls/{id}/cancel`) |

Başqa keçid → `409`. Dispetçer panelində `on-way`, `arrived`, `hosp-selected`, `transporting` hamısı **"İcrada"** kimi görünür, `hosp-request` — **"İcazə"**. Müdir, vətəndaş və ailə ətraflı statusları görür.

## Real-time (WebSocket)

Qoşulma: `VITE_WS_URL?token=<token>`. Server JSON göndərir, frontend heç nə göndərmir. Hər mesajda `channel` və `type` var:

| channel | type | Əlavə sahə | Kim alır |
| --- | --- | --- | --- |
| `calls` | `call.upserted` | `call`: [SosCall](#soscall) (tam obyekt) | müdir — hamısı; dispetçer — özününkülər və masasının pending-ləri; vətəndaş — özününkülər |
| `notifications` | `notification.created` | `notification`: [Notification](#notification) | sahibi |
| `family` | `link.updated` | `link`: [FamilyLink](#familylink) | müraciət edən |
| `phone` | `phone.updated` | `phoneCall`: [PhoneCall](#phonecall) | dispetçer, müdir |
| `staff` | `staff.updated` | `member`: [TeamMember](#teammember) | dispetçerin özü (masası dəyişəndə) |
| `reasons` | `reason.upserted` | `reason`: [Reason](#reason) | dispetçer və müdirlər (deaktiv edilən növ siyahıdan çıxır); vətəndaş tətbiqi siyahını SOS ekranı açılanda `GET /reasons` ilə alır |

```json
{ "channel": "calls", "type": "call.upserted", "call": { "id": "sos-172", "status": "on-way", "...": "..." } }
```

## Diqqət: hələ razılaşdırılmalı olanlar

- **Fayl yükləmə** (səs, şəkil): JSON ilə deyil, `multipart/form-data` endpoint-i lazımdır (məs. `POST /uploads` → `{ url }`). Frontend sonra `voice.url`-ə bu URL-i yazacaq.
- **Reyestr tarixləri** (`dd.MM.yyyy`) hazırda mətndir. ISO-ya (`YYYY-MM-DD`) keçmək istəsəniz, frontend dəyişikliyi kiçikdir — əvvəlcədən deyin.
- **`rank`** sahəsi `role` ilə eynidir (köhnədən qalıb). Backend sadəcə `role`-u təkrarlaya bilər.
- **Zəng yazısının audiosu**: `GET /phone/calls/{id}/recording` sonra əlavə olunacaq.
- **Həkim planşeti** (ekipaj tətbiqi) hələ yoxdur: `arrived`, `hosp-request`, `transporting`, `closed` addımlarını o göndərəcək. Onun endpoint-ləri ayrıca razılaşdırılacaq.
