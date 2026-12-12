// Demo "verilənlər bazası" üçün seed. Yalnız mockApi istifadə edir — UI bu faylı birbaşa import etmir.
import { demoIdPhoto } from '../utils/demoPhoto';
import { assessLevel, seedReasons } from './triage';
import { callReasons, symptoms } from './reference';
import { toLatLng } from '../utils/geo';
import { dateKey } from '../utils/format';

const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
let counter = 0;
const uid = (prefix) => `${prefix}-seed-${(counter += 1)}`;
const symptomLabel = (id) => callReasons.find((item) => item.id === id)?.label ?? id;

export const demoUser = { id: 'u-1', role: 'user', name: 'Nigar Həsənova', phone: '+994 50 555 12 34' };
export const demoDispatcher = { id: 'd-1', role: 'dispatcher', name: 'Fəridə Dadaşova' };

// İşçilər: admin, müdir (baş tibb bacısı) və dispetçerlər. Dispetçerin masası (desk): phone — 103 zəngləri, app — tətbiqdən SOS.
// managerId — dispetçerin bağlı olduğu müdir (admin təyin edir). password yalnız demo üçündür — real sistemdə server heş saxlayır.
// Bütün adlar və nömrələr uydurmadır.
const member = (id, login, name, desk, presence, extra = {}) => ({
  id, role: 'dispatcher', rank: 'dispatcher', desk, managerId: 'mgr-1', login, name,
  phone: `+994 12 400 ${login ? login.slice(-2) : '00'} ${String(10 + id.length * 7).slice(-2)}`,
  status: 'active', presence, mustChangePassword: false, password: 'demo1234', lastLoginAt: ago(30), createdAt: ago(60 * 24 * 120), ...extra,
});

const staff = [
  { id: 'adm-1', role: 'admin', rank: 'admin', desk: null, managerId: null, login: 'ADM-0001', name: 'Rəşad Məmmədov', phone: '+994 12 400 00 01', status: 'active', presence: 'offline', mustChangePassword: false, password: 'admin1234', lastLoginAt: ago(60 * 26), createdAt: ago(60 * 24 * 200) },
  { id: 'mgr-1', role: 'manager', rank: 'manager', desk: null, managerId: null, login: 'MDR-0001', name: 'Səadət Kərimli', phone: '+994 12 400 00 11', status: 'active', presence: 'ready', mustChangePassword: false, password: 'demo1234', lastLoginAt: ago(60 * 3), createdAt: ago(60 * 24 * 400) },
  // Tətbiq dispetçerləri (5)
  member('d-1', 'DSP-0103', 'Fəridə Dadaşova', 'app', 'ready', { lastLoginAt: ago(40) }),
  member('d-6', 'DSP-0131', 'Aynur Səlimova', 'app', 'busy'),
  member('d-7', 'DSP-0132', 'Tural Nəbiyev', 'app', 'ready'),
  member('d-8', 'DSP-0133', 'Könül Babayeva', 'app', 'break'),
  member('d-9', 'DSP-0134', 'Vüsal Hacıyev', 'app', 'offline'),
  // Zəng dispetçerləri (10)
  member('d-2', 'DSP-0117', 'Orxan Quliyev', 'phone', 'ready', { lastLoginAt: ago(60 * 9) }),
  member('d-10', 'DSP-0141', 'Gülşən Əlizadə', 'phone', 'busy'),
  member('d-11', 'DSP-0142', 'Ramil Cəfərov', 'phone', 'ready'),
  member('d-12', 'DSP-0143', 'Sevda Musayeva', 'phone', 'busy'),
  member('d-13', 'DSP-0144', 'Elnur Bağırov', 'phone', 'ready'),
  member('d-14', 'DSP-0145', 'Nurlana Zeynalova', 'phone', 'break'),
  member('d-15', 'DSP-0146', 'Cavid Rüstəmov', 'phone', 'ready'),
  member('d-16', 'DSP-0147', 'Lamiyə Qafarova', 'phone', 'busy'),
  member('d-17', 'DSP-0148', 'Anar Süleymanlı', 'phone', 'offline'),
  member('d-18', 'DSP-0149', 'Pərvin Allahverdiyeva', 'phone', 'offline'),
  // Digər vəziyyətlər (admin paneli üçün nümunə)
  { ...member('d-3', 'DSP-0124', 'Səbinə Əhmədova', 'phone', 'offline'), status: 'invited', mustChangePassword: true, password: 'Tmp-4821', lastLoginAt: null, createdAt: ago(60 * 20) },
  { ...member('d-4', 'DSP-0098', 'Elçin Rzayev', 'app', 'offline'), status: 'blocked', lastLoginAt: ago(60 * 24 * 40), createdAt: ago(60 * 24 * 300) },
];
const staffName = (id) => staff.find((item) => item.id === id)?.name ?? null;


