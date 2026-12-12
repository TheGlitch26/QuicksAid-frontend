import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { DEMO_LOCATION, getCurrentLocation } from '../services/location';
import { USER_POSITION, defaultSpecialty } from '../data/reference';
import { canSee } from '../data/callStatus';
import { addressLabel } from '../data/places';
import { useApiAction } from '../hooks/useApiAction';
import { useAuth } from './AuthContext';
import { useProfile } from './ProfileContext';

// Çağırışlar: istifadəçi öz çağırışlarını, dispetçer hamısını görür.
// Hər iki tərəf eyni "calls" real-time kanalına qulaq asır, ona görə status dəyişən kimi qarşı tərəfdə görünür.
// "ambulances" siyahısı bütün ekipajları saxlayır (ambulans, moto, helikopter, səyyar həkim və s.).
// Ekipajın hazırkı çağırışı (xəritədə "boş / dolu" nişanı üçün).
const UNIT_BUSY = ['on-way', 'arrived', 'hosp-request', 'hosp-selected', 'transporting'];
function applyUnitCall(unit, call) {
  if (unit.id === call.ambulanceId && UNIT_BUSY.includes(call.status)) return { ...unit, activeCall: { id: call.id, protocol: call.protocol, status: call.status } };
  if (unit.activeCall?.id === call.id) return { ...unit, activeCall: null };
  return unit;
}

export const SosContext = createContext(null);

