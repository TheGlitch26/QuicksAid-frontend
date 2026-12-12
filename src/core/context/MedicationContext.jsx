import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useApiAction } from '../hooks/useApiAction';
import { dateKey } from '../utils/format';
import { useAuth } from './AuthContext';
import { t } from '../i18n';
import { addDays, amountOf, courseProgress, daysBetween, dayCell, endsTomorrow, isFinished, isScheduledOn, timesOf } from '../utils/medSchedule';

// Dərman cədvəli. Bir dərmanın gündə bir neçə qəbulu (times) ola bilər; hər doza ayrıca qeyd olunur (medId + date + time).
// Həftəlik xana: taken | partial (bəzi dozalar) | skipped | missed (qeyd olunmayıb) | pending (bu gün) | off (həmin gün yoxdur)
export const MedicationContext = createContext(null);

const lastSevenDays = () =>
  Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return { key: dateKey(date), weekday: date.getDay(), day: date.getDate() };
  });

export function MedicationProvider({ children }) {
  const { user } = useAuth();
  const run = useApiAction();
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [medications, setMedications] = useState([]);
  const [intakes, setIntakes] = useState([]);

  useEffect(() => {
    if (user?.role !== 'user') {
      setMedications([]);
      setIntakes([]);
      return undefined;
    }
    let active = true;
    setLoadError(null);
    Promise.all([api.getMedications(), api.getIntakes()])
      .then(([meds, logs]) => {
        if (!active) return;
        setMedications(meds);
        setIntakes(logs);
      })
      .catch((error) => active && setLoadError(error?.message || 'Məlumat yüklənmədi.'));
    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  // time: hansı qəbul (məs. "14:00"). Eyni günün başqa dozalarına toxunmur.
  const logIntake = useCallback(
    (medId, time, status) =>
      run(async () => {
        const entry = await api.logIntake({ medId, date: dateKey(), time, status });
        setIntakes((list) => [...list.filter((item) => !(item.medId === medId && item.date === entry.date && item.time === entry.time)), entry]);
      }, status === 'taken' ? 'Qəbul edildi kimi qeyd olundu.' : 'Ötürüldü kimi qeyd olundu.'),
    [run],
  );

  const updateMedication = useCallback(
    (id, patch, message) =>
      run(async () => {
        const medication = await api.updateMedication(id, patch);
        setMedications((list) => list.map((item) => (item.id === id ? medication : item)));
        return medication;
      }, message),
    [run],
  );

  // Həkim müddəti uzadıbsa: bitmə tarixi n gün irəli çəkilir.
  const extendMedication = useCallback(
    (med, n) => updateMedication(med.id, { end: addDays(med.end ?? dateKey(), n) }, t('{name}: müalicə {n} gün uzadıldı.', { name: med.name, n })),
    [updateMedication],
  );

  // Bitmiş dərmanı yenidən başlatmaq: eyni saat və doza, eyni uzunluqda yeni müddət bu gündən.
  const restartMedication = useCallback(
    (med) => {
      const today = dateKey();
      const length = med.start && med.end ? daysBetween(med.start, med.end) : null;
      return updateMedication(med.id, { start: today, end: length == null ? null : addDays(today, length) }, t('{name} yenidən başladıldı.', { name: med.name }));
    },
    [updateMedication],
  );

  const addMedication = useCallback(
    (data) =>
      run(async () => {
        const medication = await api.addMedication(data);
        setMedications((list) => [...list, medication]);
        return medication;
      }, t('{name} əlavə edildi.', { name: data.name })),
    [run],
  );

  const removeMedication = useCallback(
    (id) =>
      run(async () => {
        await api.removeMedication(id);
        setMedications((list) => list.filter((item) => item.id !== id));
        setIntakes((list) => list.filter((item) => item.medId !== id));
      }, 'Dərman silindi.'),
    [run],
  );

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const base = useMemo(() => {
    const days = lastSevenDays();
    const todayKey = days[6].key;
    // Köhnə qeydlərdə time olmaya bilər — onda dərmanın ilk saatına aid sayılır.
    const statusOf = (med, key, time) => intakes.find((item) => item.medId === med.id && item.date === key && (item.time ?? timesOf(med)[0]) === time)?.status ?? null;

    const active = medications.filter((med) => !isFinished(med, todayKey));
    const finished = medications.filter((med) => isFinished(med, todayKey));

    const week = active.map((med) => ({
      med,
      cells: days.map((day) => {
        if (!isScheduledOn(med, day.key)) return { status: 'off', taken: 0, total: 0 };
        const statuses = timesOf(med).map((time) => statusOf(med, day.key, time));
        return { status: dayCell(statuses, day.key === todayKey), taken: statuses.filter((item) => item === 'taken').length, total: statuses.length };
      }),
    }));

    // Bu günün hər dozası ayrıca sətir: "Parasetamol 08:00", "Parasetamol 14:00".
    const today = active
      .filter((med) => isScheduledOn(med, todayKey))
      .flatMap((med) =>
        timesOf(med).map((time) => ({ key: `${med.id}-${time}`, medId: med.id, name: med.name, dose: med.dose, amount: amountOf(med, time), meal: med.meal, time, progress: courseProgress(med, todayKey), status: statusOf(med, todayKey, time) ?? 'pending' })),
      )
      .sort((a, b) => a.time.localeCompare(b.time));

    // Uyğunluq faizi dozalara görə hesablanır (bu günün gözləyən dozaları sayılmır).
    let doses = 0;
    let taken = 0;
    days.forEach((day) =>
      active.forEach((med) => {
        if (!isScheduledOn(med, day.key)) return;
        timesOf(med).forEach((time) => {
          const status = statusOf(med, day.key, time);
          if (day.key === todayKey && status == null) return;
          doses += 1;
          if (status === 'taken') taken += 1;
        });
      }),
    );

    return {
      medications,
      active,
      finished,
      endingTomorrow: active.filter((med) => endsTomorrow(med, todayKey)),
      days,
      week,
      today,
      adherence: doses ? Math.round((taken / doses) * 100) : 0,
      takenCount: taken,
      missedCount: doses - taken,
      nextDose: today.find((dose) => dose.status === 'pending') ?? null,
      logIntake,
      addMedication,
      removeMedication,
      extendMedication,
      restartMedication,
    };
  }, [medications, intakes, logIntake, addMedication, removeMedication, extendMedication, restartMedication]);

  const value = useMemo(() => ({ ...base, loadError, reload }), [base, loadError, reload]);
  return <MedicationContext.Provider value={value}>{children}</MedicationContext.Provider>;
}

export const useMedications = () => useContext(MedicationContext);
