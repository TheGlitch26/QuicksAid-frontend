import { distanceKm } from '../../../core/utils/geo';
import { PROVIDER_LABELS, serviceOf, vehicleColor } from '../../../core/data/reference';
import { DESK_FILTERS, stateInfo } from '../../../core/data/callStatus';
import { needsRedFlagReview } from '../../../core/data/triage';
import { t } from '../../../core/i18n';


// Seçilmiş briqada tipi və xidmət növünün ekipajları: əvvəl boş olanlar, sonra məsafəyə görə.
export function rankAmbulances(ambulances, call, busy, provider = call.provider, service = call.service) {
  return ambulances
    .filter((item) => item.provider === provider && item.service === service && item.status === 'available')
    .map((item) => ({ ...item, km: distanceKm(item, call), isBusy: busy.has(item.id) && item.id !== call.ambulanceId }))
    .sort((a, b) => Number(a.isBusy) - Number(b.isBusy) || (a.km ?? 999) - (b.km ?? 999));
}

// Statusa görə növbəti sadə addım (N qısayolu və əsas düymə). Dispetçerin son addımı ekipajı yola salmaqdır:
// bundan sonra çağırış İcradadır, "yerə çatdı" və bağlanmanı həkim qeyd edir (hospitalizasiya icazəsi isə dispetçerdədir).
export const NEXT_STEP = {
  pending: { status: 'on-way', label: 'Qəbul et və yola sal', icon: 'route' },
  accepted: { status: 'on-way', label: 'Təsdiqlə və yola sal', icon: 'route' },
};

// Xəritədə ekipaj nişanı: rəng — nəqliyyat növü, forma — dövlət (dördbucaq) / özəl (dairə).
// Boş ekipaj parlaq + yaşıl nöqtə, dolu ekipaj solğun + çağırışın status rəngində nöqtə. Eyni qayda müdir və dispetçer xəritəsində.
export function unitPin(unit, { selected = false, onClick } = {}) {
  const state = unit.activeCall ? stateInfo({ status: unit.activeCall.status }) : null;
  const busyText = state ? `${t('çağırışda')}: ${t(state.label)}` : t('boş');
  return {
    ...unit,
    tone: 'unit',
    shape: unit.provider,
    color: vehicleColor(unit.service),
    busy: Boolean(state) || Boolean(unit.isBusy),
    dotColor: state ? `var(--${state.tone})` : unit.isBusy ? 'var(--st-orange)' : 'var(--st-green)',
    icon: serviceOf(unit).icon,
    label: `${t(serviceOf(unit).label)} ${unit.id} (${t(PROVIDER_LABELS[unit.provider])}): ${busyText}`,
    selected,
    onClick,
  };
}

// Sol paneldəki tablar (zəng və tətbiq masası). "İcazə" tabı həkimin hospitalizasiya icazəsi istəyəndə narıncı yanıb-sönür,
// belə çağırışlar başqa çağırışlar arasında itməsin.
export const deskFilterTabs = (calls) =>
  DESK_FILTERS.map((item) => {
    const count = calls.filter(item.test).length;
    return { key: item.key, label: item.label, count, className: item.alert && count ? 'tab-alert' : undefined };
  });

// Növbə sırası: təsdiqlənməmiş qırmızı, sonra həkimin icazə istəyi, sonra qırmızı, sonra daha çox gözləyən.
export const deskPriority = (a, b) =>
  Number(needsRedFlagReview(b)) - Number(needsRedFlagReview(a)) ||
  Number(b.status === 'hosp-request') - Number(a.status === 'hosp-request') ||
  Number(Boolean(b.redFlag)) - Number(Boolean(a.redFlag)) ||
  new Date(a.createdAt) - new Date(b.createdAt);

// Ünvan axtarışından seçilən yer → updateCall location patch-i. Server mərtəbə, mənzil və oriyentiri saxlayır,
// rayon, küçə və bina isə seçilən yerə görə dəyişir (metro, rayon seçiləndə bina boş qalır).
export const placeToLocation = (place) => ({
  lat: place.lat,
  lng: place.lng,
  address: { districtId: place.districtId, street: place.street ?? '', building: place.building ?? '' },
});

// "Ekipaj gözləyir" siyahısı: çağırış üçün indi boş olan ən yaxın uyğun ekipaj (yoxdursa null).
export const freeUnitFor = (call, ambulances, busy) => rankAmbulances(ambulances, call, busy).find((item) => !item.isBusy) ?? null;
