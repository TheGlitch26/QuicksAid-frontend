import { t } from '../i18n';

// Çağırışın VAHİD status sistemi. Dispetçer paneli, vətəndaş tətbiqi və ailə üzvü eyni adları və rəngləri görür.
// call.status — iş axınının addımı; bağlanmış çağırışda nəticə call.outcome-dadır (done | hospitalized | refused),
// istifadəçi ləğv edibsə call.cancelled = true.
// tone → CSS: .pill-st-red, .st-dot.st-red (rənglər: core/theme/tokens.js → stRed, stYellow...).
export const CALL_STATES = {
  pending: { label: 'Gözləmədə', tone: 'st-red', icon: 'clock' },
  accepted: { label: 'Qəbul edildi', tone: 'st-yellow', icon: 'check' },
  'on-way': { label: 'Yoldadır', tone: 'st-yellow', icon: 'route' },
  arrived: { label: 'Yerə çatdı', tone: 'st-yellow', icon: 'location' },
  'hosp-request': { label: 'Hospitalizasiya icazəsi istənib', tone: 'st-orange', icon: 'cross' },
  'hosp-selected': { label: 'Xəstəxana seçildi', tone: 'st-teal', icon: 'cross' },
  transporting: { label: 'Xəstəxanaya aparılır', tone: 'st-blue', icon: 'ambulance' },
  done: { label: 'Tamamlandı', tone: 'st-green', icon: 'check' },
  hospitalized: { label: 'Xəstəxanaya təhvil verildi', tone: 'st-blue', icon: 'check' },
  // İmtina: "Xəstə imtina etdi" — ekipaj çatmamış (telefonla); "Həkimə imtina" — ekipaj yerində, xəstə həkimin yanında imtina edir.
  refused: { label: 'Xəstə imtina etdi', tone: 'st-black', icon: 'x' },
  'doctor-refused': { label: 'Həkimə imtina', tone: 'st-black', icon: 'x' },
  cancelled: { label: 'Ləğv edilib', tone: 'st-gray', icon: 'x' },
};

export const OPEN_STATUSES = ['pending', 'accepted', 'on-way', 'arrived', 'hosp-request', 'hosp-selected', 'transporting'];
export const HOSPITAL_PHASE = ['hosp-request', 'hosp-selected', 'transporting'];
// Ekipaj bu statuslarda çağırışla məşğuldur (yeni çağırışa təyin edilə bilməz).
export const CREW_BUSY = ['on-way', 'arrived', 'hosp-request', 'hosp-selected', 'transporting'];
export const OUTCOMES = ['done', 'hospitalized', 'refused', 'doctor-refused'];
export const REFUSALS = ['refused', 'doctor-refused'];

export const stateOf = (call) => (call.status === 'closed' ? (call.cancelled ? 'cancelled' : call.outcome ?? 'done') : call.status);
export const stateInfo = (call) => CALL_STATES[stateOf(call)] ?? CALL_STATES.pending;
export const callStatusLabel = (call) => t(stateInfo(call).label);
export const isOpenCall = (call) => call.status !== 'closed';
export const STATE_LABEL = (key) => t(CALL_STATES[key]?.label ?? key);

// Ümumi ekranın filtr çipləri (sıra və rəng statuslarla eynidir). "İcrada" — qəbul edilib, yolda və ya yerində.
export const STATE_GROUPS = [
  { key: 'pending', label: 'Gözləmədə', tone: 'st-red', test: (call) => call.status === 'pending' },
  { key: 'active', label: 'İcrada', tone: 'st-yellow', test: (call) => ['accepted', 'on-way', 'arrived'].includes(call.status) },
  { key: 'hosp-request', label: CALL_STATES['hosp-request'].label, tone: 'st-orange', test: (call) => call.status === 'hosp-request' },
  { key: 'hosp-selected', label: CALL_STATES['hosp-selected'].label, tone: 'st-teal', test: (call) => call.status === 'hosp-selected' },
  { key: 'transporting', label: CALL_STATES.transporting.label, tone: 'st-blue', test: (call) => call.status === 'transporting' },
  { key: 'done', label: 'Tamamlandı', tone: 'st-green', test: (call) => stateOf(call) === 'done' || stateOf(call) === 'hospitalized' },
  { key: 'refused', label: 'İmtina', tone: 'st-black', test: (call) => REFUSALS.includes(stateOf(call)) },
  { key: 'cancelled', label: 'Ləğv edilib', tone: 'st-gray', test: (call) => stateOf(call) === 'cancelled' },
];