const audit = [
  { id: 'au-3', at: ago(60 * 20), actor: 'Rəşad Məmmədov', action: 'Dispetçer dəvət edildi', target: 'Səbinə Əhmədova (DSP-0124)' },
  { id: 'au-2', at: ago(60 * 24 * 3), actor: 'Rəşad Məmmədov', action: 'Ekipaj texniki baxışa göndərildi', target: 'TTY-05' },
  { id: 'au-1', at: ago(60 * 24 * 40), actor: 'Rəşad Məmmədov', action: 'Hesab bloklandı', target: 'Elçin Rzayev (DSP-0098)' },
];

const event = (type, minutesAgo, actor, text, params) => ({ id: uid('e'), type, at: ago(minutesAgo), actor, text, params });

// Protokol nömrəsi: hər çağırışa ardıcıl verilir (onların sistemindəki kimi 9 rəqəm).
let protocolSeq = 70300;
export const nextProtocolSeed = () => protocolSeq;
const protocol = () => `26${String((protocolSeq += 1)).padStart(7, '0')}`;

// stages: SOS-dan neçə dəqiqə sonra hansı mərhələ baş verib (yoxdursa, o mərhələyə çatmayıb).
// outcome: bağlanmış çağırışın nəticəsi — done | hospitalized | refused. source: app (tətbiq) | phone (103 zəngi).
function seedCall({ stages = {}, start, symptomId, name, ambulanceId, outcome = 'done', source = 'app', dispatcherId = 'd-1', ...rest }) {
  const actor = staffName(dispatcherId) ?? demoDispatcher.name;
  const events = [event('created', start, source === 'phone' ? actor : name, source === 'phone' ? 'Zəng qəbul edildi, çağırış yaradıldı' : 'SOS göndərildi')];
  if (stages.accepted != null) events.push(event('accepted', start - stages.accepted, actor, 'Dispetçer qəbul etdi: {name}', { name: actor }));
  if (stages.onWay != null) events.push(event('on-way', start - stages.onWay, actor, '{unit} yola salındı', { unit: ambulanceId }));
  if (stages.arrived != null) events.push(event('arrived', start - stages.arrived, ambulanceId, 'Ekipaj yerə çatdı'));
  if (stages.hospRequest != null) events.push(event('hosp-request', start - stages.hospRequest, ambulanceId, 'Ekipaj hospitalizasiya üçün icazə istəyir'));
  if (stages.hospSelected != null) events.push(event('hosp-selected', start - stages.hospSelected, actor, 'Xəstəxana seçildi: {hospital}', { hospital: rest.hospitalShort ?? '' }));
  if (stages.transporting != null) events.push(event('transporting', start - stages.transporting, ambulanceId, 'Xəstə xəstəxanaya aparılır'));
  if (stages.closed != null) events.push(event('closed', start - stages.closed, actor, outcome === 'refused' ? 'Xəstə təcili yardımdan imtina etdi' : outcome === 'hospitalized' ? 'Xəstə xəstəxanaya təhvil verildi' : 'Çağırış bağlandı'));
  const status =
    stages.closed != null ? 'closed'
    : stages.transporting != null ? 'transporting'
    : stages.hospSelected != null ? 'hosp-selected'
    : stages.hospRequest != null ? 'hosp-request'
    : stages.arrived != null ? 'arrived'
    : stages.onWay != null ? 'on-way'
    : stages.accepted != null || source === 'phone' ? 'accepted'
    : 'pending';
  const triage = assessLevel(symptomId, rest.note);
  const { hospitalShort, ...fields } = rest;

  return {
    userId: null,
    duplicate: false,
    voice: null,
    service: 'ambulance',
    doctor: null,
    medical: null,
    cancelled: false,
    note: '',
    familyReplies: [],
    notes: [],
    photo: source === 'app' ? demoIdPhoto(name) : null,
    // Dərəcə: Qırmızı / Sadə. Yeni (qəbul mərhələsindəki) çağırışın dərəcəsi hələ dispetçer tərəfindən təsdiqlənməyib.
    redFlag: triage.redFlag,
    suggestedRedFlag: triage.redFlag,
    levelConfirmed: !['pending', 'accepted'].includes(status),
    triageFlags: triage.flags,
    phone: `+994 50 ${String(400 + (counter % 500)).padStart(3, '0')} ${String(10 + (counter % 89)).padStart(2, '0')} ${String(20 + (counter % 79)).padStart(2, '0')}`,
    reason: `${symptomLabel(symptomId)} · nümunə triaj qaydası`,
    summary: `${symptomLabel(symptomId)} üçün çağırış.`,
    ...fields,
    protocol: protocol(),
    source,
    dispatcherId: status === 'pending' ? null : dispatcherId,
    dispatcherName: status === 'pending' ? null : actor,
    outcome: status === 'closed' ? outcome : null,
    name,
    symptomId,
    symptom: symptomLabel(symptomId),
    ambulanceId,
    createdAt: ago(start),
    status,
    events,
    messages: rest.note ? [{ id: uid('cm'), from: 'user', text: rest.note, at: ago(start) }] : [],
  };
}