const DEFAULT_PROVIDER = 'government';
const DEFAULT_SERVICE = 'ambulance';
const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export function SosProvider({ children }) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const run = useApiAction();
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [calls, setCalls] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);
  const [draft, setDraft] = useState(null);
  const [location, setLocation] = useState(DEMO_LOCATION);
  const [sending, setSending] = useState(false);

  const mergeCall = useCallback((call) => {
    setCalls((list) => (list.some((item) => item.id === call.id) ? list.map((item) => (item.id === call.id ? call : item)) : [call, ...list]));
  }, []);

  useEffect(() => {
    if (!user) {
      setCalls([]);
      setDraft(null);
      setLoadedFor(null);
      return undefined;
    }
    let active = true;
    setLoadError(null);
    setLoadedFor(null);
    // Ekipaj planşeti də işçi kimi yükləyir: server yalnız öz ekipajının çağırışlarını qaytarır (canSee).
    const isStaff = ['dispatcher', 'manager', 'crew'].includes(user.role);
    Promise.all([isStaff ? api.getCalls() : api.getMyCalls(), api.getHospitals(), api.getAmbulances()])
      .then(([callList, hospitalList, ambulanceList]) => {
        if (!active) return;
        setCalls(callList);
        setHospitals(hospitalList);
        setAmbulances(ambulanceList);
      })
      .catch((error) => active && setLoadError(error?.message || 'Məlumat yüklənmədi.'))
      .finally(() => active && setLoadedFor(user.id));

    const unsubscribe = api.subscribe('calls', ({ call }) => {
      if (!isStaff && call.userId !== user.id) return;
      // Ekipajın məşğulluğu bütün çağırışlara görə yenilənir (başqa dispetçerinki də).
      if (isStaff) setAmbulances((list) => list.map((unit) => applyUnitCall(unit, call)));
      // Başqa dispetçer qəbul edən gözləyən çağırış bu dispetçerin siyahısından çıxır.
      if (isStaff && !canSee(user, call)) {
        setCalls((list) => list.filter((item) => item.id !== call.id));
        return;
      }
      mergeCall(call);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, mergeCall, reloadKey]);

  const hospitalById = useCallback((id) => hospitals.find((item) => item.id === id) ?? null, [hospitals]);
  const ambulanceById = useCallback((id) => ambulances.find((item) => item.id === id) ?? null, [ambulances]);
  const nearestHospital = useCallback((provider) => hospitals.find((item) => item.type === provider) ?? null, [hospitals]);

  // ——— İstifadəçi tərəfi ———
  // Ana səhifədə seçilən şikayət, qeyd və səs qeydi ilə çağırış pəncərəsini açır.
  // symptom — seçilmiş növün göstərmə məlumatı ({ id, label, icon, redFlag }); müdirin əlavə etdiyi növ sabit siyahıda yoxdur.
  const openSos = useCallback(
    ({ symptomId, symptom = null, note = '', voice = null }) => {
      setDraft({
        symptomId,
        symptom,
        note,
        voice,
        provider: DEFAULT_PROVIDER,
        service: DEFAULT_SERVICE,
        hospitalId: nearestHospital(DEFAULT_PROVIDER)?.id ?? null,
        doctor: null, // yalnız "Evə həkim çağırışı" üçün: { patientType, specialty }
        forOther: null, // başqası üçün: { name, age, gender, relation, placeMode: 'mine' | 'other', place }
      });
      setLocation(DEMO_LOCATION);
      getCurrentLocation().then(setLocation);
    },
    [nearestHospital],
  );

  const closeSos = useCallback(() => setDraft(null), []);
  const updateDraft = useCallback((patch) => setDraft((current) => (current ? { ...current, ...patch } : current)), []);

  const chooseProvider = useCallback(
    (provider) => updateDraft({ provider, service: DEFAULT_SERVICE, hospitalId: nearestHospital(provider)?.id ?? null, doctor: null }),
    [updateDraft, nearestHospital],
  );

  const chooseService = useCallback(
    (service) => updateDraft({ service, doctor: service === 'doctor' ? { patientType: 'adult', specialty: defaultSpecialty('adult') } : null }),
    [updateDraft],
  );

  // extra: göndərmə anında son dəyişiklik (məsələn, dayandırılan səs yazısı) — draft state hələ yenilənməmiş ola bilər.
  const confirmSos = useCallback(async (extra) => {
    if (!draft || sending) return null;
    const data = { ...draft, ...(extra && typeof extra === 'object' && !extra.nativeEvent ? extra : {}) };
    setSending(true);
    const shareLocation = profile?.shareLocation ?? true;
    const other = data.forOther;
    // Başqa ünvan seçilibsə, ekipaj ora gedir; seçilməyibsə, vətəndaşın öz yeri göndərilir (dispetçer dəqiqləşdirir).
    const place = other?.placeMode === 'other' ? other.place : null;
    const placeAddress = place ? { districtId: place.districtId, street: place.street, building: place.building, block: '', floor: '', apt: '', landmark: '' } : null;
    const callLocation = place
      ? { label: addressLabel(placeAddress), lat: place.lat, lng: place.lng, x: place.x, y: place.y, address: placeAddress }
      : shareLocation
        ? { label: location.label, ...USER_POSITION }
        : null;
    const call = await run(
      () =>
        api.createCall({
          symptomId: data.symptomId,
          provider: data.provider,
          service: data.service,
          hospitalId: data.hospitalId,
          doctor: data.doctor,
          note: data.note.trim(),
          voice: data.voice,
          shareMedical: other ? false : profile?.shareMedical ?? true,
          location: callLocation,
          forOther: other ? { name: other.name, age: other.age, gender: other.gender, relation: other.relation, addressNote: other.placeMode === 'other' ? (other.addressNote ?? '').trim() : '' } : null,
        }),
      other ? 'Çağırış göndərildi. Ailənizə bildiriş getmədi.' : 'Çağırış göndərildi. Dispetçer onu gördü.',
    );
    setSending(false);
    if (!call) return null;
    mergeCall(call);
    setDraft(null);
    return call;
  }, [draft, sending, profile, location, run, mergeCall]);

  // Göndərilmiş çağırışı istifadəçi ləğv edir (ekipaj yerə çatana qədər mümkündür).
  const cancelCall = useCallback(
    async (callId) => {
      const call = await run(() => api.cancelCall(callId), 'Çağırış ləğv edildi.');
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  const sendCallMessage = useCallback(
    async (callId, text, voice = null) => {
      const call = await run(() => api.sendCallMessage(callId, text, voice));
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  // Daxili qeyd (dispetçer ↔ müdir; vətəndaş görmür).
  const addCallNote = useCallback(
    async (callId, text) => {
      const call = await run(() => api.addCallNote(callId, text));
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  const replyAsFamily = useCallback(
    async (callId, memberId, reply) => {
      const call = await run(() => api.replyAsFamily(callId, { memberId, reply }));
      if (call) mergeCall(call);
    },
    [run, mergeCall],
  );

  // ——— Dispetçer tərəfi ———
  const updateCall = useCallback(
    async (id, patch, okMessage) => {
      const call = await run(() => api.updateCall(id, patch), okMessage);
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  // Tətbiq dispetçeri gözləyən SOS-u özünə götürür.
  const acceptCall = useCallback(
    async (id) => {
      const call = await run(() => api.acceptCall(id), 'Çağırış qəbul edildi. Vətəndaşa bildiriş getdi.');
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  // Zəng dispetçeri vərəqədən çağırış yaradır.
  const createPhoneCall = useCallback(
    async (data) => {
      const call = await run(() => api.createPhoneCall(data), 'Çağırış yaradıldı.');
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  // Müdir: açıq çağırışı başqa dispetçerə ötürür.
  const transferCall = useCallback(
    async (id, toId) => {
      const call = await run(() => api.transferCall(id, toId), 'Çağırış ötürüldü.');
      if (call) mergeCall(call);
      return call;
    },
    [run, mergeCall],
  );

  // İlk render-dən "yüklənir" sayılır ki, boş ekran bir anlıq görünüb itməsin.
  const loading = Boolean(user) && loadedFor !== user.id;

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const base = useMemo(() => {
    const mine = user?.role === 'user' ? [...calls].sort(byNewest) : [];
    const closed = mine.filter((call) => call.status === 'closed');
    return {
      calls,
      hospitals,
      ambulances,
      loading,
      hospitalById,
      ambulanceById,
      // istifadəçi
      activeSos: mine.find((call) => call.status !== 'closed') ?? null,
      history: closed,
      // Ləğv edilmiş çağırış üçün qiymətləndirmə istənmir.
      draft,
      location,
      sending,
      openSos,
      closeSos,
      updateDraft,
      chooseProvider,
      chooseService,
      confirmSos,
      cancelCall,
      sendCallMessage,
      replyAsFamily,
      // dispetçer və müdir
      updateCall,
      acceptCall,
      addCallNote,
      createPhoneCall,
      transferCall,
    };
  }, [acceptCall, addCallNote, createPhoneCall, transferCall, calls, hospitals, ambulances, loading, hospitalById, ambulanceById, user, draft, location, sending, openSos, closeSos, updateDraft, chooseProvider, chooseService, confirmSos, cancelCall, sendCallMessage, replyAsFamily, updateCall]);

  const value = useMemo(() => ({ ...base, loadError, reload }), [base, loadError, reload]);
  return <SosContext.Provider value={value}>{children}</SosContext.Provider>;
}

export const useSos = () => useContext(SosContext);
