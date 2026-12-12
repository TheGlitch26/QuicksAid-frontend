// Demo backend: yaddaşda işləyən "server". Triage, ekipaj seçimi, hadisə jurnalı, bildirişlər, işçi hesabları və audit
// burada yaranır — real backend-də də bu işləri server görməlidir, UI yalnız nəticəni göstərir.
// Mətnlər Azərbaycan dilində və tərcümə açarı kimi saxlanılır; dinamik hissələr params-dadır (UI: t(text, params)).
import { demoIdPhoto } from '../../utils/demoPhoto';
import { ageFromBirthDate, dateKey } from '../../utils/format';
import { createSeed, demoUser, nextProtocolSeed } from '../../data/mock';
import { DESKS, DISTRICTS, PHONE_OUTCOMES, PROVIDER_LABELS, SEVERE_SYMPTOMS, districtOf, findReason, findService, specialtyLabel, symptoms, EMERGENCY_STATUS } from '../../data/reference';
import { CALL_STATES, CREW_BUSY, OUTCOMES, REFUSALS, canSee, crewStepAllowed } from '../../data/callStatus';
import { assessLevel, levelLabel, rulesFromReasons } from '../../data/triage';
import { distanceKm, etaMinutes, hasPoint, toLatLng, toXY } from '../../utils/geo';
import { busyAmbulanceIds } from '../../utils/stats';
import { getConfig } from '../../config';
import { addressLabel, searchPlaces } from '../../data/places';

const LATENCY_MS = 160;
const clone = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));
const later = (value, ms = LATENCY_MS) => new Promise((resolve) => setTimeout(() => resolve(clone(value)), ms));
const reject = (message, status = 400) =>
  new Promise((_, fail) => setTimeout(() => fail(Object.assign(new Error(message), { status })), LATENCY_MS));
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();
const randomOf = (list) => list[Math.floor(Math.random() * list.length)];

const db = createSeed();
let me = null;

const channels = { calls: new Set(), notifications: new Set(), family: new Set(), phone: new Set(), staff: new Set(), reasons: new Set() };
const emit = (channel, payload) => {
  const snapshot = clone(payload);
  channels[channel].forEach((handler) => handler(snapshot));
};

const findCall = (id) => db.calls.find((call) => call.id === id);
const findHospital = (id) => db.hospitals.find((item) => item.id === id);
// Çağırış növləri kataloqu (müdir idarə edir). Kataloqda olmayan köhnə id üçün sabit siyahıya baxılır.
const reasonOf = (id) => db.reasons.find((item) => item.id === id) ?? findReason(id);
const triageRules = () => rulesFromReasons(db.reasons);
const findStaff = (id) => db.staff.find((item) => item.id === id);

function saveCall(call) {
  db.calls = db.calls.some((item) => item.id === call.id) ? db.calls.map((item) => (item.id === call.id ? call : item)) : [call, ...db.calls];
  emit('calls', { type: 'call.upserted', call });
  return call;
}

const withEvent = (call, type, text, params, actor = me?.name ?? 'Sistem') => ({
  ...call,
  events: [...call.events, { id: uid('e'), type, at: now(), actor, text, params }],
});

function pushNotification(userId, type, title, body, params) {
  if (!userId) return;
  const notification = { id: uid('n'), userId, type, title, body, params, at: now(), read: false };
  db.notifications = [notification, ...db.notifications];
  emit('notifications', { type: 'notification.created', notification });
}

// Seçilmiş xidmət növünün ən yaxın boş ekipajı. Boş yoxdursa, həmin növün istənilən ekipajı.
function pickAmbulance(provider, service, point) {
  const busy = busyAmbulanceIds(db.calls);
  const ofKind = db.ambulances.filter((item) => item.provider === provider && item.service === service);
  const free = ofKind.filter((item) => item.status === 'available' && !busy.has(item.id));
  const pool = free.length ? free : ofKind;
  if (!hasPoint(point)) return pool[0] ?? null;
  return [...pool].sort((a, b) => distanceKm(a, point) - distanceKm(b, point))[0] ?? null;
}

// Demo: həkim icazə istəyəndə dispetçerin seçəcəyi xəstəxana — çağırışın yerinə ən yaxın aktiv dövlət xəstəxanası.
function nearestEmergencyHospital(call) {
  // Demo dispetçer: təcili qəbulu bağlı olanları və böyüklər üçün uşaq klinikalarını seçmir.
  const adult = !(Number(call.age) < 18);
  const all = db.hospitals.filter((item) => item.type === call.provider && item.active !== false);
  const fit = all.filter((item) => item.emergency !== 'closed' && !(adult && /uşaq/i.test(item.name)));
  const pool = fit.length ? fit : all;
  if (!hasPoint(call)) return pool[0] ?? null;
  return [...pool].sort((a, b) => distanceKm(a, call) - distanceKm(b, call))[0] ?? null;
}

// ETA dəqiqə ilə (rəqəm). Mətnə çevirmək UI-ın işidir (formatEta), çünki dil istifadəçidədir.
const etaLabel = (ambulance, point) => etaMinutes(distanceKm(ambulance, point)) || null;

function addFamilyReply(callId, member, reply) {
  const call = findCall(callId);
  if (!call || call.status === 'closed') return null;
  const entry = { memberId: member.id, name: member.name, reply, at: now() };
  const next = { ...call, familyReplies: [...call.familyReplies.filter((item) => item.memberId !== member.id), entry] };
  pushNotification(call.userId, 'family', '{name}: {reply}', 'SOS bildirişinizə cavab verdi.', { name: member.name, reply });
  return saveCall(next);
}

// Yeni çağırış yaradır: həm istifadəçinin SOS-u, həm demo axını bunu istifadə edir.
let protocolSeq = nextProtocolSeed() + 100;
const newProtocol = () => `26${String((protocolSeq += 1)).padStart(7, '0')}`;

// source: 'app' (tətbiqdən SOS → "Gözləmədə", tətbiq dispetçeri qəbul edir) | 'phone' (zəng dispetçeri vərəqədən yaradır).
function buildCall({ person, symptomId, provider, service = 'ambulance', hospitalId, doctor = null, note = '', voice = null, location, medical, source = 'app', extra = {} }) {
  const symptom = reasonOf(symptomId) ?? symptoms[0];
  const serviceInfo = findService(provider, service) ?? findService(provider, 'ambulance');
  // Dövlət xidmətində xəstəxananı vətəndaş seçmir: həkim icazə istəyəndə dispetçer seçir (hosp-selected).
  // Özəl xidmətdə klinika seçimi qalır — ambulansı / həkimi həmin klinika göndərir.
  const hospital = provider === 'government' ? null : findHospital(hospitalId) ?? db.hospitals.find((item) => item.type === provider && item.active !== false);
  const conditions = medical?.conditions ?? '';
  // Dərəcə: Qırmızı / Sadə (bal yoxdur). Təcili olmayan xidmətdə də ağır şikayət qırmızı gəlir.
  const triage = assessLevel(symptom.id, note, triageRules());
  const severe = SEVERE_SYMPTOMS.includes(symptom.id) || Boolean(symptom.redFlag);
  const mismatch = !serviceInfo.urgent && severe;
  const unit = pickAmbulance(provider, serviceInfo.id, location);
  const wanted = serviceInfo.id === 'doctor' && doctor ? ` İstənilən həkim: ${specialtyLabel(doctor.specialty)} (${doctor.patientType === 'child' ? 'uşaq' : 'böyük'} üçün).` : '';

  return {
    id: `${source === 'phone' ? 'ph' : 'sos'}-${String(Date.now()).slice(-6)}${Math.random().toString(36).slice(2, 4)}`,
    protocol: newProtocol(),
    source,
    userId: person.userId ?? null,
    createdAt: now(),
    status: source === 'phone' ? 'accepted' : 'pending',
    outcome: null,
    dispatcherId: source === 'phone' ? me?.id ?? null : null,
    dispatcherName: source === 'phone' ? me?.name ?? null : null,
    cancelled: false,
    name: person.name,
    // Sənəd şəkli: ekipaj və dispetçer pasiyenti tanısın deyə (yalnız şəxsiyyəti təsdiqlənmiş istifadəçidə).
    photo: person.photo ?? null,
    phone: person.phone ?? '',
    age: person.age,
    symptomId: symptom.id,
    symptom: symptom.label,
    redFlag: triage.redFlag,
    suggestedRedFlag: triage.redFlag,
    levelConfirmed: false,
    triageFlags: triage.flags,
    reason: `${symptom.label}${conditions ? ` + ${conditions}` : ''} · nümunə triaj qaydası`,
    summary: `${serviceInfo.label}: ${symptom.label}.${wanted}${mismatch ? ' Şikayət təcili ola bilər: ambulans göndərməyi nəzərdən keçirin.' : ''}`,
    condition: medical ? conditions || 'Qeyd yoxdur' : 'Paylaşılmır',
    medical: medical ?? null,
    location: location?.label ?? 'Məkan paylaşılmır',
    x: location?.x ?? null,
    y: location?.y ?? null,
    lat: location?.lat ?? null,
    lng: location?.lng ?? null,
    provider,
    service: serviceInfo.id,
    doctor: serviceInfo.id === 'doctor' ? doctor : null,
    hospitalId: hospital?.id ?? null,
    ambulanceId: unit?.id ?? null,
    eta: unit ? etaLabel(unit, location) : hospital?.eta ?? null,
    duplicate: false,
    note,
    voice,
    events: [source === 'phone' ? { id: uid('e'), type: 'created', at: now(), actor: me?.name ?? 'Sistem', text: 'Zəng qəbul edildi, çağırış yaradıldı', params: null } : { id: uid('e'), type: 'created', at: now(), actor: person.name, text: 'Çağırış göndərildi: {service}', params: { service: serviceInfo.label } }],
    messages: note ? [{ id: uid('cm'), from: 'user', text: note, at: now() }] : [],
    familyReplies: [],
    notes: [],
    ...extra,
  };
}

// ——— Demo çağırış axını: dispetçer açıq olanda arabir yeni çağırış gəlir (yeni çağırış siqnalını yoxlamaq üçün) ———
const DEMO_PEOPLE = [
  { name: 'Kənan Abbasov', age: 58, conditions: 'Hipertoniya' },
  { name: 'Lalə Nəsirova', age: 24, conditions: '' },
  { name: 'Ramin Əsgərov', age: 71, conditions: 'Diabet' },
  { name: 'Ülviyyə Sadıqova', age: 45, conditions: '' },
  { name: 'Fərid Kazımov', age: 33, conditions: 'Astma' },
  { name: 'Gülnar İsmayılova', age: 66, conditions: 'Ürək çatışmazlığı' },
];
const DEMO_STREETS = ['Nəsimi, Azadlıq prospekti', 'Xətai, Babək prospekti', 'Yasamal, Şərifzadə küçəsi', 'Nərimanov, Təbriz küçəsi', 'Səbail, Neftçilər prospekti'];
const MAX_SIMULATED = 8;
let simulator = null;
let simulated = 0;

function simulateCall() {
  if (simulated >= MAX_SIMULATED) return;
  simulated += 1;
  const person = randomOf(DEMO_PEOPLE);
  const point = { x: 10 + Math.round(Math.random() * 80), y: 10 + Math.round(Math.random() * 80) };
  const provider = Math.random() < 0.75 ? 'government' : 'private';
  saveCall(
    buildCall({
      person: { ...person, photo: demoIdPhoto(person.name), phone: `+994 55 ${100 + simulated * 37} ${10 + simulated * 7} ${20 + simulated * 3}` },
      symptomId: randomOf(symptoms.filter((item) => item.id !== 'other')).id,
      provider,
      location: { label: `${randomOf(DEMO_STREETS)} ${1 + Math.floor(Math.random() * 120)}`, ...point, ...toLatLng(point) },
      medical: { blood: randomOf(['0(I) Rh+', 'A(II) Rh+', 'B(III) Rh−']), allergies: 'Yoxdur', conditions: person.conditions, notes: '', permanentMedications: '', records: [] },
    }),
  );
}

