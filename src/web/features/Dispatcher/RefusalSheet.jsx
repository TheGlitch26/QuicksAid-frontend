import { useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field } from '../../components/UI';
import { useSos } from '../../../core/context/SosContext';
import { DISTRICTS, GENDERS } from '../../../core/data/reference';
import { t } from '../../../core/i18n';

// İmtina vərəqəsi: çağırış vərəqəsi kimi açılır. Həm zəng, həm tətbiq çağırışında məlumatlar özü dolur,
// dispetçer lazım olsa düzəldir (ünvan, xəstə, çağıran) və imtina edən şəxsi təsdiqləyir. Düzəlişlər çağırışa yazılır.
// type: 'refused' — xəstə imtina etdi (ekipaj çatmamış), 'doctor-refused' — həkimə imtina (ekipaj yerində).
const TITLES = { refused: 'Xəstə imtina etdi', 'doctor-refused': 'Həkimə imtina etdi' };
const DISTRICT_OPTIONS = DISTRICTS.map((item) => ({ value: item.id, label: item.label }));
const GENDER_OPTIONS = GENDERS.map((item) => ({ value: item.value, label: item.label }));

const ReadOnly = ({ label, value }) => (
  <Field label={label}>
    <input value={value ?? ''} readOnly tabIndex={-1} className="is-readonly" />
  </Field>
);

// Başlanğıc dəyərlər: tətbiq çağırışında zəng edən xəstənin özüdür (başqası üçün deyilsə).
function initialState(call, type) {
  const own = call.source === 'app' && !call.forOther;
  const callerName = call.callerName || (own ? call.name : '');
  const callerPhone = call.callerPhone || call.phone || '';
  const address = call.address ?? null;
  return {
    address: address
      ? { districtId: address.districtId ?? null, street: address.street ?? '', building: address.building ?? '', block: address.block ?? '', floor: address.floor ?? '', apt: address.apt ?? '', landmark: address.landmark ?? '' }
      : { districtId: null, street: call.location ?? '', building: '', block: '', floor: '', apt: '', landmark: '' },
    details: { name: call.name ?? '', age: call.age != null ? String(call.age) : '', gender: call.gender ?? null, callerName, callerPhone },
    // Ekipaj çatmamış adətən zəng edən ləğv edir, ekipaj yerində isə xəstənin özü imtina edir.
    refusal: { byName: type === 'doctor-refused' ? call.name ?? '' : callerName || call.name || '', byPhone: callerPhone, note: '' },
  };
}