// Hər tipdə siyahı istifadəçiyə məsafəyə görə sıralıdır: ilk element ən yaxındır. x, y — demo xəritə koordinatı.
const hospitals = [
  { id: 'gov-1', type: 'government', name: 'Respublika Təcili Yardım Xəstəxanası', short: 'Respublika Təcili Yardım', distance: 2.1, eta: 7, address: 'Xətai prospekti 19', emergency: 'open', x: 38, y: 34 },
  { id: 'gov-2', type: 'government', name: 'Mərkəzi Şəhər Xəstəxanası №1', short: 'Şəhər Xəstəxanası №1', distance: 3.4, eta: 11, address: 'Nərimanov küçəsi 76', emergency: 'open', x: 62, y: 58 },
  { id: 'gov-3', type: 'government', name: 'Kliniki Tibbi Mərkəz', short: 'Kliniki Tibbi Mərkəz', distance: 4.2, eta: 14, address: 'Səməd Vurğun küçəsi 25', emergency: 'limited', x: 24, y: 66 },
  { id: 'gov-4', type: 'government', name: '1 saylı Uşaq Klinikası', short: '1 saylı Uşaq Klinikası', distance: 5.8, eta: 18, address: 'Bakıxanov küçəsi 12', emergency: 'open', x: 74, y: 28 },
  { id: 'gov-5', type: 'government', name: 'Semaşko Tibb Mərkəzi', short: 'Semaşko Tibb Mərkəzi', distance: 6.7, eta: 20, address: 'M. Rəsulzadə küçəsi 8', emergency: 'limited', x: 50, y: 14 },
  { id: 'private-1', type: 'private', name: 'Mərkəzi Klinika', short: 'Mərkəzi Klinika', distance: 1.8, eta: 6, address: 'Parlament prospekti 76', emergency: 'open', x: 54, y: 48 },
  { id: 'private-2', type: 'private', name: 'Bona Dea Hospital', short: 'Bona Dea Hospital', distance: 3.8, eta: 12, address: 'Mehdi Hüseyn küçəsi 2', emergency: 'limited', x: 16, y: 40 },
  { id: 'private-3', type: 'private', name: 'MedEra Hospital', short: 'MedEra Hospital', distance: 5.1, eta: 16, address: 'Əsəd Əhmədov küçəsi 10', emergency: 'closed', x: 82, y: 74 },
  { id: 'private-4', type: 'private', name: 'German Hospital', short: 'German Hospital', distance: 6.2, eta: 19, address: 'İ. Qutqaşınlı küçəsi 15', emergency: 'open', x: 30, y: 86 },
  { id: 'private-5', type: 'private', name: 'Liv Bona Dea', short: 'Liv Bona Dea', distance: 8.4, eta: 25, address: 'B. Sərdarov küçəsi 12', emergency: 'limited', x: 90, y: 16 },
];

