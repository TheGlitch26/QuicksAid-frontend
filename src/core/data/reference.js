import { t } from '../i18n';
import { toLatLng } from '../utils/geo';
import { CALL_STATES, OPEN_STATUSES, callStatusLabel } from './callStatus';

// Sabit məlumat (reference data). Həm UI, həm mock server istifadə edir.
// label-lər Azərbaycan dilindədir və tərcümə açarı kimi işləyir: ekranda t(label) ilə göstərilir.
export const symptoms = [
  { id: 'chest', label: 'Sinə ağrısı', icon: 'heart-pulse' },
  { id: 'breath', label: 'Nəfəs darlığı', icon: 'lungs' },
  { id: 'bleeding', label: 'Güclü qanaxma', icon: 'droplet' },
  { id: 'injury', label: 'Travma, yıxılma', icon: 'cross' },
  { id: 'infarct', label: 'İnfarkt', icon: 'heart-pulse' },
  { id: 'stroke', label: 'İnsult-qanaxma', icon: 'brain' },
  { id: 'heartpain', label: 'Ürək ağrısı', icon: 'activity' },
  { id: 'burn', label: 'Yanıq', icon: 'flame' },
  { id: 'choking', label: 'Boğulma', icon: 'alert-circle' },
  { id: 'seizure', label: 'Qıcolma', icon: 'zap' },
  { id: 'fever', label: 'Temperatur', icon: 'thermometer' },
  { id: 'childbirth', label: 'Doğuş', icon: 'baby' },
  { id: 'pregnancy', label: 'Hamiləlik patologiyası', icon: 'baby' },
  { id: 'pressure', label: 'Arterial təzyiq', icon: 'activity' },
  { id: 'car', label: 'Avtoqəza', icon: 'car' },
  { id: 'pedestrian', label: 'Piyada vurma', icon: 'walk' },
  { id: 'co', label: 'Dəm qazı', icon: 'wind' },
  { id: 'other', label: 'Digər', icon: 'aid' },
];

// Bu şikayətlərdə təcili olmayan xidmət (evə həkim, tibbi nəqliyyat) seçilsə, istifadəçiyə xəbərdarlıq göstərilir.
export const SEVERE_SYMPTOMS = ['chest', 'breath', 'bleeding', 'choking', 'infarct', 'stroke', 'heartpain', 'co', 'childbirth', 'seizure', 'pedestrian', 'car'];

// Dispetçerin zəng vərəqəsində əlavə səbəblər (vətəndaşın SOS ekranında yoxdur). Siyahı əvvəl kağızda saxlanılırdı.
export const EXTRA_REASONS = [
  { id: 'allergy', label: 'Allergik reaksiya', icon: 'alert-circle' },
  { id: 'nosebleed', label: 'Burun qanaxması', icon: 'droplet' },
  { id: 'foreign', label: 'Çeçəmə (yad cisim)', icon: 'alert-circle' },
  { id: 'febrile', label: 'Febril qıcolma', icon: 'thermometer' },
  { id: 'heatstroke', label: 'Günvurma', icon: 'thermometer' },
  { id: 'animal', label: 'Heyvan dişləməsi', icon: 'alert-circle' },
  { id: 'insect', label: 'Həşərat sancması', icon: 'alert-circle' },
  { id: 'snake', label: 'İlan dişləməsi', icon: 'alert-circle' },
  { id: 'poison', label: 'İnhalyasion zəhərlənmə', icon: 'wind' },
  { id: 'abdominal', label: 'Qarın ağrısı', icon: 'activity' },
  { id: 'fracture', label: 'Sınıq və çıxıqlar', icon: 'cross' },
  { id: 'headache', label: 'Baş ağrısı', icon: 'brain' },
];
export const callReasons = [...symptoms, ...EXTRA_REASONS];
export const findReason = (id) => callReasons.find((item) => item.id === id) ?? null;

// Statuslar: bax core/data/callStatus.js (vahid sistem). Köhnə idxallar üçün saxlanılır.
export const STATUS_FLOW = OPEN_STATUSES;
export const STATUS_LABELS = { ...Object.fromEntries(Object.entries(CALL_STATES).map(([key, value]) => [key, value.label])), closed: 'Tamamlandı' };
export const statusLabel = callStatusLabel;

export const PROVIDER_LABELS = { government: 'Dövlət', private: 'Özəl' };
export const PROVIDERS = [
  { id: 'government', label: 'Dövlət' },
  { id: 'private', label: 'Özəl' },
];