export default function RefusalSheet({ call, type, onClose }) {
  const { updateCall } = useSos();
  const [initial] = useState(() => initialState(call, type));
  const [address, setAddress] = useState(initial.address);
  const [details, setDetails] = useState(initial.details);
  const [refusal, setRefusal] = useState(initial.refusal);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const structured = Boolean(call.address);

  const setA = (key) => (event) => setAddress({ ...address, [key]: event.target.value });
  const setD = (key) => (event) => setDetails({ ...details, [key]: event.target.value });
  const setR = (key) => (event) => setRefusal({ ...refusal, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    if (!refusal.byName.trim()) {
      setError('Çağırışı ləğv edən şəxsi yazın.');
      return;
    }
    setError(null);
    const patch = { status: 'closed', outcome: type, refusal };
    // Yalnız dəyişən məlumat göndərilir (server hər düzəlişi jurnala yazır).
    const changedDetails = Object.fromEntries(Object.entries(details).filter(([key, value]) => String(value ?? '') !== String(initial.details[key] ?? '')));
    if (Object.keys(changedDetails).length) patch.details = changedDetails;
    if (JSON.stringify(address) !== JSON.stringify(initial.address)) patch.location = { address };
    setSaving(true);
    const saved = await updateCall(call.id, patch, t('Çağırış bağlandı: {status}', { status: t(TITLES[type]) }));
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <form className="card call-sheet refusal-sheet" onSubmit={submit} noValidate>
      <header className="sheet-head">
        <span className="refusal-icon">
          <Icon name="x" size={18} />
        </span>
        <div className="grow">
          <h2>{t('İmtina vərəqəsi')}</h2>
          <small className="muted">
            {t('Protokol')} <span className="num">{call.protocol}</span> · {t(TITLES[type])} · {t(call.source === 'phone' ? 'Zəng' : 'Tətbiq')}
          </small>
        </div>
      </header>
      <p className="muted small sheet-hint">{t('Məlumatlar çağırışdan özü doldu. Səhv varsa, düzəldin: dəyişikliklər çağırışa yazılacaq.')}</p>

      <div className="sheet-grid">
        <section className="sheet-sec">
          <h3>
            <span className="sec-no">1</span> {t('Hadisə ünvanı')}
          </h3>
          {structured ? (
            <>
              <Field label="Rayon" group>
                <Select value={address.districtId} onChange={(districtId) => setAddress({ ...address, districtId })} options={DISTRICT_OPTIONS} label="Rayon" placeholder={t('Rayon seçin')} />
              </Field>
              <Field label="Küçə, ev">
                <input value={address.street} onChange={setA('street')} />
              </Field>
            </>
          ) : (
            <Field label="Ünvan">
              <input value={address.street} onChange={setA('street')} />
            </Field>
          )}
          <div className="form-four">
            <Field label="Bina">
              <input value={address.building} onChange={setA('building')} />
            </Field>
            <Field label="Korpus">
              <input value={address.block} onChange={setA('block')} />
            </Field>
            <Field label="Mərtəbə">
              <input value={address.floor} onChange={setA('floor')} inputMode="numeric" />
            </Field>
            <Field label="Mənzil">
              <input value={address.apt} onChange={setA('apt')} />
            </Field>
          </div>
          <Field label="Oriyentir">
            <input value={address.landmark} onChange={setA('landmark')} />
          </Field>
        </section>

        <section className="sheet-sec">
          <h3>
            <span className="sec-no">2</span> {t('Səbəb və təcillik')}
          </h3>
          <ReadOnly label="Çağırışın səbəbi" value={t(call.symptom)} />
          <ReadOnly label="Dərəcə" value={t(call.redFlag ? 'Qırmızı' : 'Sadə')} />
          <Field label={call.source === 'phone' ? 'Qeyd (zəngdə deyilənlər)' : 'Vətəndaşın qeydi'}>
            <textarea rows={3} value={call.note || call.messages?.[0]?.text || ''} readOnly tabIndex={-1} className="is-readonly" />
          </Field>
        </section>

        <section className="sheet-sec">
          <h3>
            <span className="sec-no">3</span> {t('Xəstə məlumatı')}
          </h3>
          <Field label="Xəstə">
            <input value={details.name} onChange={setD('name')} />
          </Field>
          <div className="form-two">
            <Field label="Yaş">
              <input className="num" value={details.age} onChange={setD('age')} inputMode="numeric" />
            </Field>
            <Field label="Cins" group>
              <Select value={details.gender} onChange={(gender) => setDetails({ ...details, gender })} options={GENDER_OPTIONS} label="Cins" placeholder={t('Seçin')} />
            </Field>
          </div>
          <div className="form-two">
            <Field label="Çağıran nömrə">
              <input className="num" value={details.callerPhone} onChange={setD('callerPhone')} inputMode="tel" />
            </Field>
            <Field label="Çağırışı verən şəxs">
              <input value={details.callerName} onChange={setD('callerName')} />
            </Field>
          </div>
        </section>
      </div>

      <section className="sheet-sec refusal-sec">
        <h3>
          <span className="sec-no">4</span> {t('İmtina')}
        </h3>
        <div className="form-three">
          <Field label="Çağırışı ləğv edən şəxs *" error={error ? { text: error } : null}>
            <input value={refusal.byName} onChange={setR('byName')} placeholder={t('Məsələn, xəstənin özü, oğlu')} autoFocus />
          </Field>
          <Field label="Ləğv edən nömrə">
            <input className="num" value={refusal.byPhone} onChange={setR('byPhone')} inputMode="tel" />
          </Field>
          <Field label="Qeyd">
            <input value={refusal.note} onChange={setR('note')} placeholder={t(type === 'doctor-refused' ? 'Məsələn, imtina ərizəsi imzalandı' : 'Məsələn, özü klinikaya gedəcək')} />
          </Field>
        </div>
      </section>

      <footer className="sheet-foot">
        <small className="muted">{t('Çağırış qara rənglə bağlanacaq.')}</small>
        <div className="row">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('Bağla')}
          </Button>
          <Button type="submit" className="btn-refuse" icon="x" disabled={saving}>
            {t(TITLES[type])}
          </Button>
        </div>
      </footer>
    </form>
  );
}