// Ekipajlar: ambulans, moto, helikopter, səyyar həkim və s. service — xidmət növü (bax: reference.js → SERVICES).
// status: available | service (texniki baxış). "Çağırışdadır" vəziyyəti çağırışlardan hesablanır.
const ambulances = [
  { id: 'TTY-07', service: 'ambulance', phone: '+994 12 555 11 21', type: 'Reanimasiya (ALS)', crew: '2 paramedik, 1 həkim', provider: 'government', status: 'available', x: 52, y: 30 },
  { id: 'TTY-02', service: 'ambulance', phone: '+994 12 555 12 22', type: 'Reanimasiya (ALS)', crew: '2 paramedik', provider: 'government', status: 'available', x: 66, y: 64 },
  { id: 'TTY-05', service: 'ambulance', phone: '+994 12 555 13 23', type: 'Xətti briqada (BLS)', crew: '2 paramedik', provider: 'government', status: 'service', x: 34, y: 76 },
  { id: 'TTY-21', service: 'ambulance', phone: '+994 12 555 24 34', type: 'Reanimasiya (ALS)', crew: '1 həkim, 1 feldşer, sürücü', provider: 'government', status: 'available', x: 60, y: 26 },
  { id: 'TTY-22', service: 'ambulance', phone: '+994 12 555 25 35', type: 'Xətti briqada (BLS)', crew: '1 feldşer, 1 tibb bacısı, sürücü', provider: 'government', status: 'available', x: 70, y: 58 },
  { id: 'TTY-23', service: 'ambulance', phone: '+994 12 555 26 36', type: 'Xətti briqada (BLS)', crew: '1 feldşer, sürücü', provider: 'government', status: 'available', x: 74, y: 44 },
  { id: 'TTY-24', service: 'ambulance', phone: '+994 12 555 27 37', type: 'Xətti briqada (BLS)', crew: '1 həkim, 1 tibb bacısı, sürücü', provider: 'government', status: 'available', x: 62, y: 74 },
  { id: 'MT-01', service: 'moto', phone: '+994 12 555 14 24', type: 'Moto-tibb ekipajı', crew: '1 paramedik', provider: 'government', status: 'available', x: 42, y: 52 },
  { id: 'MT-02', service: 'moto', phone: '+994 12 555 15 25', type: 'Moto-tibb ekipajı', crew: '1 paramedik', provider: 'government', status: 'available', x: 70, y: 20 },
  { id: 'HV-01', service: 'air', phone: '+994 12 555 16 26', type: 'Tibbi helikopter', crew: '1 həkim, 1 paramedik, pilot', provider: 'government', status: 'available', x: 86, y: 54 },
  { id: 'FB-01', service: 'disaster', phone: '+994 12 555 17 27', type: 'Fövqəladə tibbi briqada', crew: '2 həkim, 3 paramedik', provider: 'government', status: 'available', x: 20, y: 22 },
  { id: 'TTY-03', service: 'ambulance', phone: '+994 12 555 18 28', type: 'Xətti briqada (BLS)', crew: '1 paramedik, 1 feldşer', provider: 'private', status: 'available', x: 26, y: 46 },
  { id: 'TTY-11', service: 'ambulance', phone: '+994 12 555 19 29', type: 'Xətti briqada (BLS)', crew: '2 paramedik', provider: 'private', status: 'available', x: 60, y: 84 },
  { id: 'TTY-14', service: 'ambulance', phone: '+994 12 555 20 30', type: 'Reanimasiya (ALS)', crew: '2 paramedik, 1 həkim', provider: 'private', status: 'available', x: 84, y: 38 },
  { id: 'HK-01', service: 'doctor', phone: '+994 12 555 21 31', type: 'Səyyar həkim', crew: 'Həkim və sürücü', provider: 'private', status: 'available', x: 50, y: 44 },
  { id: 'HK-02', service: 'doctor', phone: '+994 12 555 22 32', type: 'Səyyar həkim', crew: 'Həkim və sürücü', provider: 'private', status: 'available', x: 14, y: 62 },
  { id: 'TN-01', service: 'transport', phone: '+994 12 555 23 33', type: 'Tibbi nəqliyyat', crew: '1 sanitar, sürücü', provider: 'private', status: 'available', x: 76, y: 76 },
];

