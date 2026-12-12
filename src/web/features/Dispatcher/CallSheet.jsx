import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field, StatusPill } from '../../components/UI';
import { DISTRICTS, GENDERS, callReasons, districtOf } from '../../../core/data/reference';
import { assessLevel } from '../../../core/data/triage';
import { useSos } from '../../../core/context/SosContext';
import { api } from '../../../core/services/api';
import { usePhone } from '../../../core/context/PhoneContext';
import { useReasons } from '../../../core/hooks/useReasons';
import { StatePill } from '../../components/CallState';
import { formatDate } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

const DISTRICT_OPTIONS = DISTRICTS.map((item) => ({ value: item.id, label: item.label }));
const EMPTY = {
  address: { districtId: '', street: '', building: '', block: '', floor: '', apt: '', landmark: '' },
  symptomId: '',
  note: '',
  patient: { fin: '', name: '', surname: '', patronymic: '', age: '', birthDate: '', gender: '' },
  caller: { phone: '', extraPhone: '', name: '' },
};

// Səbəb seçimi: axtarışla süzülən çiplər (əvvəl kağızda yapışdırılan siyahı). Siyahını müdir idarə edir:
// yeni növ əlavə edir, "Qırmızı" / "Sadə" seçir. Qırmızı növlərin çipində qırmızı nöqtə var.
function ReasonPicker({ reasons, loading = false, value, onChange, error }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const list = reasons.filter((item) => !needle || t(item.label).toLowerCase().includes(needle) || item.label.toLowerCase().includes(needle));
  return (
    <Field label="Çağırışın səbəbi *" error={error} group>
      <label className="search-box">
        <Icon name="search" size={15} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Səbəbi axtarın: yanıq, sınıq, təzyiq…')} aria-label={t('Səbəbi axtarın')} />
      </label>
      <div className="chip-set reason-chips" role="radiogroup" aria-label={t('Çağırışın səbəbi')}>
        {list.map((item) => (
          <button type="button" key={item.id} role="radio" aria-checked={value === item.id} className={`chip ${item.redFlag ? 'is-red' : ''}`} aria-pressed={value === item.id} onClick={() => onChange(item.id)}>
            <Icon name={item.icon || 'aid'} size={14} /> {t(item.label)}
            {item.redFlag && <span className="red-dot" aria-label={t('Qırmızı')} />}
          </button>
        ))}
        {loading && <span className="muted small">{t('Yüklənir…')}</span>}
        {!loading && list.length === 0 && <span className="muted small">{t('Tapılmadı. «Digər» seçib qeyddə yazın.')}</span>}
      </div>
    </Field>
  );
}

// Təvəllüd → yaş (bu günə görə). "DD.MM.YYYY" (reyestr) → "YYYY-MM-DD" (date input).
export const ageFromBirth = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const today = new Date();
  const age = today.getFullYear() - y - (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d) ? 1 : 0);
  return age >= 0 && age < 130 ? String(age) : '';
};
const isoFromRegistry = (value = '') => {
  const [d, m, y] = value.split('.');
  return y && m && d ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '';
};
const TODAY = new Date().toISOString().slice(0, 10);