// Xidmət növləri: əvvəl dövlət / özəl, sonra həmin bölmənin xidməti seçilir.
// urgent: false → təcili yardım deyil. hospital: 'destination' (xəstə ora aparılır) | 'clinic' (həkim oradan gəlir) | null.
// Qiymət yalnız nümunədir — real qiyməti backend verməlidir.
export const SERVICES = [
  { id: 'ambulance', provider: 'government', label: 'Ambulans', hint: 'Standart təcili yardım briqadası', icon: 'ambulance', urgent: true, hospital: 'destination', price: null },
  { id: 'moto', provider: 'government', label: 'Moto-Tibb Briqadası', hint: 'Tıxacda ən tez çatan ilk yardım', icon: 'moto', urgent: true, hospital: null, price: null },
  { id: 'air', provider: 'government', label: 'Hava Təcili Tibbi Yardımı', hint: 'Helikopter: uzaq və çətin ərazilər üçün', icon: 'helicopter', urgent: true, hospital: 'destination', price: null },
  { id: 'disaster', provider: 'government', label: 'Fövqəladə Tibbi Briqada', hint: 'Bir neçə zərərçəkən olan hadisələr üçün', icon: 'users', urgent: true, hospital: 'destination', price: null },
  { id: 'ambulance', provider: 'private', label: 'Ambulans', hint: 'Özəl klinikanın təcili briqadası', icon: 'ambulance', urgent: true, hospital: 'destination', price: '20 AZN' },
  { id: 'doctor', provider: 'private', label: 'Evə həkim çağırışı', hint: 'Təcili olmayan hallar üçün evdə müayinə', icon: 'stethoscope', urgent: false, hospital: 'clinic', price: 'Qiyməti klinika təyin edir' },
  { id: 'transport', provider: 'private', label: 'Tibbi Nəqliyyat', hint: 'Xəstənin xəstəxanaya və ya evə aparılması', icon: 'van', urgent: false, hospital: 'destination', price: 'Qiyməti klinika təyin edir' },
];

export const servicesFor = (provider) => SERVICES.filter((item) => item.provider === provider);
export const findService = (provider, id) => SERVICES.find((item) => item.provider === provider && item.id === id) ?? null;
export const serviceOf = (item) => findService(item.provider, item.service) ?? findService(item.provider, 'ambulance');

// Evə həkim çağırışı üçün ixtisaslar. Real siyahını backend klinikalardan verməlidir.
export const PATIENT_TYPES = [
  { id: 'adult', label: 'Böyük' },
  { id: 'child', label: 'Uşaq' },
];
export const SPECIALTIES = [
  { id: 'therapist', label: 'Terapevt' },
  { id: 'pediatrician', label: 'Pediatr' },
  { id: 'cardiologist', label: 'Kardioloq' },
  { id: 'neurologist', label: 'Nevroloq' },
  { id: 'ent', label: 'LOR' },
  { id: 'traumatologist', label: 'Travmatoloq' },
  { id: 'auto', label: 'Bilmirəm, klinika seçsin' },
];
export const specialtyLabel = (id) => t(SPECIALTIES.find((item) => item.id === id)?.label ?? '');
// Böyük üçün terapevt, uşaq üçün pediatr avtomatik seçilir.
export const defaultSpecialty = (patientType) => (patientType === 'child' ? 'pediatrician' : 'therapist');
// Şikayətə görə tövsiyə (yalnız təklifdir, istifadəçi dəyişə bilər).
const SYMPTOM_SPECIALTY = { chest: 'cardiologist', breath: 'therapist', bleeding: 'traumatologist', burn: 'traumatologist', choking: 'ent', injury: 'traumatologist' };
export const suggestedSpecialty = (symptomId) => SYMPTOM_SPECIALTY[symptomId] ?? null;

export const COUNTDOWN_OPTIONS = [5, 10, 15, 30]; // saniyə
export const FAMILY_REPLIES = ['Zəng edirəm', 'Yoldayam', '103-ə bildirdim'];
export const BLOOD_GROUPS = ['0(I) Rh+', '0(I) Rh−', 'A(II) Rh+', 'A(II) Rh−', 'B(III) Rh+', 'B(III) Rh−', 'AB(IV) Rh+', 'AB(IV) Rh−'];
export const WEEKDAYS = ['B.', 'B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.']; // indeks = Date.getDay()

// Demo xəritədə istifadəçinin yeri (faiz koordinatı). Real GPS gələndə lat/lng ilə əvəz olunacaq.
export const USER_POSITION = { x: 46, y: 60, ...toLatLng({ x: 46, y: 60 }) };