const calls = [
  seedCall({ id: 'sos-417', name: 'Aysel Məmmədova', age: 42, symptomId: 'chest', condition: 'Hipertoniya', location: 'Nərimanov, Fətəli Xan Xoyski 12', x: 58, y: 40, provider: 'government', hospitalId: 'gov-1', ambulanceId: 'TTY-07', eta: 6, start: 7, stages: { accepted: 1 }, voice: { seconds: 12, url: null }, medical: { blood: 'B(III) Rh+', allergies: 'Yoxdur', conditions: 'Hipertoniya', notes: 'Hər gün təzyiq dərmanı qəbul edir.' }, reason: 'Sinə ağrısı + xroniki hipertoniya', summary: 'Sinə ağrısı və riskli təzyiq tarixçəsi. Təcili cavab tövsiyə olunur.' }),
  seedCall({ id: 'sos-416', name: 'Elvin Quliyev', age: 29, symptomId: 'injury', condition: 'Qeyd yoxdur', location: 'Yasamal, Şərifzadə 41', x: 22, y: 54, provider: 'private', hospitalId: 'private-2', ambulanceId: 'TTY-03', eta: 5, start: 12, stages: { accepted: 2, onWay: 4 }, duplicate: true, reason: 'Travma + yaxınlıqda oxşar çağırış', summary: 'Yıxılma hadisəsi. Yaxınlıqda bənzər çağırış işarələnib.' }),
  seedCall({ id: 'sos-415', name: 'Rauf Əliyev', age: 67, symptomId: 'breath', condition: 'KOAH', location: 'Xətai, Əhmədli qəsəbəsi', x: 72, y: 72, provider: 'government', hospitalId: 'gov-2', ambulanceId: 'TTY-02', eta: 9, start: 19, stages: { accepted: 1 }, note: 'Atam nəfəs ala bilmir, dodaqları göyərib.', reason: 'Nəfəs darlığı + KOAH', summary: 'Nəfəs darlığı və KOAH qeyd olunub. Oksigen dəstəyi nəzərdən keçirilməlidir.' }),
  // Tətbiqdən gəlib, hələ heç bir dispetçer qəbul etməyib (Gözləmədə)
  seedCall({ id: 'sos-418', name: 'Günay Kərimova', age: 34, symptomId: 'other', condition: 'Qeyd yoxdur', location: 'Nəsimi, Süleyman Rəhimov 109', x: 34, y: 44, provider: 'private', service: 'doctor', doctor: { patientType: 'child', specialty: 'pediatrician' }, hospitalId: 'private-1', ambulanceId: 'HK-01', eta: 18, start: 4, note: 'Uşaqda 2 gündür yüksək hərarət var, 38.6.', reason: 'Təcili olmayan xidmət: evə həkim çağırışı', summary: 'Evə həkim çağırışı: uşaq üçün pediatr istənilir.' }),
  // Hospitalizasiya mərhələsindəki çağırışlar (müdirin ümumi ekranı üçün)
  seedCall({ id: 'sos-414', name: 'Məhəmməd Talıbov', age: 61, symptomId: 'stroke', condition: 'Hipertoniya', location: 'Sabunçu, Bakıxanov qəsəbəsi', x: 64, y: 22, provider: 'government', hospitalId: 'gov-4', ambulanceId: 'TTY-21', eta: null, start: 34, dispatcherId: 'd-6', stages: { accepted: 1, onWay: 2, arrived: 14, hospRequest: 22 } }),
  seedCall({ id: 'ph-0412', source: 'phone', dispatcherId: 'd-10', name: 'Zərifə Abdullayeva', age: 79, symptomId: 'pressure', condition: 'Hipertoniya', location: 'Xətai rayonu, Babək prospekti 22, mənzil 14', x: 68, y: 62, provider: 'government', hospitalId: 'gov-1', hospitalShort: 'Respublika Təcili Yardım', ambulanceId: 'TTY-22', eta: null, start: 41, stages: { onWay: 2, arrived: 15, hospRequest: 24, hospSelected: 26 }, callerName: 'Qızı, Nərgiz', address: { districtId: 'xatai', street: 'Babək prospekti 22', apt: '14', landmark: 'Aptekin yanı' } }),
  seedCall({ id: 'ph-0410', source: 'phone', dispatcherId: 'd-2', name: 'Akif Məlikov', age: 52, symptomId: 'abdominal', condition: 'Qeyd yoxdur', location: 'Nizami rayonu, Qara Qarayev prospekti 81', x: 72, y: 50, provider: 'government', hospitalId: 'gov-2', hospitalShort: 'Şəhər Xəstəxanası №1', ambulanceId: 'TTY-23', eta: null, start: 52, stages: { onWay: 3, arrived: 16, hospRequest: 25, hospSelected: 27, transporting: 30 }, address: { districtId: 'nizami', street: 'Qara Qarayev prospekti 81' } }),
  // Zəngdən yaradılan aktiv çağırış (zəng dispetçeri Orxan Quliyev)
  seedCall({ id: 'ph-0415', source: 'phone', dispatcherId: 'd-2', name: 'Tamara Orlova', age: 84, symptomId: 'headache', condition: 'Hipertoniya', location: 'Xətai rayonu, Nobel prospekti 15, korpus 2, mərtəbə 3, mənzil 41', x: 66, y: 68, provider: 'government', hospitalId: 'gov-1', ambulanceId: 'TTY-24', eta: 12, start: 6, callerName: 'Özü', address: { districtId: 'xatai', street: 'Nobel prospekti 15', block: '2', floor: '3', apt: '41', landmark: 'Marketin üstü' } }),
  seedCall({ id: 'sos-409', name: 'Leyla Qasımova', age: 54, symptomId: 'chest', condition: 'Diabet', location: 'Səbail, İstiqlaliyyət 31', x: 40, y: 22, provider: 'government', hospitalId: 'gov-5', hospitalShort: 'Semaşko Tibb Mərkəzi', ambulanceId: 'TTY-07', eta: null, start: 95, outcome: 'hospitalized', stages: { accepted: 1, onWay: 3, arrived: 11, hospRequest: 19, hospSelected: 21, transporting: 23, closed: 42 } }),
  seedCall({ id: 'sos-402', name: 'Tural Babayev', age: 36, symptomId: 'burn', condition: 'Qeyd yoxdur', location: 'Xətai, Babək prospekti 88', x: 64, y: 80, provider: 'private', hospitalId: 'private-3', ambulanceId: 'TTY-11', eta: null, start: 180, stages: { accepted: 2, onWay: 6, arrived: 19, closed: 55 } }),
  seedCall({ id: 'sos-398', name: 'Səbinə Rzayeva', age: 71, symptomId: 'breath', condition: 'Diabet', location: 'Nəsimi, Azadlıq prospekti 54', x: 30, y: 30, provider: 'government', hospitalId: 'gov-3', ambulanceId: 'TTY-02', eta: null, start: 260, outcome: 'refused', stages: { accepted: 1, onWay: 2, arrived: 12, closed: 20 } }),
  seedCall({ id: 'sos-391', name: 'Kamal İsmayılov', age: 19, symptomId: 'injury', condition: 'Qeyd yoxdur', location: 'Nərimanov, Təbriz küçəsi 7', x: 80, y: 46, provider: 'private', hospitalId: 'private-1', ambulanceId: 'TTY-14', eta: null, start: 410, stages: { accepted: 2, onWay: 5, arrived: 14, closed: 61 } }),
  seedCall({ id: 'ph-0401', source: 'phone', dispatcherId: 'd-11', name: 'Rasim Həsənli', age: 45, symptomId: 'fracture', condition: 'Qeyd yoxdur', location: 'Binəqədi rayonu, 8-ci mikrorayon', x: 30, y: 28, provider: 'government', hospitalId: 'gov-3', ambulanceId: 'TTY-05', eta: null, start: 150, outcome: 'hospitalized', stages: { onWay: 2, arrived: 14, hospRequest: 20, hospSelected: 21, transporting: 23, closed: 45 }, address: { districtId: 'binagadi', street: '8-ci mikrorayon' } }),
  seedCall({ id: 'ph-0398', source: 'phone', dispatcherId: 'd-2', name: 'Sona Vəliyeva', age: 33, symptomId: 'allergy', condition: 'Qeyd yoxdur', location: 'Yasamal rayonu, Şərifzadə küçəsi 12', x: 24, y: 56, provider: 'government', hospitalId: 'gov-1', ambulanceId: 'TTY-21', eta: null, start: 220, stages: { onWay: 1, arrived: 10, closed: 30 }, address: { districtId: 'yasamal', street: 'Şərifzadə küçəsi 12' } }),
  seedCall({ id: 'ph-0395', source: 'phone', dispatcherId: 'd-12', name: 'Fuad Kazımlı', age: 70, symptomId: 'pressure', condition: 'Hipertoniya', location: 'Suraxanı rayonu, Hövsan qəsəbəsi', x: 80, y: 32, provider: 'government', hospitalId: 'gov-2', ambulanceId: 'TTY-22', eta: null, start: 300, outcome: 'refused', stages: { onWay: 3, arrived: 18, closed: 26 }, address: { districtId: 'suraxani', street: 'Hövsan qəsəbəsi' } }),
  // Demo istifadəçinin keçmiş çağırışları (SOS tarixçəsi üçün)
  seedCall({ id: 'sos-352', userId: 'u-1', name: demoUser.name, phone: demoUser.phone, age: 31, symptomId: 'injury', condition: 'Miqren', location: 'Nərimanov, Atatürk prospekti 20', x: 46, y: 60, provider: 'government', hospitalId: 'gov-1', ambulanceId: 'TTY-07', eta: null, start: 2960, stages: { accepted: 1, onWay: 4, arrived: 13, closed: 50 } }),
  seedCall({ id: 'sos-301', userId: 'u-1', name: demoUser.name, phone: demoUser.phone, age: 31, symptomId: 'burn', condition: 'Miqren', location: 'Nərimanov, Atatürk prospekti 20', x: 46, y: 60, provider: 'private', hospitalId: 'private-1', ambulanceId: 'TTY-03', eta: null, start: 12900, stages: { accepted: 2, onWay: 6, arrived: 15, closed: 44 } }),
];