// Zəng vərəqəsi: zəng dispetçeri danışarkən doldurur. 1 Ünvan → 2 Səbəb → 3 Xəstə. Briqada təyini çağırış yarandıqdan sonra.
// phoneCall: cavab verilmiş zəng (nömrə avtomatik yazılır, tətbiqdə qeydiyyatlıdırsa məlumatı göstərilir).
// onLinked(callId): təkrar zəng açıq çağırışa bağlananda həmin çağırış açılır.
export default function CallSheet({ phoneCall, onCreated, onCancel, onLinked }) {
  const { createPhoneCall } = useSos();
  const phone = usePhone();
  const [showHistory, setShowHistory] = useState(false);
  const [form, setForm] = useState(() => ({ ...EMPTY, caller: { ...EMPTY.caller, phone: phoneCall?.number ?? '' } }));
  const [errors, setErrors] = useState({});
  const [lookup, setLookup] = useState({ busy: false, error: null });
  const [saving, setSaving] = useState(false);
  const setPart = (part, patch) => setForm((current) => ({ ...current, [part]: { ...current[part], ...patch } }));

  const catalog = useReasons();
  // Kataloq yüklənməyibsə (şəbəkə xətası), sabit siyahı ilə işləməyə davam edilir.
  const reasons = catalog.error ? callReasons : catalog.reasons;
  const registered = phoneCall?.registered ?? null;
  const reason = reasons.find((item) => item.id === form.symptomId) ?? null;
  const triage = useMemo(() => (form.symptomId ? assessLevel(form.symptomId, form.note, catalog.rules) : null), [form.symptomId, form.note, registered, catalog.rules]);
  // Müdir seçilmiş növü deaktiv edibsə, seçim sıfırlanır.
  useEffect(() => {
    if (form.symptomId && catalog.reasons.length && !catalog.reasons.some((item) => item.id === form.symptomId)) setForm((current) => ({ ...current, symptomId: '' }));
  }, [catalog.reasons, form.symptomId]);
  const fullAddress = [
    districtOf(form.address.districtId) && t('{district} rayonu', { district: t(districtOf(form.address.districtId).label) }),
    form.address.street.trim(),
    form.address.building && t('bina {n}', { n: form.address.building }),
    form.address.block && t('korpus {n}', { n: form.address.block }),
    form.address.floor && t('mərtəbə {n}', { n: form.address.floor }),
    form.address.apt && t('mənzil {n}', { n: form.address.apt }),
  ].filter(Boolean);

  const useRegistered = () => {
    const [name = '', surname = ''] = (registered.name ?? '').split(' ');
    setPart('patient', { name, surname, age: registered.age ?? '', gender: registered.gender ?? '' });
    setPart('caller', { name: form.caller.name || t('Özü') });
  };

  const findByFin = async () => {
    setLookup({ busy: true, error: null });
    try {
      const person = await api.lookupPatient({ fin: form.patient.fin });
      setPart('patient', { name: person.name, surname: person.surname, patronymic: person.patronymic ?? '', age: person.age != null ? String(person.age) : '', birthDate: isoFromRegistry(person.birthDate), gender: person.gender ?? '' });
      setLookup({ busy: false, error: null, found: person });
    } catch (error) {
      setLookup({ busy: false, error: error.message });
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!form.address.districtId) found.district = 'Rayonu seçin.';
    if (!form.address.street.trim()) found.street = 'Küçə və evi yazın.';
    if (!form.symptomId) found.reason = 'Səbəbi seçin.';
    if (!form.caller.phone.trim()) found.phone = 'Çağıran nömrəni yazın.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    const call = await createPhoneCall({ phoneCallId: phoneCall?.id ?? null, ...form });
    setSaving(false);
    if (call) onCreated(call);
  };

  return (
    <form className="card call-sheet" onSubmit={submit} noValidate>
      <header className="sheet-head">
        <div className="grow">
          <h2>{t('Çağırış vərəqəsi')}</h2>
          <small className="muted">{phoneCall ? t('Zəng: {number}', { number: phoneCall.number }) : t('Əl ilə yeni çağırış')}</small>
        </div>
        {triage && (
          <StatusPill tone={triage.redFlag ? 'red' : 'neutral'} icon={triage.redFlag ? 'flag' : 'aid'}>
            {t(triage.redFlag ? 'Qırmızı' : 'Sadə')}
          </StatusPill>
        )}
      </header>

      {registered && (
        <div className="registered-box">
          <Icon name="smartphone" size={18} />
          <div className="grow">
            <strong>{t('Bu nömrə RTTTYM tətbiqində qeydiyyatlıdır')}</strong>
            <small>
              {registered.name}
              {registered.verified && ` · ${t('şəxsiyyət təsdiqlənib')}`}
              {registered.finMasked && ` · ${t('FİN')} ${registered.finMasked}`}
              {registered.blood && ` · ${t('Qan qrupu')}: ${registered.blood}`}
              {registered.allergies && ` · ${t('Allergiyalar')}: ${registered.allergies}`}
            </small>
          </div>
          <Button size="sm" variant="secondary" type="button" onClick={useRegistered}>
            {t('Xəstəyə köçür')}
          </Button>
        </div>
      )}
      {phoneCall?.repeat && (
        <div className="alert">
          <Icon name="alert-circle" size={18} />
          <div className="grow">
            <strong>{t('Bu nömrənin açıq çağırışı var: protokol {protocol}', { protocol: phoneCall.repeat.protocol })}</strong>
            <p>{t('Eyni hadisədirsə, yeni çağırış yaratmayın: zəngi həmin protokola bağlayın.')}</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            type="button"
            onClick={async () => {
              const saved = await phone.setOutcome(phoneCall.id, 'repeat', phoneCall.repeat.callId);
              if (saved) onLinked?.(phoneCall.repeat.callId);
            }}
          >
            {t('Bu protokola bağla')}
          </Button>
        </div>
      )}
      {phoneCall?.history?.length > 0 && (
        <div className="prev-calls">
          <button type="button" className="btn-link" onClick={() => setShowHistory(!showHistory)} aria-expanded={showHistory}>
            <Icon name="clock" size={14} /> {t('Bu nömrədən əvvəlki çağırışlar (30 gün): {n}', { n: phoneCall.history.length })}
          </button>
          {showHistory && (
            <ul>
              {phoneCall.history.map((item) => (
                <li key={item.callId}>
                  <span className="num">{item.protocol}</span>
                  <span className="muted num">{formatDate(item.createdAt)}</span>
                  <span className="grow">{t(item.symptom)}</span>
                  <StatePill call={item} desk />
                </li>
              ))}
            </ul>
          )}
          <small className="muted">{t('Protokol hadisəyə verilir: bağlanmış köhnə çağırış açılmır, yeni hadisəyə yeni protokol verilir.')}</small>
        </div>
      )}

      <div className="sheet-grid">
        <section className="sheet-sec">
          <h3>
            <span className="sec-no">1</span> {t('Hadisə ünvanı')}
          </h3>
          <Field label="Rayon *" error={errors.district} group>
            <Select value={form.address.districtId} onChange={(districtId) => setPart('address', { districtId })} options={DISTRICT_OPTIONS} label="Rayon" />
          </Field>
          <Field label="Küçə, ev *" error={errors.street}>
            <input value={form.address.street} onChange={(event) => setPart('address', { street: event.target.value })} placeholder={t('Məsələn, Nobel prospekti 15')} />
          </Field>
          <div className="form-four">
            <Field label="Bina">
              <input value={form.address.building} onChange={(event) => setPart('address', { building: event.target.value })} />
            </Field>
            <Field label="Korpus">
              <input value={form.address.block} onChange={(event) => setPart('address', { block: event.target.value })} inputMode="numeric" />
            </Field>
            <Field label="Mərtəbə">
              <input value={form.address.floor} onChange={(event) => setPart('address', { floor: event.target.value })} inputMode="numeric" />
            </Field>
            <Field label="Mənzil">
              <input value={form.address.apt} onChange={(event) => setPart('address', { apt: event.target.value })} inputMode="numeric" />
            </Field>
          </div>
          <Field label="Oriyentir">
            <input value={form.address.landmark} onChange={(event) => setPart('address', { landmark: event.target.value })} placeholder={t('Məsələn, marketin üstü, 2-ci giriş')} />
          </Field>
          <div className="full-address">
            <small>{t('Tam ünvan (avtomatik)')}</small>
            <strong>{fullAddress.length ? fullAddress.join(', ') : '—'}</strong>
          </div>
        </section>

        <section className="sheet-sec">
          <h3>
            <span className="sec-no">2</span> {t('Səbəb və təcillik')}
          </h3>
          <ReasonPicker reasons={reasons} loading={catalog.loading && !catalog.error} value={form.symptomId} onChange={(symptomId) => setForm((current) => ({ ...current, symptomId }))} error={errors.reason} />
          {reason && triage?.redFlag && (
            <p className="redflag-note">
              <Icon name="flag" size={15} /> {t('Qırmızı bayraq: ekipajı dərhal göndərin.')}
            </p>
          )}
          <Field label="Qeyd (zəngdə deyilənlər)">
            <textarea rows={3} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder={t('Məsələn, huşu yerindədir, nəfəs alır, 2 saatdır ağrı var')} />
          </Field>
        </section>

        <section className="sheet-sec">
          <h3>
            <span className="sec-no">3</span> {t('Xəstə məlumatı')}
          </h3>
          <Field label="FİN" error={lookup.error ? { text: lookup.error } : null}>
            <span className="row">
              <input className="grow num" value={form.patient.fin} onChange={(event) => setPart('patient', { fin: event.target.value.toUpperCase() })} maxLength={7} placeholder="3KD72PA" />
              <Button type="button" size="sm" variant="secondary" icon="search" onClick={findByFin} disabled={form.patient.fin.trim().length !== 7 || lookup.busy}>
                {t('Sorğula')}
              </Button>
            </span>
          </Field>
          <div className="form-three">
            <Field label="Ad">
              <input value={form.patient.name} onChange={(event) => setPart('patient', { name: event.target.value })} />
            </Field>
            <Field label="Soyad">
              <input value={form.patient.surname} onChange={(event) => setPart('patient', { surname: event.target.value })} />
            </Field>
            <Field label="Ata adı">
              <input value={form.patient.patronymic} onChange={(event) => setPart('patient', { patronymic: event.target.value })} />
            </Field>
          </div>
          <div className="form-two">
            <Field label="Yaş">
              <input value={form.patient.age} onChange={(event) => setPart('patient', { age: event.target.value.replace(/\D/g, '').slice(0, 3) })} inputMode="numeric" />
            </Field>
            <Field label="Təvəllüd">
              <input type="date" max={TODAY} value={form.patient.birthDate} onChange={(event) => setPart('patient', { birthDate: event.target.value, age: ageFromBirth(event.target.value) || form.patient.age })} />
            </Field>
          </div>
          <div>
            <Field label="Cins" group>
              <div className="chip-set">
                {GENDERS.map((item) => (
                  <button type="button" key={item.value} className="chip" aria-pressed={form.patient.gender === item.value} onClick={() => setPart('patient', { gender: item.value })}>
                    {t(item.label)}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <div className="form-two">
            <Field label="Çağıran nömrə *" error={errors.phone}>
              <input className="num" value={form.caller.phone} onChange={(event) => setPart('caller', { phone: event.target.value })} inputMode="tel" />
            </Field>
            <Field label="Əlavə nömrə">
              <input className="num" value={form.caller.extraPhone} onChange={(event) => setPart('caller', { extraPhone: event.target.value })} inputMode="tel" />
            </Field>
          </div>
          <Field label="Çağırışı verən şəxs">
            <input value={form.caller.name} onChange={(event) => setPart('caller', { name: event.target.value })} placeholder={t('Məsələn, özü, qızı, qonşusu')} />
          </Field>
        </section>
      </div>

      <footer className="sheet-foot">
        <small className="muted">{t('Məcburi: rayon, küçə, səbəb, çağıran nömrə. Ekipajı çağırış yarandıqdan sonra təyin edəcəksiniz.')}</small>
        <div className="row">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t('Bağla')}
            </Button>
          )}
          <Button type="submit" variant="accent" icon="check" disabled={saving}>
            {t('Çağırışı yarat')}
          </Button>
        </div>
      </footer>
    </form>
  );
}