// İşçi rolları və statusları (admin paneli).
// role: admin | manager (müdir / baş tibb bacısı) | dispatcher. Dispetçerin masası (desk) hansı tabın açıq olacağını təyin edir.
export const STAFF_RANKS = { dispatcher: 'Dispetçer', manager: 'Müdir', admin: 'Admin' };
export const DESKS = {
  phone: { label: 'Zəng dispetçeri', tab: 'Zənglər', icon: 'phone' },
  app: { label: 'Tətbiq dispetçeri', tab: 'Tətbiq', icon: 'smartphone' },
};
export const deskLabel = (member) => (member?.role === 'manager' ? 'Müdir' : member?.role === 'admin' ? 'Admin' : DESKS[member?.desk]?.label ?? 'Dispetçer');
// Dispetçerin iş vəziyyəti (zəng paneli). Növbəyə yalnız "Hazır" olanlara zəng gəlir.
export const PRESENCE = {
  ready: { label: 'Hazır', tone: 'green' },
  busy: { label: 'Məşğul', tone: 'amber' },
  break: { label: 'Fasilə', tone: 'blue' },
  offline: { label: 'Xətdə deyil', tone: 'neutral' },
};
export const STAFF_STATUS = {
  active: { label: 'Aktiv', tone: 'green' },
  invited: { label: 'Dəvət edilib', tone: 'blue' },
  blocked: { label: 'Bloklanıb', tone: 'red' },
};

// Bakı rayonları (zəng vərəqəsində ünvan). x, y — demo xəritədə təxmini mərkəz; real ünvanı backend geokodlayacaq.
export const DISTRICTS = [
  { id: 'binagadi', label: 'Binəqədi', x: 30, y: 26 },
  { id: 'xatai', label: 'Xətai', x: 66, y: 66 },
  { id: 'xazar', label: 'Xəzər', x: 90, y: 40 },
  { id: 'qaradag', label: 'Qaradağ', x: 12, y: 86 },
  { id: 'narimanov', label: 'Nərimanov', x: 58, y: 42 },
  { id: 'nasimi', label: 'Nəsimi', x: 40, y: 46 },
  { id: 'nizami', label: 'Nizami', x: 70, y: 48 },
  { id: 'pirallahi', label: 'Pirallahı', x: 94, y: 16 },
  { id: 'sabunchu', label: 'Sabunçu', x: 62, y: 20 },
  { id: 'sabail', label: 'Səbail', x: 38, y: 70 },
  { id: 'suraxani', label: 'Suraxanı', x: 80, y: 30 },
  { id: 'yasamal', label: 'Yasamal', x: 24, y: 56 },
];
// "Başqası üçün" çağırışda zəng edənin xəstəyə münasibəti.
export const RELATIONS = { relative: 'Qohum', neighbor: 'Qonşu', passerby: 'Yoldan keçən', other: 'Digər' };
export const districtOf = (id) => DISTRICTS.find((item) => item.id === id) ?? null;
// Nəqliyyat növlərinin xəritə rəngi (filtr düymələri də eyni rəngdədir). color → CSS dəyişəni (core/theme/tokens.js → vc*).
// Forma: dövlət — dördbucaq, özəl — dairə. Boş ekipaj parlaq + yaşıl nöqtə, dolu ekipaj solğun + statusun rəngində nöqtə.
export const VEHICLE_COLORS = { ambulance: 'vc-ambulance', moto: 'vc-moto', air: 'vc-air', disaster: 'vc-disaster', doctor: 'vc-doctor', transport: 'vc-transport' };
export const vehicleColor = (service) => `var(--${VEHICLE_COLORS[service] ?? 'vc-ambulance'})`;

// Çağırış yaranmayan zəngin nəticəsi (zəng yazılarında protokolun yerində görünür).
export const PHONE_OUTCOMES = {
  info: { label: 'Məlumat zəngi', icon: 'info' },
  repeat: { label: 'Təkrar zəng', icon: 'refresh' },
  false: { label: 'Səhv / yalan zəng', icon: 'x' },
  silent: { label: 'Səssiz zəng', icon: 'volume-off' },
};

export const GENDERS = [
  { value: 'male', label: 'Kişi' },
  { value: 'female', label: 'Qadın' },
];

// Xəstəxananın təcili qəbul imkanı. Boş yer və şöbə saxlanmır: yeri dispetçer / ekipaj xəstəxana ilə danışıb dəqiqləşdirir.
export const EMERGENCY_STATUS = {
  open: { label: 'Qəbul edir', tone: 'green' },
  limited: { label: 'Məhdud', tone: 'amber' },
  closed: { label: 'Qəbul yoxdur', tone: 'red' },
};
export const emergencyOf = (hospital) => EMERGENCY_STATUS[hospital?.emergency] ?? EMERGENCY_STATUS.open;