// ——— Ekipaj planşeti demosu: ekipaj boşdursa, bir müddət sonra "dispetçer" ona yeni çağırış göndərir ———
// Real sistemdə çağırışı dispetçer göndərir və planşetə WebSocket ilə gəlir.
const CREW_DEMO_PASSWORD = 'demo1234';
let crewDemoTimer = null;
const crewIsBusy = (unitId) => db.calls.some((call) => call.ambulanceId === unitId && CREW_BUSY.includes(call.status));
function scheduleCrewDemo() {
  const wait = Number(getConfig().crewDemoMs);
  if (!wait || me?.role !== 'crew' || crewDemoTimer || crewIsBusy(me.unitId)) return;
  const unitId = me.unitId;
  crewDemoTimer = setTimeout(() => {
    crewDemoTimer = null;
    if (me?.role !== 'crew' || me.unitId !== unitId || crewIsBusy(unitId)) return;
    const unit = db.ambulances.find((item) => item.id === unitId);
    if (!unit) return;
    const person = randomOf(DEMO_PEOPLE);
    const point = { x: Math.max(5, Math.min(95, unit.x + Math.round(Math.random() * 24 - 12))), y: Math.max(5, Math.min(95, unit.y + Math.round(Math.random() * 24 - 12))) };
    const dispatcher = 'Fəridə Dadaşova';
    let call = buildCall({
      person: { ...person, photo: demoIdPhoto(person.name), phone: `+994 55 ${300 + Math.floor(Math.random() * 600)} ${10 + Math.floor(Math.random() * 89)} ${10 + Math.floor(Math.random() * 89)}` },
      symptomId: randomOf(symptoms.filter((item) => item.id !== 'other')).id,
      provider: unit.provider,
      service: unit.service,
      location: { label: `${randomOf(DEMO_STREETS)} ${1 + Math.floor(Math.random() * 120)}`, ...point, ...toLatLng(point) },
      medical: { blood: randomOf(['0(I) Rh+', 'A(II) Rh+', 'B(III) Rh−']), allergies: 'Yoxdur', conditions: person.conditions, notes: '', permanentMedications: '', records: [] },
      extra: { dispatcherId: 'd-1', dispatcherName: dispatcher },
    });
    call = { ...call, ambulanceId: unitId, eta: etaLabel(unit, point) };
    call = moveTo(call, 'accepted', { actor: dispatcher });
    call = moveTo({ ...call, levelConfirmed: true }, 'on-way', { actor: dispatcher });
    saveCall(call);
  }, wait);
}

function startSimulator() {
  const interval = Number(getConfig().simulateMs);
  if (simulator || !interval) return;
  simulator = setInterval(simulateCall, interval);
}

function stopSimulator() {
  clearInterval(simulator);
  simulator = null;
}


// ——— Status maşını: hər addım jurnala yazılır, vətəndaşa bildiriş gedir. Dispetçer, demo ekipaj və demo axın eyni funksiyanı işlədir ———
const STATUS_TEXT = {
  accepted: 'Dispetçer qəbul etdi: {name}',
  'on-way': '{unit} yola salındı',
  arrived: 'Ekipaj yerə çatdı',
  'hosp-request': 'Ekipaj hospitalizasiya üçün icazə istəyir',
  'hosp-selected': 'Xəstəxana seçildi: {hospital}',
  transporting: 'Xəstə xəstəxanaya aparılır',
  done: 'Çağırış bağlandı',
  hospitalized: 'Xəstə xəstəxanaya təhvil verildi',
  refused: 'Xəstə imtina etdi. İmtina edən: {by}',
  'doctor-refused': 'Həkimə imtina. İmtina edən: {by}',
};
const CITIZEN_BODY = {
  accepted: 'Dispetçer çağırışınızı qəbul etdi. Ekipaj təyin olunur.',
  'on-way': 'Ekipaj {unit} yoldadır.',
  arrived: 'Ekipaj {unit} yerə çatdı.',
  'hosp-request': 'Ekipaj xəstəni xəstəxanaya aparmaq üçün icazə istəyir.',
  'hosp-selected': 'Xəstəxana: {hospital}.',
  transporting: 'Təyinat: {hospital}.',
  done: 'Çağırış bağlandı. Xidməti qiymətləndirə bilərsiniz.',
  hospitalized: 'Xəstəxana: {hospital}. Çağırış bağlandı.',
  refused: 'Çağırış bağlandı.',
  'doctor-refused': 'Çağırış bağlandı.',
};
// Hansı addımdan hansına keçmək olar (server qaydası).
const ALLOWED = {
  pending: ['accepted', 'closed'],
  accepted: ['on-way', 'closed'],
  // Həkim icazəni ratsiya ilə istəyibsə, dispetçer onu "yerə çatdı" qeyd olunmamış da yaza bilər.
  'on-way': ['arrived', 'hosp-request', 'closed'],
  arrived: ['hosp-request', 'closed'],
  'hosp-request': ['hosp-selected', 'closed'],
  'hosp-selected': ['transporting', 'closed'],
  transporting: ['closed'],
};

// refusal: { byName, byPhone, note } — imtina edən şəxs (imtina vərəqəsindən).
function moveTo(call, status, { outcome = 'done', actor = me?.name ?? 'Sistem', hospitalId = null, refusal = null } = {}) {
  let next = { ...call, status };
  if (hospitalId) next.hospitalId = hospitalId;
  if (status === 'closed') next.outcome = outcome;
  if (refusal) next.refusal = { byName: refusal.byName?.trim() || '', byPhone: refusal.byPhone?.trim() || '', note: refusal.note?.trim() || '', at: now(), dispatcher: actor };
  if (status === 'arrived' || status === 'closed') next.eta = null;
  const state = status === 'closed' ? next.outcome : status;
  const params = { name: actor, unit: next.ambulanceId ?? '', hospital: findHospital(next.hospitalId)?.short ?? '', by: next.refusal?.byName || '—' };
  next = withEvent(next, status, STATUS_TEXT[state], params, actor);
  pushNotification(call.userId, 'sos', CALL_STATES[state].label, CITIZEN_BODY[state], params);
  return next;
}

// Bir neçə addımı ardıcıl, gecikmə ilə icra edir (demo). Addım vaxtı gələndə çağırış gözlənilən statusda deyilsə (ləğv, dispetçer dəyişib) dayanır.
function runFlow(callId, steps) {
  const [step, ...rest] = steps;
  if (!step) return;
  setTimeout(() => {
    const call = findCall(callId);
    if (!call || call.cancelled || call.status !== step.from) return;
    const patch = step.patch ? step.patch(call) : {};
    saveCall(moveTo({ ...call, ...patch }, step.to, step.options ?? {}));
    if (step.after) step.after(findCall(callId));
    runFlow(callId, rest);
  }, step.wait);
}

// Demo ekipaj (işçi paneli): yerə çatır, ağır xəstə üçün hospitalizasiya icazəsi istəyir, xəstəni aparır və təhvil verir,
// yerində yardım kifayətdirsə, həkim çağırışı özü bağlayır. Real sistemdə bu addımları həkimin planşeti göndərir.
function crewAfter(call) {
  // Bu ekipajın planşeti açıqdır: ekipaj addımlarını həkim özü basır. Demo rejimdə yalnız dispetçerin cavabı simulyasiya olunur.
  if (me?.role === 'crew' && call?.ambulanceId === me.unitId) {
    const wait = Number(getConfig().crewDemoMs);
    if (wait && call.status === 'hosp-request') {
      runFlow(call.id, [{ wait, from: 'hosp-request', to: 'hosp-selected', options: { actor: 'Fəridə Dadaşova', hospitalId: call.hospitalId ?? nearestEmergencyHospital(call)?.id } }]);
    }
    if (call.status === 'closed') scheduleCrewDemo();
    return;
  }
  const base = Number(getConfig().crewSimMs);
  if (!base || !call?.ambulanceId) return;
  const unit = call.ambulanceId;
  const needsHospital = call.redFlag && serviceOf(call).hospital === 'destination';
  if (call.status === 'on-way') runFlow(call.id, [{ wait: base * 2, from: 'on-way', to: 'arrived', options: { actor: unit }, after: crewAfter }]);
  const asked = call.events?.some((item) => item.type === 'hosp-request');
  if (call.status === 'arrived' && needsHospital && !asked) runFlow(call.id, [{ wait: base, from: 'arrived', to: 'hosp-request', options: { actor: unit } }]);
  if (call.status === 'arrived' && (!needsHospital || asked)) runFlow(call.id, [{ wait: base * 3, from: 'arrived', to: 'closed', options: { actor: unit, outcome: 'done' } }]);
  if (call.status === 'hosp-selected') runFlow(call.id, [{ wait: base / 2, from: 'hosp-selected', to: 'transporting', options: { actor: unit }, after: crewAfter }]);
  if (call.status === 'transporting') runFlow(call.id, [{ wait: base * 1.5, from: 'transporting', to: 'closed', options: { actor: unit, outcome: 'hospitalized' } }]);
}
const serviceOf = (call) => findService(call.provider, call.service) ?? findService(call.provider, 'ambulance');

// Vətəndaş demosu: işçi paneli ayrıca tətbiqdir, ona görə dispetçer və ekipajın addımları burada simulyasiya olunur.
function citizenDemoFlow(call) {
  const unit = getConfig().demoFlowMs;
  if (!unit) return;
  const dispatcher = 'Fəridə Dadaşova';
  const hospital = call.redFlag && serviceOf(call).hospital === 'destination';
  const tail = hospital
    ? [
        { wait: unit * 2, from: 'arrived', to: 'hosp-request', options: { actor: call.ambulanceId } },
        { wait: unit * 2, from: 'hosp-request', to: 'hosp-selected', options: { actor: dispatcher, hospitalId: call.hospitalId ?? nearestEmergencyHospital(call)?.id } },
        { wait: unit * 1.5, from: 'hosp-selected', to: 'transporting', options: { actor: call.ambulanceId } },
        { wait: unit * 5, from: 'transporting', to: 'closed', options: { actor: call.ambulanceId, outcome: 'hospitalized' } },
      ]
    : [{ wait: unit * 4, from: 'arrived', to: 'closed', options: { actor: call.ambulanceId, outcome: 'done' } }];
  runFlow(call.id, [
    { wait: unit, from: 'pending', to: 'accepted', options: { actor: dispatcher }, patch: () => ({ dispatcherName: dispatcher }) },
    { wait: unit, from: 'accepted', to: 'on-way', options: { actor: dispatcher } },
    { wait: unit * 5, from: 'on-way', to: 'arrived', options: { actor: call.ambulanceId } },
    ...tail,
  ]);
}