const profile = {
  userId: 'u-1',
  name: demoUser.name,
  // Doğum tarixi "dd.MM.yyyy" (reyestr formatı). Yaş (age) server tərəfindən bundan hesablanır.
  birthDate: '14.03.1995',
  // Şəxsiyyət təsdiqi: ad, doğum tarixi və sənəd şəkli reyestrdən gəlir, istifadəçi onları dəyişə bilmir.
  verified: { method: 'id', at: '2026-09-01T10:00:00Z' },
  idCard: { fin: '5ZK8H2P', serial: 'AZE12345678' }, // şəxsiyyət vəsiqəsi: FİN və seriya nömrəsi
  idPhoto: demoIdPhoto(demoUser.name),
  photo: null, // istifadəçinin öz profil şəkli (istəyə bağlı); yoxdursa sənəd şəkli göstərilir
  blood: 'A(II) Rh+',
  allergies: 'Penisillin',
  permanentMedications: 'Metformin 500 mg, gündə 2 dəfə',
  conditions: 'Miqren',
  notes: 'Lateksə həssaslığım var. Hər axşam maqnezium qəbul edirəm.',
  phone: demoUser.phone,
  shareLocation: true,
  shareMedical: true,
  records: [
    { id: 'r1', title: 'Miqren müayinəsi', date: '12.09.2026', note: 'Planlı nəzarət. 3 aydan sonra təkrar müayinə.', doctor: 'Dr. Leyla Məmmədova', specialty: 'Nevroloq', hospital: 'Mərkəzi Klinika', prescription: [{ name: 'Sumatriptan', dose: '50 mg', instruction: 'Ağrı başlayanda 1 tablet' }, { name: 'Maqnezium', dose: '1 kapsul', instruction: 'Gündə 1 dəfə, axşam' }] },
    { id: 'r2', title: 'Qan analizi', date: '18.08.2026', note: 'Nəticələr normaldır.', doctor: 'Dr. Kamran Əliyev', specialty: 'Terapevt', hospital: 'Kliniki Tibbi Mərkəz', prescription: [] },
  ],
};

