import { CREW_BUSY } from '../data/callStatus';

// Dispetçer statistikası. Hazırda çağırış siyahısından brauzerdə hesablanır;
// backend istəsə eyni formanı GET /stats ilə qaytara bilər (bax: docs/API.md).
const DAY_MS = 24 * 60 * 60 * 1000;
const average = (list) => (list.length ? Math.round(list.reduce((sum, value) => sum + value, 0) / list.length) : 0);

export function eventTime(call, type) {
  const found = call.events?.find((item) => item.type === type);
  return found ? new Date(found.at).getTime() : null;
}

// Mərhələlər arasındakı müddət (dəqiqə). Mərhələ hələ baş verməyibsə null.
export function stageMinutes(call, from, to) {
  const start = eventTime(call, from);
  const end = eventTime(call, to);
  return start && end ? Math.max(0, Math.round((end - start) / 60000)) : null;
}

// Çağırışda olan ekipajlar. ambulances[].activeCall — server başqa dispetçerlərin çağırışlarını da nəzərə alır
// (dispetçer yalnız öz çağırışlarını görür, amma ekipajın məşğul olduğunu bilməlidir).
export const busyAmbulanceIds = (calls, ambulances = []) =>
  new Set([
    ...calls.filter((call) => CREW_BUSY.includes(call.status)).map((call) => call.ambulanceId).filter(Boolean),
    ...ambulances.filter((item) => item.activeCall && CREW_BUSY.includes(item.activeCall.status)).map((item) => item.id),
  ]);

export function buildDispatchStats(calls, ambulances, now = Date.now()) {
  const recent = calls.filter((call) => now - new Date(call.createdAt).getTime() < DAY_MS);
  const open = calls.filter((call) => call.status !== 'closed');
  const busy = busyAmbulanceIds(calls, ambulances);
  const inService = ambulances.filter((item) => item.status === 'available');

  const hourly = Array.from({ length: 12 }, (_, index) => {
    const slotEnd = now - (11 - index) * 60 * 60 * 1000;
    const slotStart = slotEnd - 60 * 60 * 1000;
    return {
      label: `${String(new Date(slotEnd).getHours()).padStart(2, '0')}:00`,
      count: recent.filter((call) => {
        const time = new Date(call.createdAt).getTime();
        return time > slotStart && time <= slotEnd;
      }).length,
    };
  });

  return {
    total: recent.length,
    active: open.length,
    closed: recent.filter((call) => call.status === 'closed').length,
    critical: open.filter((call) => call.redFlag).length,
    avgResponse: average(recent.map((call) => stageMinutes(call, 'created', 'on-way')).filter((value) => value != null)),
    avgArrival: average(recent.map((call) => stageMinutes(call, 'on-way', 'arrived')).filter((value) => value != null)),
    byLevel: [
      { level: 'red', label: 'Qırmızı', count: recent.filter((call) => call.redFlag).length },
      { level: 'simple', label: 'Sadə', count: recent.filter((call) => !call.redFlag).length },
    ],
    byProvider: {
      government: recent.filter((call) => call.provider === 'government').length,
      private: recent.filter((call) => call.provider === 'private').length,
    },
    utilization: {
      busy: busy.size,
      total: inService.length,
      percent: inService.length ? Math.round((busy.size / inService.length) * 100) : 0,
    },
    hourly,
  };
}