// ——— 103 zəngləri (zəng paneli). Real sistemdə telefoniya (SIP/WebRTC) backend-ə qoşulur; burada zənglər simulyasiya olunur ———
const findPhoneCall = (id) => db.phoneCalls.find((item) => item.id === id);
function savePhoneCall(item) {
  db.phoneCalls = db.phoneCalls.some((entry) => entry.id === item.id) ? db.phoneCalls.map((entry) => (entry.id === item.id ? item : entry)) : [item, ...db.phoneCalls];
  emit('phone', { type: 'phone.updated', phoneCall: item });
  return item;
}
const digits = (value = '') => value.replace(/\D/g, '').slice(-9);
// Zəng edən nömrə tətbiqdə qeydiyyatlıdırsa, dispetçer onun təsdiqlənmiş məlumatını dərhal görür.
function callerInfo(number) {
  const registered = digits(number) === digits(db.profile.phone)
    ? { name: db.profile.name, age: ageFrom(db.profile.birthDate), gender: db.profile.gender ?? 'female', finMasked: db.profile.idCard?.fin ? maskFin(db.profile.idCard.fin) : null, blood: db.profile.blood, allergies: db.profile.allergies, conditions: db.profile.conditions, verified: Boolean(db.profile.verified) }
    : null;
  // Protokol hadisəyə verilir, nömrəyə yox: həmin nömrənin AÇIQ çağırışı varsa — təkrar zəng (eyni protokol),
  // bağlanmış köhnə çağırışlar yalnız tarixçə kimi göstərilir (son 30 gün), yeni hadisəyə yeni protokol verilir.
  const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const same = db.calls
    .filter((call) => digits(call.callerPhone ?? call.phone) === digits(number))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const open = same.find((call) => call.status !== 'closed');
  const history = same
    .filter((call) => new Date(call.createdAt).getTime() > monthAgo)
    .map((call) => ({ callId: call.id, protocol: call.protocol, createdAt: call.createdAt, symptom: call.symptom, status: call.status, outcome: call.outcome, cancelled: call.cancelled }));
  return { registered, repeat: open ? { count: 1, protocol: open.protocol, callId: open.id, status: open.status } : null, history };
}
const openCallFor = (number) => db.calls.find((call) => call.status !== 'closed' && digits(call.callerPhone ?? call.phone) === digits(number)) ?? null;
// Rədd edilən zəng növbədə başqa hazır zəng dispetçerinə keçir.
const nextPhoneDispatcher = (except = []) =>
  db.staff.find((item) => item.role === 'dispatcher' && item.desk === 'phone' && item.status === 'active' && item.presence === 'ready' && !except.includes(item.id)) ??
  db.staff.find((item) => item.role === 'dispatcher' && item.desk === 'phone' && item.status === 'active' && !except.includes(item.id));
const PHONE_DEMO_NUMBERS = () => [db.profile.phone, db.calls.find((call) => call.source === 'phone' && call.status !== 'closed')?.callerPhone ?? null, null, null, null].filter((item, index) => item || index > 1);
let phoneSimulator = null;
let phoneSeq = 0;
function ringPhone() {
  const ringing = db.phoneCalls.filter((item) => item.state === 'ringing');
  if (ringing.length >= 2 || !me || me.desk !== 'phone') return;
  const pool = PHONE_DEMO_NUMBERS();
  const picked = pool[phoneSeq % pool.length]; // birinci zəng tətbiqdə qeydiyyatlı nömrədən gəlir (demo)
  phoneSeq += 1;
  const number = picked ?? `+994 ${randomOf(['50', '51', '55', '70', '77'])} ${100 + Math.floor(Math.random() * 899)} ${10 + Math.floor(Math.random() * 89)} ${10 + Math.floor(Math.random() * 89)}`;
  const item = savePhoneCall({ id: uid('pc'), number, direction: 'in', state: 'ringing', dispatcherId: me.id, at: now(), answeredAt: null, endedAt: null, seconds: 0, waitSeconds: 0, callId: null, recording: false, ...callerInfo(number) });
  // 45 saniyəyə cavab verilməsə, buraxılmış zəng sayılır.
  setTimeout(() => {
    const current = findPhoneCall(item.id);
    if (current?.state === 'ringing') savePhoneCall({ ...current, state: 'missed', dispatcherId: null, endedAt: now(), waitSeconds: 45 });
  }, 45000);
}
function startPhoneSimulator() {
  const interval = Number(getConfig().phoneSimMs);
  if (phoneSimulator || !interval) return;
  setTimeout(ringPhone, Math.min(3000, interval));
  phoneSimulator = setInterval(ringPhone, interval);
}
function stopPhoneSimulator() {
  clearInterval(phoneSimulator);
  phoneSimulator = null;
}

// Demo reyestr axtarışı (FİN → şəxs). Real sistemdə backend dövlət reyestrinə sorğu göndərir.
const DEMO_PATIENTS = [
  { fin: '3KD72PA', name: 'Tamara', surname: 'Orlova', patronymic: 'İvanovna', birthDate: '06.02.1942', gender: 'female', address: 'Xətai rayonu, Nobel prospekti 15' },
  { fin: '6HN21VX', name: 'Akif', surname: 'Məlikov', patronymic: 'Rafiq oğlu', birthDate: '19.08.1973', gender: 'male', address: 'Nizami rayonu, Qara Qarayev prospekti 81' },
];

// ——— İşçilər (admin paneli) ———
const publicStaff = ({ password, ...member }) => ({ ...member, managerName: findStaff(member.managerId)?.name ?? null });
const sessionUser = (member) => ({
  id: member.id,
  role: member.role,
  rank: member.rank,
  desk: member.desk ?? null,
  pendingDesk: member.pendingDesk ?? null,
  managerId: member.managerId ?? null,
  login: member.login,
  name: member.name,
  phone: member.phone,
  presence: member.presence ?? 'ready',
  mustChangePassword: member.mustChangePassword,
});
const tempPassword = () => `Tmp-${Math.floor(1000 + Math.random() * 9000)}`;
const nextLogin = (role = 'dispatcher') => {
  const prefix = role === 'manager' ? 'MDR' : 'DSP';
  const used = db.staff.filter((item) => item.login?.startsWith(prefix)).map((item) => Number(item.login.split('-')[1])).filter(Number.isFinite);
  return `${prefix}-${String(Math.max(prefix === 'DSP' ? 100 : 0, ...used) + 1).padStart(4, '0')}`;
};
const requireManager = () => (me?.role === 'manager' ? null : reject('Bu bölmə yalnız müdir üçündür.', 403));
// Müdirin komandası üçün gündəlik göstəricilər (zəng sayı, buraxılmış, orta cavab, açıq çağırışlar).
function memberStats(member) {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const phone = db.phoneCalls.filter((item) => item.dispatcherId === member.id && new Date(item.at).getTime() > dayAgo);
  const calls = db.calls.filter((call) => call.dispatcherId === member.id);
  const answered = phone.filter((item) => item.state === 'ended');
  return {
    phoneCalls: phone.length,
    talkSeconds: answered.reduce((sum, item) => sum + (item.seconds ?? 0), 0),
    avgAnswerSeconds: answered.length ? Math.round(answered.reduce((sum, item) => sum + (item.waitSeconds ?? 0), 0) / answered.length) : null,
    openCalls: calls.filter((call) => call.status !== 'closed').length,
    closedToday: calls.filter((call) => call.status === 'closed' && new Date(call.createdAt).getTime() > dayAgo).length,
  };
}

function logAudit(action, target, params) {
  db.audit = [{ id: uid('au'), at: now(), actor: me?.name ?? 'Sistem', action, target, params }, ...db.audit];
}

// Admin əməliyyatları yalnız admin üçündür. Real backend bunu tokendəki rola görə yoxlamalıdır.
const requireAdmin = () => (me?.role === 'admin' ? null : reject('Bu əməliyyat yalnız admin üçündür.', 403));

function updateStaffMember(id, patch) {
  db.staff = db.staff.map((item) => (item.id === id ? { ...item, ...patch } : item));
  return findStaff(id);
}

// Dispetçerin əlində bitməmiş iş: açıq çağırış və ya aktiv / gözlədilən zəng.
const openWork = (member) =>
  db.calls.filter((call) => call.dispatcherId === member.id && call.status !== 'closed').length +
  db.phoneCalls.filter((item) => item.dispatcherId === member.id && ['active', 'held', 'dialing'].includes(item.state)).length;

// Dispetçer girişində seçilən masa hesabla uyğun gəlməlidir. Gözləyən masa dəyişikliyi (pendingDesk) işi yoxdursa əvvəlcə tətbiq olunur.
const DESK_REQUIRED = 'Masanı seçin: Tətbiq, Zəng və ya Müdir.';
function checkLoginDesk(member, desk) {
  if (!['app', 'phone', 'manager'].includes(desk)) return DESK_REQUIRED;
  if (member.role === 'manager') return desk === 'manager' ? null : 'Bu hesab müdir hesabıdır. «Müdir» seçib daxil olun.';
  if (desk === 'manager') return 'Bu hesab müdir hesabı deyil. Öz masanızı seçin.';
  applyPendingDesk(member.id);
  const current = findStaff(member.id).desk;
  if (current === desk) return null;
  return current === 'phone' ? 'Bu hesab zəng masasına təyin olunub. «Zəng» seçin.' : 'Bu hesab tətbiq masasına təyin olunub. «Tətbiq» seçin.';
}

// Müdirin təyin etdiyi masa dəyişikliyi dispetçerin işi bitəndə qüvvəyə minir.
function applyPendingDesk(memberId) {
  const member = memberId && findStaff(memberId);
  if (!member?.pendingDesk || openWork(member)) return;
  const updated = updateStaffMember(member.id, { desk: member.pendingDesk, pendingDesk: null });
  if (me?.id === member.id) me = { ...me, desk: updated.desk };
  emit('staff', { type: 'staff.updated', member: publicStaff(updated) });
}


const maskPhone = (phone = '') => phone.replace(/\d(?=(?:\D*\d){4})/g, '•');

// DEMO reyestr: real layihədə backend SİMA / şəxsiyyət vəsiqəsi xidmətindən məlumat alır. Frontend yalnız nəticəni göstərir.
const DEMO_REGISTRY = {
  '5ZK8H2P': { name: 'Nigar Həsənova', birthDate: '14.03.1995', gender: 'female', serial: 'AZE12345678' },
  '7RT3M9A': { name: 'Elvin Məmmədov', birthDate: '02.11.1988', gender: 'male', serial: 'AZE87654321' },
};
let pendingIdentity = null;
// Tam FİN və seriya yalnız serverdə saxlanılır; təsdiq addımında frontend-ə maskalanmış forma gedir,
// hesab yaradılandan sonra isə sahibinin öz profilində (GET /profile) tam göstərilir.
let pendingCard = null;
// Demo: başqa istifadəçilərin dəvət kodları (Ailə → "Kodla qoşul").
const DEMO_INVITES = {
  'TTY-5512': { name: 'Leyla Həsənova', relation: 'Ana', demoSos: true },
  'TTY-7340': { name: 'Rəşad Quliyev', relation: 'Dost' },
};
const FAMILY_DEMO_APPROVE_MS = 4000;
// SİMA sorğuları (demo). Real axın: backend SİMA-ya sorğu yaradır → istifadəçi QR-ı skan edir və ya tətbiqə keçir →
// SİMA-da üzlə təsdiqləyir → backend nəticəni alır. Frontend yalnız sorğunu başladır və statusunu yoxlayır (polling).
const simaRequests = new Map();
const SIMA_DEMO_APPROVE_MS = 3500; // demo: istifadəçi ~3,5 saniyəyə təsdiqləyir
const SIMA_TTL_MS = 120000;
const DEMO_SIMA_FIN = '5ZK8H2P'; // demo istifadəçinin (Nigar Həsənova) FİN-i — qeydiyyatlı hesab
// "dd.MM.yyyy" → yaş (səhv tarixdə null). Profilin yaşı həmişə doğum tarixindən hesablanır.
const ageFrom = (date) => ageFromBirthDate(date);
const withAge = (profile) => ({ ...profile, age: ageFrom(profile.birthDate) });
const maskFin = (fin) => `${fin.slice(0, 2)}•••${fin.slice(-2)}`;