const family = [
  { id: 'f-1', name: 'Samir Həsənov', relation: 'Qardaş', phone: '+994 55 210 44 18', status: 'accepted', shareLocation: true, shareMedical: true, inviteCode: 'TTY-4821' },
  { id: 'f-2', name: 'Günel Əliyeva', relation: 'Rəfiqə', phone: '+994 70 318 90 02', status: 'pending', shareLocation: true, shareMedical: false, inviteCode: 'TTY-9034' },
];

// days: Date.getDay() dəyərləri (0 = bazar). times: gündə bir neçə qəbul ola bilər.
// meal: 'before' | 'after' | 'any' — yeməklə əlaqə (qeyd). start / end: müalicə aralığı (end = null → davamlı).
const dayOffset = (n) => {
  const day = new Date();
  day.setDate(day.getDate() + n);
  return dateKey(day);
};
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const medications = [
  // Həkimin yazdığı 14 günlük kurs: sabah son günüdür (xəbərdarlıq nümunəsi).
  { id: 'med-1', name: 'Amoksisillin', dose: '500 mg', times: ['08:00', '14:00', '20:00'], meal: 'after', days: EVERY_DAY, start: dayOffset(-12), end: dayOffset(1) },
  { id: 'med-2', name: 'Vitamin D', dose: '1 damcı', times: ['13:00'], meal: 'any', days: EVERY_DAY, start: dayOffset(-40), end: null },
  { id: 'med-3', name: 'Metformin', dose: '500 mg', times: ['09:00', '21:00'], amounts: { '09:00': 2 }, meal: 'before', days: EVERY_DAY, start: dayOffset(-60), end: null },
  // Bitmiş kurs: "Bitmiş" bölməsində görünür, yenidən başlatmaq olar.
  { id: 'med-4', name: 'İbuprofen', dose: '400 mg', times: ['10:00', '22:00'], meal: 'after', days: EVERY_DAY, start: dayOffset(-12), end: dayOffset(-6) },
];

// Son 6 günün qəbul tarixçəsi (hər doza ayrıca): əksəri qəbul edilib, bəziləri ötürülüb, bir neçəsi qeyd olunmayıb.
function seedIntakes() {
  const list = [];
  for (let back = 1; back <= 6; back += 1) {
    const key = dayOffset(-back);
    const weekday = new Date(new Date().setDate(new Date().getDate() - back)).getDay();
    medications.forEach((med, index) => {
      if (!med.days.includes(weekday) || key < med.start || (med.end && key > med.end)) return;
      med.times.forEach((time, slot) => {
        if (back === 3 && index === 0 && slot === 2) return; // buraxılmış axşam dozası
        if (back === 2 && index === 2 && slot === 1) return;
        const status = (back + index + slot) % 7 === 0 ? 'skipped' : 'taken';
        list.push({ id: uid('in'), medId: med.id, date: key, time, status });
      });
    });
  }
  return list;
}

const notifications = [
  { id: uid('n'), userId: 'u-1', type: 'medication', title: 'Dərman vaxtıdır', body: '{name}, {dose}, {meal}. Saat {time}.', params: { name: 'Amoksisillin', dose: '500 mg', meal: 'yeməkdən sonra', time: '14:00' }, at: ago(35), read: false },
  { id: uid('n'), userId: 'u-1', type: 'medication', title: 'Müalicə bitir', body: 'Sabah {name} müalicəsinin son günüdür. Həkim uzadıbsa, Dərmanlar bölməsindən müddəti uzadın.', params: { name: 'Amoksisillin' }, at: ago(90), read: false },
  { id: uid('n'), userId: 'u-1', type: 'family', title: '{name} dəvəti qəbul etdi', body: 'SOS zamanı ona bildiriş gedəcək.', params: { name: 'Samir' }, at: ago(1560), read: true },
];

// x/y → lat/lng: real backend lat/lng verəcək; demo xəritə x/y-dən, real xəritə lat/lng-dən istifadə edir.
// Apteklər (demo adlar). hours: { open, close } və ya null → 24 saat açıq.
const pharmacies = [
  { id: 'ph-1', name: 'Şəfa Aptek', address: 'Atatürk prospekti 44', distance: 0.6, eta: 3, hours: null, x: 52, y: 55 },
  { id: 'ph-2', name: 'Dərman Evi', address: 'Təbriz küçəsi 12', distance: 0.9, eta: 4, hours: { open: '08:00', close: '22:00' }, x: 56, y: 66 },
  { id: 'ph-3', name: 'Sağlam Aptek', address: 'Nərimanov rayonu, Ziya Bünyadov pr. 7', distance: 1.4, eta: 5, hours: { open: '09:00', close: '21:00' }, x: 38, y: 68 },
  { id: 'ph-4', name: 'Aptek 24', address: 'Heydər Əliyev prospekti 101', distance: 1.8, eta: 6, hours: null, x: 57, y: 52 },
  { id: 'ph-5', name: 'Yaşıl Aptek', address: 'Əhməd Rəcəbli küçəsi 3', distance: 2.3, eta: 8, hours: { open: '09:00', close: '20:00' }, x: 36, y: 52 },
  { id: 'ph-6', name: 'Nəfəs Aptek', address: 'Səməd Vurğun küçəsi 58', distance: 3.1, eta: 10, hours: { open: '10:00', close: '23:00' }, x: 30, y: 70 },
];