// ——— Dispetçer görünüşü (zəng və tətbiq masası) ———
// Dispetçer üçün "yolda / yerə çatdı / xəstəxanaya aparılır" fərqi yoxdur: ekipaj göndərilən andan çağırış "İcrada"dır,
// həkim işi bitirib bağlayana qədər. Yalnız həkimin hospitalizasiya icazəsi ayrıca görünür, çünki dispetçerin təsdiqini gözləyir.
// Müdir paneli, vətəndaş və ailə ekranı ətraflı statusları göstərməyə davam edir.
export const DESK_ACTIVE = ['on-way', 'arrived', 'hosp-selected', 'transporting'];
const DESK_ACTIVE_STATE = { label: 'İcrada', tone: 'st-yellow', icon: 'pulse' };
const DESK_PERMIT_STATE = { label: 'İcazə gözləyir', tone: 'st-orange', icon: 'cross' };
export const deskStateInfo = (call) => (DESK_ACTIVE.includes(call.status) ? DESK_ACTIVE_STATE : call.status === 'hosp-request' ? DESK_PERMIT_STATE : stateInfo(call));

// Dispetçerin sol panelindəki tablar (hər iki masada eyni).
export const DESK_FILTERS = [
  { key: 'open', label: 'Aktiv', test: (call) => call.status !== 'closed' },
  { key: 'waiting', label: 'Gözləmədə', test: (call) => call.status === 'pending' || call.status === 'accepted' },
  { key: 'active', label: 'İcrada', test: (call) => DESK_ACTIVE.includes(call.status) },
  { key: 'permit', label: 'İcazə', test: (call) => call.status === 'hosp-request', alert: true },
  { key: 'closed', label: 'Bağlanıb', test: (call) => call.status === 'closed' },
];

const reached = (call, type) => call.events?.some((item) => item.type === type);

// Vətəndaş və ailə üçün addımlar. Hospitalizasiya mərhələsi yalnız lazım olanda görünür.
export function citizenSteps(call) {
  const state = stateOf(call);
  const hospital = HOSPITAL_PHASE.includes(call.status) || state === 'hospitalized' || reached(call, 'hosp-request');
  const keys = ['pending', 'accepted', 'on-way', 'arrived', ...(hospital && !REFUSALS.includes(state) ? ['hosp-request', 'hosp-selected', 'transporting', 'hospitalized'] : [REFUSALS.includes(state) ? state : 'done'])];
  const order = { ...Object.fromEntries(OPEN_STATUSES.map((key, index) => [key, index])), done: 99, hospitalized: 99, refused: 99, 'doctor-refused': 99, cancelled: -1 };
  const current = order[state] ?? 0;
  return keys.map((key) => ({
    key,
    ...CALL_STATES[key],
    done: (order[key] ?? 99) < current || (state === key && call.status === 'closed'),
    current: key === state && call.status !== 'closed',
  }));
}

// İşçi paneli: kim hansı çağırışı görür. Müdir — hamısını; dispetçer — özünə aid olanları və öz masasının (zəng / tətbiq)
// hələ heç kimin qəbul etmədiyi çağırışlarını. Real backend də siyahını bu qaydaya görə süzməlidir.
// Ekipaj (həkim) planşetinin addımları: hansı statusdan hansına keçə bilər. Qalanını dispetçer edir
// (xəstəxana icazəsi — hosp-selected, imtina vərəqəsi, ehtiyat halında əl ilə bağlama).
export const CREW_STEPS = {
  'on-way': [{ status: 'arrived', label: 'Çatdıq', icon: 'location', tone: 'primary' }],
  arrived: [
    { status: 'closed', outcome: 'done', label: 'Yerində yardım göstərildi — bağla', icon: 'check', tone: 'success', confirm: true },
    { status: 'hosp-request', label: 'Xəstəxanaya aparmaq lazımdır — icazə istə', icon: 'cross', tone: 'warning' },
  ],
  'hosp-selected': [{ status: 'transporting', label: 'Xəstəxanaya aparırıq', icon: 'ambulance', tone: 'primary' }],
  transporting: [{ status: 'closed', outcome: 'hospitalized', label: 'Xəstəxanaya təhvil verdim — bağla', icon: 'check', tone: 'success', confirm: true }],
};
export const crewStepAllowed = (call, patch) =>
  (CREW_STEPS[call.status] ?? []).some((step) => step.status === patch.status && (step.outcome ?? null) === (patch.status === 'closed' ? patch.outcome ?? null : null));

// Ekipaj planşeti: yalnız öz ekipajına göndərilmiş (yola salınmış) çağırışlar.
export const CREW_VISIBLE = ['on-way', 'arrived', 'hosp-request', 'hosp-selected', 'transporting', 'closed'];
export const canSee = (user, call) => {
  if (user?.role === 'crew') return call.ambulanceId === user.unitId && CREW_VISIBLE.includes(call.status) && (call.status !== 'closed' || call.events?.some((item) => item.type === 'on-way'));
  if (!user || user.role !== 'dispatcher') return true;
  return call.dispatcherId === user.id || (call.status === 'pending' && call.source === user.desk);
};