// Demo: təcili əlaqəsi olduğum yaxınım (Ailə → "Kodla qoşul", TTY-5512) SOS göndərir və çağırışın bütün mərhələləri mənə görünür.
// Real sistemdə: GET /family/links hər əlaqənin aktiv çağırışını (call) da qaytarır, dəyişikliklər "family" kanalı ilə gəlir.
// [status, gözləmə ms]. Ekipaj "Yoldadır" və "Xəstəxanaya aparılır" mərhələlərində xəritədə hərəkət edir.
const FAMILY_FLOW = [
  ['pending', 0],
  ['accepted', 4000],
  ['on-way', 4000],
  ['arrived', 12000],
  ['hosp-request', 6000],
  ['hosp-selected', 5000],
  ['transporting', 5000],
  ['closed', 16000],
];
const FAMILY_PATIENT = { x: 46, y: 62, label: 'Nəsimi rayonu, Şəmsi Bədəlbəyli küçəsi 41' };
const lerp = (from, to, k) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
const withLatLng = (point) => ({ ...point, ...toLatLng(point) });
function updateLinkCall(linkId, patch) {
  const link = db.familyLinks.find((item) => item.id === linkId);
  if (!link || link.status !== 'accepted' || !link.call) return null;
  db.familyLinks = db.familyLinks.map((item) => (item.id === linkId ? { ...item, call: { ...item.call, ...patch, updatedAt: now() } } : item));
  const updated = db.familyLinks.find((item) => item.id === linkId);
  emit('family', { type: 'link.updated', link: clone(updated) });
  return updated;
}
// Ekipajın mövqeyi hər 1,5 saniyədən bir yenilənir (real sistemdə ekipajın GPS-i).
function moveFamilyUnit(linkId, from, to, duration) {
  const steps = Math.max(1, Math.round(duration / 1500));
  for (let index = 1; index <= steps; index += 1) {
    setTimeout(() => updateLinkCall(linkId, { unit: withLatLng(lerp(from, to, index / steps)) }), (duration / steps) * index - 200);
  }
}
function familyDemoSos(linkId) {
  const hospital = db.hospitals.find((item) => item.id === 'gov-1');
  const base = db.ambulances.find((item) => item.id === 'TTY-07') ?? { x: 70, y: 30 };
  const hospitalPoint = { short: hospital.short, ...withLatLng({ x: hospital.x, y: hospital.y }) };
  let elapsed = 0;
  FAMILY_FLOW.forEach(([status, wait], index) => {
    elapsed += wait;
    const next = FAMILY_FLOW[index + 1]?.[1] ?? 0;
    setTimeout(() => {
      const link = db.familyLinks.find((item) => item.id === linkId);
      if (!link || link.status !== 'accepted') return;
      const previous = link.call ?? {
        id: uid('fsos'), symptom: 'Ürək ağrısı', createdAt: now(), cancelled: false, outcome: null, ambulanceId: 'TTY-07',
        hospital: null, hospitalPoint: null, patient: withLatLng(FAMILY_PATIENT), unit: withLatLng({ x: base.x, y: base.y }), events: [],
      };
      const unitAt = status === 'arrived' || status === 'hosp-request' || status === 'hosp-selected' ? previous.patient : status === 'closed' ? hospitalPoint : previous.unit;
      const call = {
        ...previous,
        status,
        outcome: status === 'closed' ? 'hospitalized' : null,
        hospital: index >= 5 ? hospital.short : previous.hospital,
        hospitalPoint: index >= 5 ? hospitalPoint : null,
        unit: withLatLng({ x: unitAt.x, y: unitAt.y }),
        events: [...previous.events, { type: status === 'pending' ? 'created' : status, at: now() }],
        updatedAt: now(),
      };
      db.familyLinks = db.familyLinks.map((item) => (item.id === linkId ? { ...item, call } : item));
      emit('family', { type: 'link.updated', link: clone(db.familyLinks.find((item) => item.id === linkId)) });
      if (status === 'on-way') moveFamilyUnit(linkId, call.unit, call.patient, next);
      if (status === 'transporting') moveFamilyUnit(linkId, call.patient, hospitalPoint, next);
      const state = status === 'closed' ? 'hospitalized' : status;
      const body = status === 'pending' ? 'SOS göndərdi: {symptom}.' : index >= 5 ? 'Xəstəxana: {hospital}.' : 'Ekipaj {unit}.';
      pushNotification(db.profile.userId, 'family', '{name}: {status}', body, { name: link.name, status: status === 'pending' ? 'SOS' : CALL_STATES[state].label, symptom: call.symptom, hospital: call.hospital ?? '', unit: call.ambulanceId });
    }, elapsed);
  });
}