// 103 zəngləri: zəng panelinin tarixçəsi, yazılar və hesabatlar üçün. Nömrələr uydurmadır.
// direction: in (gələn) | out (geri zəng). state: ended | missed. callId — zəngdən yaranan çağırış.
const fakeNumber = (index) => `+994 ${['50', '51', '55', '70', '77', '10'][index % 6]} ${String(100 + ((index * 73) % 900)).padStart(3, '0')} ${String(10 + ((index * 29) % 89)).padStart(2, '0')} ${String(10 + ((index * 17) % 89)).padStart(2, '0')}`;
const PHONE_DESK = ['d-2', 'd-10', 'd-11', 'd-12', 'd-13', 'd-14', 'd-15', 'd-16'];
const LINKED = { 'd-2': ['ph-0415', 'ph-0410', 'ph-0398'], 'd-10': ['ph-0412'], 'd-11': ['ph-0401'], 'd-12': ['ph-0395'] };
function seedPhoneCalls() {
  const list = [];
  const linkedLeft = Object.fromEntries(Object.entries(LINKED).map(([key, value]) => [key, [...value]]));
  for (let index = 0; index < 48; index += 1) {
    const dispatcherId = PHONE_DESK[index % PHONE_DESK.length];
    const missed = index % 13 === 7;
    const minutesAgo = 6 + index * 11;
    const seconds = missed ? 0 : 35 + ((index * 37) % 220);
    const callId = !missed && index < 24 ? linkedLeft[dispatcherId]?.shift() ?? null : null;
    list.push({
      id: `pc-${index + 1}`,
      number: fakeNumber(index + 3),
      direction: index % 9 === 4 ? 'out' : 'in',
      state: missed ? 'missed' : 'ended',
      dispatcherId: missed ? null : dispatcherId,
      at: ago(minutesAgo),
      answeredAt: missed ? null : ago(minutesAgo - 0.2),
      endedAt: missed ? ago(minutesAgo - 0.7) : ago(minutesAgo - seconds / 60),
      waitSeconds: missed ? 42 : 4 + (index % 9),
      seconds,
      callId,
      // Çağırış yaranmayan zəngin nəticəsi (məlumat, səhv / yalan, səssiz).
      outcome: missed || callId ? null : ['info', 'false', 'info', 'silent'][index % 4],
      recording: !missed,
    });
  }
  // Tətbiq dispetçerinin SOS göndərən vətəndaşa geri zəngləri (zəng yazılarında "Tətbiq" mənbəyi).
  [
    ['pc-app-1', 'd-1', 'sos-415', 17, 64],
    ['pc-app-2', 'd-1', 'sos-409', 90, 41],
    ['pc-app-3', 'd-6', 'sos-414', 30, 52],
  ].forEach(([id, dispatcherId, callId, minutesAgo, seconds], index) => {
    list.push({ id, number: fakeNumber(60 + index), direction: 'out', state: 'ended', dispatcherId, at: ago(minutesAgo), answeredAt: ago(minutesAgo - 0.1), endedAt: ago(minutesAgo - seconds / 60), waitSeconds: 0, seconds, callId, outcome: null, recording: true });
  });
  return list.sort((x, y) => new Date(y.at) - new Date(x.at));
}

const withCoords = (item) => (item.x != null && item.y != null ? { ...item, ...toLatLng(item) } : item);

export function createSeed() {
  return {
    profile,
    family,
    familyLinks: [], // mənim təcili əlaqəsi olduğum şəxslər (onların kodu ilə qoşulmuşam)
    // freeBeds — təcili şöbədə boş yer (xəstəxana / admin yeniləyir). Təcili qəbul bağlıdırsa 0.
    hospitals: hospitals.map((item, index) => ({ active: true, freeBeds: item.emergency === 'closed' ? 0 : item.emergency === 'limited' ? 2 : [12, 7, 4, 15, 9, 6, 11, 3][index % 8], ...withCoords(item) })),
    ambulances: ambulances.map(withCoords),
    pharmacies: pharmacies.map(withCoords),
    calls: calls.map(withCoords),
    medications,
    intakes: seedIntakes(),
    notifications,
    staff,
    phoneCalls: seedPhoneCalls(),
    // Çağırış növləri: müdir əlavə edir, "Qırmızı" və ya "Sadə" seçir. citizen — vətəndaş tətbiqinin SOS kartlarında da var.
    // "Digər" siyahının sonundadır (müdirin yeni növləri ondan əvvələ əlavə olunur).
    reasons: seedReasons(
      [...callReasons.filter((item) => item.id !== 'other'), callReasons.find((item) => item.id === 'other')].map((item) => ({ ...item, citizen: symptoms.some((entry) => entry.id === item.id) })),
    ),
    audit,
  };
}