const rawApi = {
  // ——— Sessiya ———
  resumeSession(user) {
    me = user;
  },

  // İstifadəçi girişi demo rejimdə istənilən məlumatı qəbul edir.
  // Dispetçer və admin üçün xidməti ID və şifrə yoxlanılır (real yoxlama backend-də olacaq).
  // role: 'user' | 'dispatcher' | 'admin'. Dispetçer girişində desk məcburidir: 'app' | 'phone' | 'manager'.
  // Masa hesabla uyğun gəlməlidir (masanı müdir təyin edir), əks halda 403.
  login({ identifier = '', password = '', role = 'user', code = null, desk = null }) {
    // Ekipaj planşeti (/ekipaj): ekipaj kodu (TTY-07) + planşet şifrəsi. Kod tələb olunmur.
    if (role === 'crew') {
      const unit = db.ambulances.find((item) => item.id.toLowerCase() === identifier.trim().toLowerCase());
      if (!unit || password !== CREW_DEMO_PASSWORD) return reject('Ekipaj kodu və ya şifrə yanlışdır.', 401);
      if (unit.status !== 'available') return reject('Bu ekipaj hazırda xətdə deyil (təmirdə). Dispetçerə müraciət edin.', 403);
      me = { id: `crew-${unit.id}`, role: 'crew', unitId: unit.id, name: unit.id, provider: unit.provider, service: unit.service };
      return later({ token: `demo-token-${me.id}`, user: me });
    }
    if (role === 'user') {
      me = { ...demoUser, name: db.profile.name, phone: db.profile.phone };
      return later({ token: `demo-token-${me.id}`, user: me });
    }
    // "Dispetçer" girişi dispetçer və müdir hesablarını qəbul edir; rol hesabın özündən gəlir.
    const roles = role === 'dispatcher' ? ['dispatcher', 'manager'] : [role];
    const member = db.staff.find((item) => roles.includes(item.role) && item.login?.toLowerCase() === identifier.trim().toLowerCase());
    if (!member || member.password !== password) return reject('Xidməti ID və ya şifrə yanlışdır.', 401);
    if (member.status === 'blocked') return reject('Hesabınız bloklanıb. Admininizə müraciət edin.', 403);
    if (role === 'dispatcher') {
      const deskError = checkLoginDesk(member, desk);
      if (deskError) return reject(deskError, deskError === DESK_REQUIRED ? 400 : 403);
    }
    // İkinci addım (yalnız admin): iş telefonuna 6 rəqəmli kod. Dispetçer və müdir ID + şifrə ilə daxil olur.
    // Demo rejimdə istənilən 6 rəqəm qəbul olunur.
    const needsCode = member.role === 'admin';
    if (needsCode && !code) return later({ otpRequired: true, phone: maskPhone(member.phone) });
    if (needsCode && !/^\d{6}$/.test(String(code))) return reject('Kod yanlışdır.', 401);
    updateStaffMember(member.id, { lastLoginAt: now(), presence: member.role === 'admin' ? 'offline' : 'ready' });
    me = sessionUser(findStaff(member.id));
    return later({ token: `demo-token-${me.id}`, user: me });
  },

  // SİMA ilə giriş və ya qeydiyyat. purpose: 'login' | 'register'. FİN və ya vəsiqə tələb olunmur — şəxsiyyəti SİMA özü təsdiqləyir.
  simaStart({ purpose = 'login' } = {}) {
    const requestId = uid('sima');
    simaRequests.set(requestId, { purpose, createdAt: Date.now() });
    return later({ requestId, qr: `https://sima.az/auth?request=${requestId}`, deepLink: `sima://auth?request=${requestId}`, expiresIn: SIMA_TTL_MS / 1000 });
  },
  // Cavab: { status: 'pending' | 'expired' | 'rejected' } və ya təsdiqdən sonra:
  //   login + hesab var    → { status: 'approved', token, user }
  //   login + hesab yoxdur → { status: 'approved', registered: false, identity }  (qeydiyyata keçir)
  //   register             → { status: 'approved', identity }
  simaStatus(requestId) {
    const request = simaRequests.get(requestId);
    if (!request) return reject('SİMA sorğusu tapılmadı. Yenidən başlayın.', 404);
    const age = Date.now() - request.createdAt;
    if (age > SIMA_TTL_MS) return later({ status: 'expired' });
    if (age < SIMA_DEMO_APPROVE_MS) return later({ status: 'pending' });
    simaRequests.delete(requestId);
    const person = DEMO_REGISTRY[DEMO_SIMA_FIN];
    if (request.purpose === 'login' && db.profile.name === person.name) {
      me = { ...demoUser, name: db.profile.name, phone: db.profile.phone };
      return later({ status: 'approved', token: `demo-token-${me.id}`, user: me });
    }
    pendingCard = { fin: DEMO_SIMA_FIN, serial: person.serial };
    pendingIdentity = { token: uid('idv'), method: 'sima', ...person, serial: undefined, age: ageFrom(person.birthDate), finMasked: maskFin(DEMO_SIMA_FIN), photo: demoIdPhoto(person.name), phone: '+994 50 555 12 34' };
    return later({ status: 'approved', registered: request.purpose === 'login' ? false : undefined, identity: pendingIdentity });
  },

  // Qeydiyyatın 1-ci addımı: şəxsiyyəti təsdiqləmək. method: 'sima' (SİMA tətbiqində təsdiq) | 'id' (FİN + seriya).
  // Demo: istənilən düzgün formatlı FİN qəbul olunur; cədvəldə olmayan FİN üçün nümunə şəxs qaytarılır.
  verifyIdentity({ method = 'id', fin = '', serial = '' }) {
    const code = fin.trim().toUpperCase();
    if (!/^[A-Z0-9]{7}$/.test(code)) return reject('FİN yanlışdır.', 400);
    if (method === 'id' && !/^(AZE\d{8}|AA\d{7})$/.test(serial.toUpperCase().replace(/\s/g, ''))) return reject('Seriya nömrəsi yanlışdır.', 400);
    const person = DEMO_REGISTRY[code] ?? { name: 'Nigar Həsənova', birthDate: '14.03.1995', gender: 'female' };
    pendingCard = { fin: code, serial: method === 'id' ? serial.toUpperCase().replace(/\s/g, '') : person.serial };
    pendingIdentity = { token: uid('idv'), method, ...person, serial: undefined, age: ageFrom(person.birthDate), finMasked: maskFin(code), photo: demoIdPhoto(person.name) };
    return later(pendingIdentity, method === 'sima' ? 2200 : undefined);
  },
  // 2-ci addım (telefon SMS kodu ilə təsdiqləndikdən sonra): hesab yaradılır. Ad, yaş və şəkil reyestrdən götürülür.
  register({ identityToken, phone }) {
    const identity = pendingIdentity && pendingIdentity.token === identityToken ? pendingIdentity : null;
    if (!identity) return reject('Şəxsiyyət təsdiqi tapılmadı. Yenidən başlayın.', 400);
    pendingIdentity = null;
    db.profile = {
      ...db.profile,
      name: identity.name,
      age: identity.age,
      birthDate: identity.birthDate,
      idPhoto: identity.photo,
      photo: null,
      verified: { method: identity.method, at: now() },
      idCard: pendingCard,
      phone: phone?.trim() || db.profile.phone,
    };
    me = { ...demoUser, name: db.profile.name, phone: db.profile.phone };
    return later({ token: `demo-token-${me.id}`, user: me });
  },
  requestOtp: () => later({ sent: true }),
  verifyOtp: () => later({ verified: true }),
  resetPassword: () => later({ ok: true }),

  // İlk girişdə (və ya admin şifrəni sıfırlayandan sonra) işçi müvəqqəti şifrəni dəyişir.
  changePassword({ current, next }) {
    const member = me && findStaff(me.id);
    if (!member) return reject('Sessiya tapılmadı.', 401);
    if (member.password !== current) return reject('Hazırkı şifrə yanlışdır.', 400);
    if (current === next) return reject('Yeni şifrə köhnəsindən fərqli olmalıdır.', 400);
    me = sessionUser(updateStaffMember(member.id, { password: next, mustChangePassword: false, status: 'active' }));
    return later(me);
  },

  logout() {
    if (me && findStaff(me.id)) updateStaffMember(me.id, { presence: 'offline' });
    me = null;
    clearTimeout(crewDemoTimer);
    crewDemoTimer = null;
    stopSimulator();
    stopPhoneSimulator();
    return later({ ok: true });
  },

  // Giriş ekranı üçün açıq ayarlar (sessiyasız).
  // ——— Admin: işçilər ———
  getStaff: () => requireAdmin() ?? later(db.staff.map(publicStaff)),

  // Dəvət: xidməti ID və müvəqqəti şifrə yaranır. Şifrə yalnız bu cavabda bir dəfə qaytarılır.
  // role: dispatcher | manager. Dispetçer üçün managerId (komanda) verilir; masa əvvəlcə "Zəng" olur, sonra müdir dəyişir.
  inviteStaff({ name, phone, role = 'dispatcher', managerId = null }) {
    const desk = 'phone';
    const denied = requireAdmin();
    if (denied) return denied;
    const password = tempPassword();
    const isManager = role === 'manager';
    const member = { id: uid(isManager ? 'mgr' : 'd'), role: isManager ? 'manager' : 'dispatcher', rank: isManager ? 'manager' : 'dispatcher', desk: isManager ? null : desk, managerId: isManager ? null : managerId, login: nextLogin(role), name, phone, status: 'invited', presence: 'offline', mustChangePassword: true, password, lastLoginAt: null, createdAt: now() };
    db.staff = [...db.staff, member];
    logAudit(isManager ? 'Müdir dəvət edildi' : 'Dispetçer dəvət edildi', `${name} (${member.login})`);
    return later({ member: publicStaff(member), tempPassword: password });
  },

  updateStaff(id, patch) {
    const denied = requireAdmin();
    if (denied) return denied;
    const member = findStaff(id);
    if (!member) return reject('İşçi tapılmadı.', 404);
    const allowed = { name: patch.name ?? member.name, phone: patch.phone ?? member.phone };
    // Masa (zəng / tətbiq) müdirin işidir (setMemberDesk). Admin yalnız komandanı (müdiri) dəyişir.
    if (member.role === 'dispatcher') allowed.managerId = patch.managerId !== undefined ? patch.managerId : member.managerId;
    if (allowed.managerId !== member.managerId) logAudit('Komanda dəyişdirildi', `${member.name} → ${findStaff(allowed.managerId)?.name ?? '—'}`);
    if (patch.name || patch.phone) logAudit('Hesab məlumatı dəyişdirildi', `${member.name} (${member.login})`);
    return later(publicStaff(updateStaffMember(id, allowed)));
  },

  setStaffStatus(id, status) {
    const denied = requireAdmin();
    if (denied) return denied;
    const member = findStaff(id);
    if (!member) return reject('İşçi tapılmadı.', 404);
    if (member.id === me.id) return reject('Öz hesabınızı bloklaya bilməzsiniz.', 409);
    const next = status === 'blocked' ? 'blocked' : member.mustChangePassword ? 'invited' : 'active';
    logAudit(next === 'blocked' ? 'Hesab bloklandı' : 'Hesab aktivləşdirildi', `${member.name} (${member.login})`);
    return later(publicStaff(updateStaffMember(id, { status: next })));
  },

  resetStaffPassword(id) {
    const denied = requireAdmin();
    if (denied) return denied;
    const member = findStaff(id);
    if (!member || !member.login) return reject('İşçi tapılmadı.', 404);
    const password = tempPassword();
    logAudit('Şifrə sıfırlandı', `${member.name} (${member.login})`);
    return later({ member: publicStaff(updateStaffMember(id, { password, mustChangePassword: true })), tempPassword: password });
  },

  // ——— Admin: resurslar, audit, ayarlar ———
  updateHospital(id, patch) {
    const denied = requireAdmin();
    if (denied) return denied;
    const hospital = findHospital(id);
    if (!hospital) return reject('Xəstəxana tapılmadı.', 404);
    const freeBeds = patch.freeBeds != null ? Math.max(0, Math.min(999, Math.round(Number(patch.freeBeds)) || 0)) : hospital.freeBeds;
    const next = { ...hospital, emergency: patch.emergency ?? hospital.emergency, active: patch.active ?? hospital.active, freeBeds };
    db.hospitals = db.hospitals.map((item) => (item.id === id ? next : item));
    if (patch.active !== undefined && patch.active !== hospital.active) logAudit(patch.active ? 'Xəstəxana aktivləşdirildi' : 'Xəstəxana deaktiv edildi', hospital.short);
    else if (patch.emergency && patch.emergency !== hospital.emergency) logAudit('Təcili qəbul statusu yeniləndi', `${hospital.short}: ${EMERGENCY_STATUS[patch.emergency].label}`);
    else if (patch.freeBeds != null && freeBeds !== hospital.freeBeds) logAudit('Boş yer sayı yeniləndi', `${hospital.short}: ${freeBeds}`);
    return later(next);
  },

  updateAmbulance(id, patch) {
    const denied = requireAdmin();
    if (denied) return denied;
    const unit = db.ambulances.find((item) => item.id === id);
    if (!unit) return reject('Ekipaj tapılmadı.', 404);
    const next = { ...unit, status: patch.status ?? unit.status };
    db.ambulances = db.ambulances.map((item) => (item.id === id ? next : item));
    logAudit(next.status === 'service' ? 'Ekipaj texniki baxışa göndərildi' : 'Ekipaj xəttə qaytarıldı', id);
    return later(next);
  },

  addAmbulance({ id, provider, service, type, crew }) {
    const denied = requireAdmin();
    if (denied) return denied;
    const code = id.trim().toUpperCase();
    if (db.ambulances.some((item) => item.id === code)) return reject('Bu kodla ekipaj artıq var.', 409);
    const point = { x: 20 + Math.round(Math.random() * 60), y: 20 + Math.round(Math.random() * 60) };
    const unit = { id: code, provider, service, type, crew, status: 'available', ...point, ...toLatLng(point) };
    db.ambulances = [...db.ambulances, unit];
    logAudit('Yeni ekipaj əlavə edildi', code);
    return later(unit);
  },

  getAudit: () => requireAdmin() ?? later(db.audit),

  // ——— Tibbi profil ———
  // age — serverin doğum tarixindən hesabladığı sahədir (yalnız oxunur).
  getProfile: () => later(withAge(db.profile)),
  updateProfile(patch) {
    // Reyestrdən gələn sahələri istifadəçi dəyişə bilməz (server də bunu yoxlamalıdır): ad, doğum tarixi, sənəd.
    const { idPhoto, verified, idCard, age, birthDate, ...rest } = patch;
    if (birthDate !== undefined && !db.profile.verified) {
      if (birthDate && ageFrom(birthDate) == null) return reject('Doğum tarixi düzgün deyil.', 400);
      rest.birthDate = birthDate || null;
    }
    const locked = db.profile.verified ? { name: db.profile.name, birthDate: db.profile.birthDate } : {};
    db.profile = withAge({ ...db.profile, ...rest, ...locked });
    return later(db.profile);
  },
  addRecord(record) {
    db.profile = { ...db.profile, records: [{ id: uid('r'), prescription: [], ...record }, ...db.profile.records] };
    return later(db.profile);
  },

  // ——— Ailə ———
  getFamily: () => later(db.family),

  // Başqasının dəvət kodu ilə ona müraciət: təsdiqlənəndə mən onun təcili əlaqəsi oluram (o SOS göndərəndə mənə bildiriş gəlir).
  getFamilyLinks: () => later(db.familyLinks),
  joinFamily({ code = '' }) {
    const value = code.trim().toUpperCase();
    if (!/^TTY-\d{4}$/.test(value)) return reject('Kod belə olmalıdır: TTY-1234.', 400);
    if (db.family.some((item) => item.inviteCode === value)) return reject('Bu, sizin öz dəvət kodunuzdur. Onu ailə üzvünüzə göndərin.', 400);
    if (db.familyLinks.some((item) => item.code === value)) return reject('Bu koda artıq müraciət göndərmisiniz.', 409);
    const owner = DEMO_INVITES[value];
    if (!owner) return reject('Bu kodla dəvət tapılmadı. Kodu yenidən yoxlayın.', 404);
    const { demoSos, ...ownerInfo } = owner;
    const link = { id: uid('fl'), code: value, ...ownerInfo, status: 'requested', call: null, at: now() };
    db.familyLinks = [...db.familyLinks, link];
    // Demo: qarşı tərəf müraciəti bir neçə saniyəyə təsdiqləyir.
    setTimeout(() => {
      db.familyLinks = db.familyLinks.map((item) => (item.id === link.id ? { ...item, status: 'accepted' } : item));
      const approved = db.familyLinks.find((item) => item.id === link.id);
      if (!approved) return;
      emit('family', { type: 'link.updated', link: clone(approved) });
      pushNotification(db.profile.userId, 'family', '{name} müraciətinizi təsdiqlədi', 'İndi o SOS göndərəndə Sizə bildiriş gələcək.', { name: approved.name });
      if (owner.demoSos) setTimeout(() => familyDemoSos(link.id), FAMILY_DEMO_APPROVE_MS * 1.5);
    }, FAMILY_DEMO_APPROVE_MS);
    return later(link);
  },
  leaveFamily(id) {
    db.familyLinks = db.familyLinks.filter((item) => item.id !== id);
    return later({ ok: true });
  },
  inviteFamily(data) {
    const member = { id: uid('f'), status: 'pending', shareLocation: true, shareMedical: false, inviteCode: `TTY-${Math.floor(1000 + Math.random() * 9000)}`, ...data };
    db.family = [...db.family, member];
    return later(member);
  },
  acceptFamilyInvite(id) {
    db.family = db.family.map((item) => (item.id === id ? { ...item, status: 'accepted' } : item));
    const member = db.family.find((item) => item.id === id);
    if (member) pushNotification(db.profile.userId, 'family', '{name} dəvəti qəbul etdi', 'SOS zamanı ona bildiriş gedəcək.', { name: member.name });
    return later(member);
  },
  updateFamilyMember(id, patch) {
    db.family = db.family.map((item) => (item.id === id ? { ...item, ...patch } : item));
    return later(db.family.find((item) => item.id === id));
  },
  removeFamilyMember(id) {
    db.family = db.family.filter((item) => item.id !== id);
    return later({ ok: true });
  },

  // ——— Resurslar ———
  // Deaktiv xəstəxanalar yalnız adminə görünür.
  // Yaxınlıqdakı apteklər (xəritə). Real layihədə istifadəçinin məkanına görə serverdən gəlir.
  getPharmacies: () => later([...db.pharmacies].sort((a, b) => a.distance - b.distance)),
  // ——— Çağırış növləri (səbəblər) ———
  // Vətəndaş: aktiv və "Vətəndaş tətbiqində" işarəli növlər (SOS kartları). Dispetçer: aktivlər (zəng vərəqəsi).
  // Müdir: hamısı (deaktivlər də). Dəyişiklik "reasons" kanalı ilə gedir.
  getReasons() {
    // Token olmadan da işləyir (vətəndaş siyahısı): SOS ekranı girişdən əvvəl də açıla bilər.
    if (!me || me.role === 'user') return later(db.reasons.filter((item) => item.active !== false && item.citizen));
    return later(me.role === 'manager' || me.role === 'admin' ? db.reasons : db.reasons.filter((item) => item.active !== false));
  },
  // Müdir (həkim) yeni çağırış növü əlavə edir: ad, Qırmızı / Sadə, vətəndaş tətbiqində göstərilsin ya yox.
  createReason({ label = '', redFlag = false, citizen = false } = {}) {
    const denied = requireManager();
    if (denied) return denied;
    const name = label.trim().replace(/\s+/g, ' ');
    if (name.length < 2) return reject('Növün adını yazın.', 400);
    if (name.length > 60) return reject('Ad 60 simvoldan uzun olmamalıdır.', 400);
    if (db.reasons.some((item) => item.label.toLowerCase() === name.toLowerCase())) return reject('Bu adda növ artıq var.', 409);
    const reason = { id: uid('rsn'), label: name, icon: redFlag ? 'flag' : 'aid', redFlag: Boolean(redFlag), active: true, builtIn: false, citizen: Boolean(citizen), updatedAt: now(), updatedBy: me.name };
    // "Digər" siyahının sonunda qalır.
    const otherIndex = db.reasons.findIndex((item) => item.id === 'other');
    db.reasons = otherIndex < 0 ? [...db.reasons, reason] : [...db.reasons.slice(0, otherIndex), reason, ...db.reasons.slice(otherIndex)];
    logAudit('Yeni çağırış növü', `${name} (${redFlag ? 'qırmızı' : 'sadə'}${citizen ? ', vətəndaş tətbiqində' : ''})`);
    emit('reasons', { type: 'reason.upserted', reason });
    return later(reason);
  },
  // patch: { label?, redFlag?, active?, citizen? }. Sabit növlərin adı dəyişmir (vətəndaş tətbiqi və tərcümələr ona bağlıdır), "Digər" söndürülmür.
  updateReason(id, patch = {}) {
    const denied = requireManager();
    if (denied) return denied;
    const reason = db.reasons.find((item) => item.id === id);
    if (!reason) return reject('Çağırış növü tapılmadı.', 404);
    const next = { ...reason, updatedAt: now(), updatedBy: me.name };
    if (patch.label !== undefined) {
      if (reason.builtIn) return reject('Sabit növün adı dəyişdirilmir.', 400);
      const name = String(patch.label).trim().replace(/\s+/g, ' ');
      if (name.length < 2) return reject('Növün adını yazın.', 400);
      if (db.reasons.some((item) => item.id !== id && item.label.toLowerCase() === name.toLowerCase())) return reject('Bu adda növ artıq var.', 409);
      next.label = name;
    }
    if (patch.redFlag !== undefined) next.redFlag = Boolean(patch.redFlag);
    if (patch.active !== undefined) {
      if (id === 'other' && !patch.active) return reject('«Digər» növü həmişə aktiv qalır.', 400);
      next.active = Boolean(patch.active);
    }
    if (patch.citizen !== undefined) {
      if (id === 'other' && !patch.citizen) return reject('«Digər» vətəndaş tətbiqində həmişə qalır.', 400);
      next.citizen = Boolean(patch.citizen);
    }
    db.reasons = db.reasons.map((item) => (item.id === id ? next : item));
    const changes = [
      next.redFlag !== reason.redFlag && (next.redFlag ? 'qırmızı' : 'sadə'),
      next.active !== reason.active && (next.active ? 'aktiv' : 'deaktiv'),
      next.citizen !== reason.citizen && (next.citizen ? 'vətəndaş tətbiqinə əlavə edildi' : 'vətəndaş tətbiqindən çıxarıldı'),
      next.label !== reason.label && `ad: ${next.label}`,
    ].filter(Boolean);
    if (changes.length) logAudit('Çağırış növü dəyişdi', `${reason.label}: ${changes.join(', ')}`);
    emit('reasons', { type: 'reason.upserted', reason: next });
    return later(next);
  },

  getHospitals: () => later(me?.role === 'admin' ? db.hospitals : db.hospitals.filter((item) => item.active !== false)),
  // activeCall — ekipajın hazırkı çağırışı (bütün dispetçerlərin çağırışlarına görə), "boş / dolu" üçün.
  getAmbulances: () =>
    later(
      db.ambulances.map((unit) => {
        const call = db.calls.find((item) => item.ambulanceId === unit.id && CREW_BUSY.includes(item.status));
        return { ...unit, activeCall: call ? { id: call.id, protocol: call.protocol, status: call.status } : null };
      }),
    ),

  // ——— Çağırışlar ———
  // İşçi paneli: dispetçer yalnız özünə aid və öz masasının gözləyən çağırışlarını alır, müdir hamısını (bax: canSee).
  getCalls() {
    if (me?.role === 'crew') scheduleCrewDemo();
    return later(db.calls.filter((call) => canSee(me, call)));
  },
  getMyCalls: () => later(db.calls.filter((call) => call.userId === me?.id)),

  // forOther: { name, age, gender, relation } — vətəndaş başqası üçün (qonşu, yoldan keçən) çağırır.
  // Onda xəstənin adı / yaşı formadan gəlir, vətəndaşın tibbi məlumatı və sənəd şəkli getmir, ailəsinə bildiriş getmir.
  // Zəng edən (callerName / callerPhone) vətəndaşın özüdür: statusu öz tətbiqində izləyir.
  createCall({ symptomId, provider, service, hospitalId, doctor, note, voice, location, shareMedical, forOther = null }) {
    if (!me) return reject('Sessiya tapılmadı.', 401);
    const { profile } = db;
    const other = forOther
      ? { name: forOther.name?.trim() || 'Naməlum şəxs', age: forOther.age ? Number(forOther.age) : null, gender: forOther.gender || null, relation: forOther.relation || 'other', addressNote: String(forOther.addressNote ?? '').trim().slice(0, 300) || null }
      : null;
    const call = buildCall({
      person: other
        ? { userId: me.id, name: other.name, phone: profile.phone, age: other.age, photo: null }
        : { userId: me.id, name: profile.name, phone: profile.phone, age: ageFrom(profile.birthDate), photo: profile.idPhoto ?? null },
      symptomId,
      provider,
      service,
      hospitalId,
      doctor,
      note,
      voice,
      location,
      extra: other
        ? { forOther: { relation: other.relation, addressNote: other.addressNote }, gender: other.gender, callerName: profile.name, callerPhone: profile.phone, ...(location?.address ? { address: location.address } : {}) }
        : { forOther: null, gender: profile.gender ?? null, ...(location?.address ? { address: location.address } : {}) },
      medical: !other && shareMedical ? { blood: profile.blood, allergies: profile.allergies, conditions: profile.conditions, notes: profile.notes ?? '', permanentMedications: profile.permanentMedications ?? '', records: (profile.records ?? []).map(({ title, date, doctor, hospital }) => ({ title, date, doctor, hospital })) } : null,
    });
    saveCall(call);
    const serviceInfo = findService(call.provider, call.service);
    const clinic = findHospital(call.hospitalId)?.short;
    pushNotification(me.id, 'sos', 'Çağırış göndərildi', clinic ? '{service}, {hospital}.' : '{service}.', { service: serviceInfo.label, hospital: clinic });

    // Demo simulyasiya: qəbul etmiş ailə üzvü bir neçə saniyəyə cavab verir. Real sistemdə cavabı ailə üzvü öz cihazından göndərir.
    // Başqası üçün çağırışda ailəyə bildiriş getmir (xəstə o deyil).
    const member = db.family.find((item) => item.status === 'accepted');
    if (member && serviceInfo.urgent && !other) setTimeout(() => addFamilyReply(call.id, member, 'Yoldayam'), 6000);
    if (me.role === 'user') citizenDemoFlow(call);

    return later(call);
  },

  // Zəng dispetçeri vərəqəni doldurub çağırış yaradır. Ünvan rayon + küçə + korpus / mərtəbə / mənzil + oriyentirdən yığılır.
  // patient: { fin, name, surname, patronymic, age, gender }; caller: { phone, extraPhone, name }.
  createPhoneCall({ phoneCallId = null, address = {}, symptomId, note = '', patient = {}, caller = {}, provider = 'government' }) {
    if (me?.role !== 'dispatcher' || me.desk !== 'phone') return reject('Zəng vərəqəsini yalnız zəng dispetçeri yaradır.', 403);
    const reason = db.reasons.find((item) => item.id === symptomId);
    if (!reason || reason.active === false) return reject('Çağırışın səbəbini seçin.', 400);
    if (!caller.phone?.trim()) return reject('Çağıran şəxsin nömrəsini yazın.', 400);
    const district = districtOf(address.districtId);
    if (!district || !address.street?.trim()) return reject('Ünvanı yazın: rayon və küçə.', 400);
    // Demo geokod: rayonun mərkəzi + kiçik sürüşmə. Real ünvanı backend xəritə xidməti ilə tapacaq.
    const point = { x: Math.max(4, Math.min(96, district.x + Math.round(Math.random() * 8 - 4))), y: Math.max(4, Math.min(96, district.y + Math.round(Math.random() * 8 - 4))) };
    const fullName = [patient.surname, patient.name, patient.patronymic].filter((item) => item?.trim()).join(' ') || 'Naməlum xəstə';
    const call = buildCall({
      source: 'phone',
      person: { name: fullName, phone: caller.phone.trim(), age: patient.age ? Number(patient.age) : null, photo: null },
      symptomId,
      provider,
      note: note.trim(),
      location: { label: addressLabel({ ...address, districtId: district.id }), ...point, ...toLatLng(point) },
      medical: null,
      extra: {
        address: { districtId: district.id, street: address.street.trim(), building: address.building || '', block: address.block || '', floor: address.floor || '', apt: address.apt || '', landmark: address.landmark?.trim() || '' },
        birthDate: patient.birthDate || null,
        callerPhone: caller.phone.trim(),
        callerExtra: caller.extraPhone?.trim() || '',
        callerName: caller.name?.trim() || '',
        gender: patient.gender || null,
        fin: patient.fin ? patient.fin.toUpperCase() : null,
        condition: 'Telefonla',
        messages: [],
      },
    });
    saveCall(call);
    const phoneCall = phoneCallId && findPhoneCall(phoneCallId);
    if (phoneCall) savePhoneCall({ ...phoneCall, callId: call.id, outcome: null });
    return later(call);
  },

  // FİN ilə reyestr sorğusu (zəng vərəqəsi → "Sorğula").
  lookupPatient({ fin = '' }) {
    const code = fin.trim().toUpperCase();
    if (!/^[A-Z0-9]{7}$/.test(code)) return reject('FİN 7 simvol olmalıdır.', 400);
    const known = DEMO_PATIENTS.find((item) => item.fin === code);
    if (known) return later({ ...known, age: ageFrom(known.birthDate) });
    const registry = DEMO_REGISTRY[code];
    if (registry) {
      const [name, surname] = registry.name.split(' ');
      return later({ fin: code, name, surname, patronymic: '', birthDate: registry.birthDate, age: ageFrom(registry.birthDate), gender: registry.gender, address: '' });
    }
    return reject('Bu FİN ilə şəxs tapılmadı (demo). Məlumatı əl ilə yazın.', 404);
  },

  // Tətbiq dispetçeri gözləyən çağırışı özünə götürür. Eyni anda başqası götürübsə, 409.
  acceptCall(id) {
    const call = findCall(id);
    if (!call) return reject('Çağırış tapılmadı.', 404);
    if (me?.role !== 'dispatcher') return reject('Çağırışı yalnız dispetçer qəbul edir.', 403);
    if (call.status !== 'pending') return reject('Bu çağırışı artıq başqa dispetçer qəbul edib.', 409);
    const next = moveTo({ ...call, dispatcherId: me.id, dispatcherName: me.name }, 'accepted', { actor: me.name });
    return later(saveCall(next));
  },

  // Müdir: dispetçer xətdən çıxanda onun açıq çağırışını başqasına ötürür.
  transferCall(id, toId) {
    const denied = requireManager();
    if (denied) return denied;
    const call = findCall(id);
    const target = findStaff(toId);
    if (!call || !target || target.role !== 'dispatcher') return reject('Çağırış və ya dispetçer tapılmadı.', 404);
    const next = withEvent({ ...call, dispatcherId: target.id, dispatcherName: target.name }, 'transfer', 'Çağırış ötürüldü: {from} → {to}', { from: call.dispatcherName ?? '—', to: target.name });
    return later(saveCall(next));
  },

  // Dispetçer dəyişikliyi. Server hər dəyişikliyi hadisə jurnalına (events) özü yazır.
  // Status addımları: accepted → on-way → arrived → (hosp-request → hosp-selected → transporting) → closed { outcome }.
  updateCall(id, patch) {
    const call = findCall(id);
    if (!call) return reject('Çağırış tapılmadı.', 404);
    if (me?.role === 'dispatcher' && call.dispatcherId && call.dispatcherId !== me.id) return reject('Bu çağırış başqa dispetçerə aiddir.', 403);
    // Ekipaj (həkim planşeti) yalnız öz çağırışının addımlarını qeyd edir: çatdıq, icazə istə, aparırıq, bağla.
    if (me?.role === 'crew') {
      if (call.ambulanceId !== me.unitId) return reject('Bu çağırış sizin ekipaja aid deyil.', 403);
      if (Object.keys(patch).some((key) => !['status', 'outcome'].includes(key)) || !crewStepAllowed(call, patch)) return reject('Bu addıma indi keçmək olmur.', 409);
    }
    let next = { ...call };

    // Hadisə yeri: dispetçer ünvan axtarışından seçir, xəritəyə basır və ya ünvanı düzəldir. Ekipajın məsafəsi yenidən hesablanır.
    // location: { lat, lng } və/və ya { label, address: { districtId, street, building, block, floor, apt, landmark } }.
    if (patch.location) {
      const hasCoordsPatch = patch.location.lat != null || patch.location.x != null;
      if (hasCoordsPatch) {
        const point = patch.location.lat != null ? { lat: Number(patch.location.lat), lng: Number(patch.location.lng) } : { x: Number(patch.location.x), y: Number(patch.location.y) };
        const xy = toXY(point);
        if (!xy || xy.x < -20 || xy.x > 120 || xy.y < -20 || xy.y > 120) return reject('Ünvan xidmət ərazisindən kənardadır.', 400);
        Object.assign(next, { x: Math.round(xy.x * 10) / 10, y: Math.round(xy.y * 10) / 10 }, point.lat != null ? point : toLatLng(xy));
        const unit = db.ambulances.find((item) => item.id === next.ambulanceId);
        if (unit && ['pending', 'accepted', 'on-way'].includes(next.status)) next.eta = etaLabel(unit, next);
      }
      if (patch.location.address) {
        const address = { districtId: null, street: '', building: '', block: '', floor: '', apt: '', landmark: '', ...(call.address ?? {}), ...patch.location.address };
        next.address = address;
        next.location = patch.location.label?.trim() || addressLabel(address) || call.location;
      } else if (patch.location.label?.trim()) {
        next.location = patch.location.label.trim();
      }
      next = next.location !== call.location
        ? withEvent(next, 'update', 'Ünvan dəyişdirildi: {address}', { address: next.location })
        : withEvent(next, 'update', 'Hadisə yeri dəqiqləşdirildi: {lat}, {lng}', { lat: next.lat, lng: next.lng });
    }

    // Xəstə və çağıran haqqında məlumatın düzəlişi (məs. imtina vərəqəsində). Yalnız bu sahələr dəyişə bilər.
    if (patch.details) {
      const fields = ['name', 'age', 'gender', 'birthDate', 'callerName', 'callerPhone'];
      const changed = fields.filter((key) => patch.details[key] !== undefined && String(patch.details[key] ?? '') !== String(call[key] ?? ''));
      changed.forEach((key) => {
        const value = patch.details[key];
        next[key] = key === 'age' ? (value === '' || value == null ? null : Number(value)) : typeof value === 'string' ? value.trim() : value;
      });
      if (changed.length) next = withEvent(next, 'update', 'Məlumat düzəldildi: {fields}', { fields: changed.join(', ') });
    }

    // "Ekipaj gözləyir": uyğun boş ekipaj yoxdur, dispetçer çağırışı gözləmə siyahısına atır.
    // Ekipaj yola salınanda və ya çağırış bağlananda siyahıdan özü çıxır.
    if (patch.waitCrew === true && !call.waitingCrew) {
      next.waitingCrew = { at: now(), by: me?.name ?? 'Sistem' };
      next = withEvent(next, 'update', 'Ekipaj gözləmə siyahısına əlavə edildi');
    } else if (patch.waitCrew === false && call.waitingCrew) {
      next.waitingCrew = null;
      next = withEvent(next, 'update', 'Ekipaj gözləmə siyahısından çıxarıldı');
    }

    if (patch.provider && patch.provider !== call.provider) {
      next.provider = patch.provider;
      next = withEvent(next, 'update', 'Briqada tipi: {provider}', { provider: PROVIDER_LABELS[patch.provider] });
    }
    // Briqada tipi dəyişəndə köhnə xidmət yeni tipdə yoxdursa, ambulansa qayıdır.
    const service = patch.service ?? (findService(next.provider, call.service) ? call.service : 'ambulance');
    if (service !== call.service) {
      next.service = service;
      if (service !== 'doctor') next.doctor = null;
      next = withEvent(next, 'update', 'Xidmət: {service}', { service: findService(next.provider, service)?.label ?? service });
    }
    if (patch.hospitalId && patch.hospitalId !== call.hospitalId && patch.status !== 'hosp-selected') {
      next.hospitalId = patch.hospitalId;
      next = withEvent(next, 'update', 'Xəstəxana: {hospital}', { hospital: findHospital(patch.hospitalId)?.short ?? patch.hospitalId });
    }
    if (patch.ambulanceId && patch.ambulanceId !== call.ambulanceId) {
      const ambulance = db.ambulances.find((item) => item.id === patch.ambulanceId);
      next.ambulanceId = patch.ambulanceId;
      next.eta = ambulance ? etaLabel(ambulance, call) : call.eta;
      next = withEvent(next, 'assigned', 'Ekipaj təyin edildi: {unit}', { unit: patch.ambulanceId });
    }
    // Dərəcə (Qırmızı / Sadə): sistem yalnız təklif edir, dispetçer təsdiqləyir və ya səbəb yazaraq dəyişir.
    if (patch.redFlag != null && Boolean(patch.redFlag) !== Boolean(call.redFlag)) {
      if (!String(patch.levelReason ?? '').trim()) return reject('Dərəcəni dəyişmək üçün səbəb yazın.', 400);
      next.redFlag = Boolean(patch.redFlag);
      next.levelConfirmed = true;
      next = withEvent(next, 'level', 'Dərəcə dəyişdirildi: {from} → {to}. Səbəb: {reason}', { from: levelLabel(call.redFlag), to: levelLabel(next.redFlag), reason: patch.levelReason.trim() });
    } else if (patch.confirmLevel && !call.levelConfirmed) {
      next.levelConfirmed = true;
      next = withEvent(next, 'level', 'Dərəcə təsdiqləndi: {level}', { level: levelLabel(call.redFlag) });
    }
    // Ekipaj yola salınırsa, təklif olunan dərəcə dispetçer tərəfindən qəbul edilmiş sayılır.
    if (patch.status === 'on-way' && !next.levelConfirmed) {
      next.levelConfirmed = true;
      next = withEvent(next, 'level', 'Dərəcə təsdiqləndi: {level}', { level: levelLabel(next.redFlag) });
    }
    // Dispetçer hospitalizasiya icazəsi vermir: çağırış İcrada qalır, həkim yerində yardım göstərib özü bağlayır.
    if (patch.status === 'arrived' && call.status === 'hosp-request') {
      next = withEvent({ ...next, status: 'arrived' }, 'hosp-denied', 'Hospitalizasiya icazəsi verilmədi: yerində yardım');
      pushNotification(call.userId, 'sos', 'Yerə çatdı', 'Həkim yerində yardım göstərir.');
      const saved = saveCall(next);
      crewAfter(saved);
      return later(saved);
    }
    if (patch.status && patch.status !== call.status) {
      // Gözləyən çağırışda "yola sal" basılırsa, əvvəl dispetçer onu qəbul etmiş sayılır.
      if (call.status === 'pending' && patch.status !== 'closed' && me?.role === 'dispatcher') {
        next = moveTo({ ...next, dispatcherId: me.id, dispatcherName: me.name }, 'accepted', { actor: me.name });
      }
      if (!(ALLOWED[next.status] ?? []).includes(patch.status) && next.status !== patch.status) return reject('Bu addıma indi keçmək olmur.', 409);
      if (patch.status === 'on-way' && !next.ambulanceId) return reject('Əvvəl ekipaj təyin edin.', 409);
      if (patch.status === 'hosp-selected' && !patch.hospitalId) return reject('Xəstəxananı seçin.', 400);
      if (patch.status === 'closed' && patch.outcome && !OUTCOMES.includes(patch.outcome)) return reject('Nəticə yanlışdır.', 400);
      // İmtina: "Xəstə imtina etdi" ekipaj çatmamış, "Həkimə imtina" ekipaj yerində olanda. İmtina edən şəxs məcburidir.
      if (REFUSALS.includes(patch.outcome)) {
        const onScene = ['arrived', 'hosp-request', 'hosp-selected', 'transporting'].includes(next.status);
        if (patch.outcome === 'doctor-refused' && !onScene) return reject('Həkimə imtina yalnız ekipaj yerində olanda qeyd olunur.', 409);
        if (patch.outcome === 'refused' && onScene) return reject('Ekipaj yerindədir: «Həkimə imtina» seçin.', 409);
        if (!patch.refusal?.byName?.trim()) return reject('Çağırışı ləğv edən şəxsi yazın.', 400);
      }
      // Çağırışı həkim bağlayır. Dispetçer yalnız ehtiyat halında (planşet işləmir, nəticə ratsiya ilə deyilib) səbəb yazaraq bağlayır.
      const manual = patch.status === 'closed' && !REFUSALS.includes(patch.outcome) && me?.role === 'dispatcher';
      if (manual && !patch.manualReason?.trim()) return reject('Əl ilə bağlamanın səbəbini yazın.', 400);
      if (manual) next.manualClose = { reason: patch.manualReason.trim(), by: me.name, at: now() };
      if (next.status !== patch.status) next = moveTo(next, patch.status, { outcome: patch.outcome ?? 'done', hospitalId: patch.hospitalId ?? null, refusal: patch.refusal ?? null });
      if (next.manualClose && patch.status === 'closed') next = withEvent(next, 'update', 'Dispetçer əl ilə bağladı. Səbəb: {reason}', { reason: next.manualClose.reason });
      if (['on-way', 'closed'].includes(patch.status)) next.waitingCrew = null;
    }
    const saved = saveCall(next);
    if (patch.status) crewAfter(saved);
    if (patch.status === 'closed') applyPendingDesk(saved.dispatcherId);
    return later(saved);
  },

  // voice: { url, seconds } — istifadəçi ekipaja / dispetçerə səs göndərə bilər (məs. yolu izah etmək üçün).
  sendCallMessage(id, text = '', voice = null) {
    const call = findCall(id);
    if (!call) return reject('Çağırış tapılmadı.', 404);
    if (!text.trim() && !voice) return reject('Mesaj boşdur.', 400);
    const from = me?.role === 'dispatcher' ? 'dispatcher' : 'user';
    const message = { id: uid('cm'), from, text: text.trim(), voice: voice ? { url: voice.url ?? null, seconds: voice.seconds } : null, at: now() };
    const next = { ...call, messages: [...call.messages, message] };
    if (from === 'dispatcher') pushNotification(call.userId, 'message', 'Dispetçerdən mesaj', text);
    return later(saveCall(next));
  },

  // Daxili qeydlər: dispetçer və müdir arasında (vətəndaş görmür). Çağırış ötürüləndə yeni dispetçer əvvəlki qeydləri görür.
  addCallNote(id, text = '') {
    const call = findCall(id);
    if (!call) return reject('Çağırış tapılmadı.', 404);
    if (!me || !['dispatcher', 'manager'].includes(me.role)) return reject('İcazə yoxdur.', 403);
    if (!text.trim()) return reject('Qeyd boşdur.', 400);
    const note = { id: uid('nt'), by: me.name, role: me.role, text: text.trim(), at: now() };
    return later(saveCall({ ...call, notes: [...(call.notes ?? []), note] }));
  },

  replyAsFamily(id, { memberId, reply }) {
    const member = db.family.find((item) => item.id === memberId);
    const saved = member ? addFamilyReply(id, member, reply) : null;
    return saved ? later(saved) : reject('Cavab göndərilmədi.', 400);
  },

  // İstifadəçi öz çağırışını ləğv edir. Ekipaj yerə çatandan sonra ləğv etmək olmur.
  cancelCall(id) {
    const call = findCall(id);
    if (!call || call.userId !== me?.id) return reject('Çağırış tapılmadı.', 404);
    if (!['pending', 'accepted', 'on-way'].includes(call.status)) return reject('Bu mərhələdə çağırışı ləğv etmək olmur.', 409);
    const next = withEvent({ ...call, status: 'closed', cancelled: true, outcome: null, eta: null }, 'cancelled', 'İstifadəçi çağırışı ləğv etdi', null, db.profile.name);
    pushNotification(call.userId, 'sos', 'Çağırış ləğv edildi', 'Yenidən kömək lazım olsa, SOS göndərin.');
    return later(saveCall(next));
  },

  // ——— Zəng paneli (103 telefoniyası) ———
  // Dispetçer öz zənglərini, müdir komandasının bütün zənglərini görür. Yazılar (recording) backend-də saxlanılır.
  getPhoneCalls() {
    if (!me || me.role === 'user') return reject('İcazə yoxdur.', 403);
    const list = me.role === 'dispatcher' ? db.phoneCalls.filter((item) => item.dispatcherId === me.id || (item.state === 'ringing' && !item.dispatcherId)) : db.phoneCalls;
    return later(list);
  },
  answerPhone(id) {
    const item = findPhoneCall(id);
    if (!item || item.state !== 'ringing') return reject('Zəng artıq bitib.', 409);
    db.phoneCalls.filter((entry) => entry.state === 'active' && entry.dispatcherId === me?.id).forEach((entry) => savePhoneCall({ ...entry, state: 'held' }));
    if (me) updateStaffMember(me.id, { presence: 'busy' });
    return later(savePhoneCall({ ...item, state: 'active', dispatcherId: me?.id ?? null, answeredAt: now(), waitSeconds: Math.round((Date.now() - new Date(item.at).getTime()) / 1000), recording: true }));
  },
  holdPhone(id, held = true) {
    const item = findPhoneCall(id);
    if (!item || !['active', 'held'].includes(item.state)) return reject('Zəng tapılmadı.', 404);
    return later(savePhoneCall({ ...item, state: held ? 'held' : 'active' }));
  },
  endPhone(id) {
    const item = findPhoneCall(id);
    if (!item || !['active', 'held', 'dialing'].includes(item.state)) return reject('Zəng tapılmadı.', 404);
    const seconds = item.answeredAt ? Math.round((Date.now() - new Date(item.answeredAt).getTime()) / 1000) : 0;
    if (me && !db.phoneCalls.some((entry) => entry.id !== id && entry.dispatcherId === me.id && ['active', 'held'].includes(entry.state))) updateStaffMember(me.id, { presence: 'ready' });
    const ended = savePhoneCall({ ...item, state: 'ended', endedAt: now(), seconds });
    applyPendingDesk(item.dispatcherId);
    return later(ended);
  },
  // Rədd et: zəng növbədə başqa hazır zəng dispetçerinə keçir (səhv zəng olsa belə, cavab vermək məcburi deyil).
  rejectPhone(id) {
    const item = findPhoneCall(id);
    if (!item || item.state !== 'ringing') return reject('Zəng artıq bitib.', 409);
    const rejectedBy = [...(item.rejectedBy ?? []), me?.id].filter(Boolean);
    const target = nextPhoneDispatcher(rejectedBy);
    if (!target) return reject('Başqa hazır dispetçer yoxdur. Zəngə cavab verin.', 409);
    const forwarded = savePhoneCall({ ...item, dispatcherId: target.id, rejectedBy });
    // Demo: digər dispetçer bir neçə saniyəyə cavab verir.
    setTimeout(() => {
      const current = findPhoneCall(id);
      if (current?.state === 'ringing') savePhoneCall({ ...current, state: 'ended', answeredAt: now(), endedAt: now(), seconds: 48, waitSeconds: 9, outcome: 'info', recording: true });
    }, 3000);
    return later({ phoneCall: forwarded, forwardedTo: target.name });
  },
  // Çağırış yaranmayan zəngin nəticəsi. repeat → açıq çağırışa bağlanır (eyni protokol).
  setPhoneOutcome(id, { outcome, callId = null }) {
    const item = findPhoneCall(id);
    if (!item) return reject('Zəng tapılmadı.', 404);
    if (!PHONE_OUTCOMES[outcome]) return reject('Nəticə yanlışdır.', 400);
    const call = callId ? findCall(callId) : null;
    if (outcome === 'repeat') {
      if (!call) return reject('Təkrar zəng üçün çağırışı seçin.', 400);
      saveCall(withEvent(call, 'update', 'Təkrar zəng: {number}', { number: item.number }));
    }
    return later(savePhoneCall({ ...item, outcome, callId: outcome === 'repeat' ? call.id : null }));
  },
  // Geri zəng (məs. tətbiqdən SOS göndərən şəxsə). Demo: 2 saniyəyə cavab verilir.
  dialPhone({ number, callId = null }) {
    if (!me || me.role !== 'dispatcher') return reject('İcazə yoxdur.', 403);
    if (!digits(number) || digits(number).length < 7) return reject('Nömrəni düzgün yazın.', 400);
    // Geri zəng: çağırışın içindən edilirsə ona, klaviaturadan edilirsə həmin nömrənin açıq çağırışına bağlanır (yeni protokol yaranmır).
    const linked = callId ?? openCallFor(number)?.id ?? null;
    const item = savePhoneCall({ id: uid('pc'), number, direction: 'out', state: 'dialing', dispatcherId: me.id, at: now(), answeredAt: null, endedAt: null, seconds: 0, waitSeconds: 0, callId: linked, outcome: null, recording: true, registered: null, repeat: null });
    setTimeout(() => {
      const current = findPhoneCall(item.id);
      if (current?.state === 'dialing') savePhoneCall({ ...current, state: 'active', answeredAt: now() });
    }, 2000);
    return later(item);
  },

  // ——— Komanda və iş vəziyyəti ———
  setPresence(presence) {
    if (!me || !findStaff(me.id)) return reject('Sessiya tapılmadı.', 401);
    updateStaffMember(me.id, { presence });
    me = { ...me, presence };
    return later({ presence });
  },
  // Müdir: komandasındakı dispetçerin masasını (zəng / tətbiq) dəyişir. Dispetçerin əlində açıq çağırış və ya aktiv zəng varsa,
  // keçid onlar bitəndən sonra olur (pendingDesk). Dispetçerin ekranı "staff" kanalı ilə dərhal yenilənir.
  setMemberDesk(id, desk) {
    const denied = requireManager();
    if (denied) return denied;
    const member = findStaff(id);
    if (!member || member.role !== 'dispatcher' || member.managerId !== me.id) return reject('Bu dispetçer sizin komandanızda deyil.', 403);
    if (!DESKS[desk]) return reject('Masa yanlışdır.', 400);
    if (desk === member.desk && !member.pendingDesk) return later(publicStaff(member));
    const work = openWork(member);
    const patch = desk === member.desk ? { pendingDesk: null } : work ? { pendingDesk: desk } : { desk, pendingDesk: null };
    const updated = updateStaffMember(id, patch);
    logAudit(work && desk !== member.desk ? 'Masa dəyişikliyi gözləyir' : 'Masa dəyişdirildi', `${member.name}: ${DESKS[desk].tab}`);
    emit('staff', { type: 'staff.updated', member: publicStaff(updated) });
    return later({ ...publicStaff(updated), stats: memberStats(updated) });
  },

  // Ünvan axtarışı (xəritə proqramlarındakı kimi): küçə, ev nömrəsi, metro, meydan, rayon.
  searchAddress(query = '') {
    return later(searchPlaces(query));
  },

  // Müdir: öz komandası (adminin bağladığı dispetçerlər) və hər birinin bugünkü göstəriciləri.
  getTeam() {
    const denied = requireManager();
    if (denied) return denied;
    const team = db.staff.filter((item) => item.role === 'dispatcher' && item.managerId === me.id && item.status !== 'pending');
    return later(team.map((member) => ({ ...publicStaff(member), stats: memberStats(member) })));
  },

  // ——— Dərmanlar ———
  getMedications: () => later(db.medications),
  // { name, dose, times: ['08:00', '20:00'], meal, days, start, end }
  addMedication(data) {
    const medication = { id: uid('med'), meal: 'any', start: dateKey(), end: null, ...data, times: [...new Set(data.times ?? [data.time])].sort() };
    db.medications = [...db.medications, medication];
    return later(medication);
  },
  // Müddəti uzatmaq / yenidən başlatmaq: { end?, start? } (başqa sahələr də dəyişə bilər).
  updateMedication(id, patch) {
    const current = db.medications.find((item) => item.id === id);
    if (!current) return reject('Dərman tapılmadı.', 404);
    const medication = { ...current, ...patch, id };
    db.medications = db.medications.map((item) => (item.id === id ? medication : item));
    return later(medication);
  },
  removeMedication(id) {
    db.medications = db.medications.filter((item) => item.id !== id);
    db.intakes = db.intakes.filter((item) => item.medId !== id);
    return later({ ok: true });
  },
  getIntakes: () => later(db.intakes),
  // Hər doza ayrıca: { medId, date, time, status }.
  logIntake({ medId, date, time, status }) {
    const entry = { id: uid('in'), medId, date, time, status };
    db.intakes = [...db.intakes.filter((item) => !(item.medId === medId && item.date === date && item.time === time)), entry];
    return later(entry);
  },

  // ——— Bildirişlər ———
  getNotifications: () => later(db.notifications.filter((item) => item.userId === me?.id)),
  markNotificationsRead() {
    db.notifications = db.notifications.map((item) => (item.userId === me?.id ? { ...item, read: true } : item));
    return later({ ok: true });
  },

  // ——— Real-time ———
  subscribe(channel, handler) {
    channels[channel].add(handler);
    // Demo axınlar: tətbiq dispetçeri (və müdir) üçün yeni SOS-lar, zəng dispetçeri üçün gələn zənglər.
    if (channel === 'calls' && (me?.desk === 'app' || me?.role === 'manager')) startSimulator();
    if (channel === 'phone' && me?.desk === 'phone') startPhoneSimulator();
    return () => {
      channels[channel].delete(handler);
      if (channel === 'calls' && channels.calls.size === 0) stopSimulator();
      if (channel === 'phone' && channels.phone.size === 0) stopPhoneSimulator();
    };
  },
};

// Test köməkçisi: config.mockFail siyahısındakı metodlar server xətası qaytarır (xəta ekranlarını yoxlamaq üçün).
export const mockApi = new Proxy(rawApi, {
  get(target, method) {
    const failing = getConfig().mockFail ?? [];
    if (typeof target[method] === 'function' && failing.includes(method)) {
      return () => reject('Server cavab vermədi. Bir az sonra yenidən cəhd edin.', 503);
    }
    return target[method];
  },
});
