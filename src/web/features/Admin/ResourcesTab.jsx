import { useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field, Modal, SectionHeading, StatusPill, Tabs, Toggle } from '../../components/UI';
import { EMERGENCY_STATUS, PROVIDERS, PROVIDER_LABELS, serviceOf, servicesFor } from '../../../core/data/reference';
import { useAdmin } from '../../../core/context/AdminContext';
import { useForm } from '../../../core/hooks/useForm';
import { rules } from '../../../core/utils/validation';
import { t } from '../../../core/i18n';

const SUB_TABS = [
  { key: 'hospitals', label: 'Xəstəxanalar', icon: 'cross' },
  { key: 'units', label: 'Ekipajlar', icon: 'ambulance' },
];
const PROVIDER_OPTIONS = PROVIDERS.map((item) => ({ value: item.id, label: item.label }));
const EMERGENCY_OPTIONS = Object.entries(EMERGENCY_STATUS).map(([value, item]) => ({ value, label: item.label }));
const UNIT_CODE = (input) => (/^[A-Za-z]{2,4}-\d{2,3}$/.test(String(input ?? '').trim()) ? null : { text: 'Kod belə olmalıdır: TTY-21.' });
const UNIT_SCHEMA = { id: [rules.required('Ekipaj kodunu yazın.'), UNIT_CODE], type: [rules.required('Növünü yazın.')], crew: [rules.required('Heyəti yazın.')] };

function AddUnitModal({ onSubmit, onClose }) {
  const form = useForm({ id: '', provider: 'government', service: 'ambulance', type: '', crew: '' }, UNIT_SCHEMA);
  const [busy, setBusy] = useState(false);
  const serviceOptions = servicesFor(form.values.provider).map((item) => ({ value: item.id, label: item.label }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    if (await onSubmit(form.values)) onClose();
    else setBusy(false);
  };

  return (
    <Modal title={t('Yeni ekipaj')} onClose={onClose}>
      <form className="form-stack" onSubmit={submit} noValidate>
        <Field label="Kod" hint="Məsələn, TTY-21 və ya MT-03." error={form.errors.id}>
          <input {...form.bind('id')} autoComplete="off" />
        </Field>
        <div className="form-two">
          <Field label="Briqada tipi" group>
            <Select value={form.values.provider} onChange={(value) => form.setValues({ ...form.values, provider: value, service: 'ambulance' })} options={PROVIDER_OPTIONS} label="Briqada tipi" />
          </Field>
          <Field label="Xidmət" group>
            <Select value={form.values.service} onChange={(value) => form.setField('service', value)} options={serviceOptions} label="Xidmət" />
          </Field>
        </div>
        <Field label="Növü" error={form.errors.type}>
          <input {...form.bind('type')} placeholder={t('Məsələn, Reanimasiya (ALS)')} />
        </Field>
        <Field label="Heyət" error={form.errors.crew}>
          <input {...form.bind('crew')} placeholder={t('Məsələn, 2 paramedik, 1 həkim')} />
        </Field>
        <Button type="submit" variant="accent" block disabled={busy}>
          {t('Ekipajı əlavə et')}</Button>
      </form>
    </Modal>
  );
}

export default function ResourcesTab() {
  const admin = useAdmin();
  const [tab, setTab] = useState('hospitals');
  const [adding, setAdding] = useState(false);

  return (
    <section className="card stack-sm">
      <Tabs items={SUB_TABS} value={tab} onChange={setTab} label="Resurs növü" />

      {tab === 'hospitals' && (
        <>
          <SectionHeading title={t('Xəstəxanalar')} description="Təcili qəbul statusu dispetçerə və istifadəçiyə göstərilir. Deaktiv xəstəxana seçim siyahılarında görünmür." />
          <ul className="resource-list">
            {admin.hospitals.map((hospital) => (
              <li key={hospital.id} className={`resource-row ${hospital.active === false ? 'is-off' : ''}`}>
                <span className={`resource-icon ${hospital.type}`}>
                  <Icon name="cross" size={18} />
                </span>
                <div className="grow">
                  <strong>{hospital.name}</strong>
                  <small className="muted">
                    {t(PROVIDER_LABELS[hospital.type])} · {hospital.address}
                  </small>
                </div>
                <div className="resource-emergency">
                  <small className="muted">{t('Təcili qəbul')}</small>
                  <Select compact value={hospital.emergency ?? 'open'} onChange={(emergency) => admin.updateHospital(hospital.id, { emergency })} options={EMERGENCY_OPTIONS} label={t('{name}: təcili qəbul', { name: hospital.short })} />
                </div>
                <label className="resource-beds">
                  <small className="muted">{t('Boş yer')}</small>
                  <input
                    className="input num"
                    type="number"
                    min="0"
                    max="999"
                    defaultValue={hospital.freeBeds ?? 0}
                    onBlur={(event) => Number(event.target.value) !== hospital.freeBeds && admin.updateHospital(hospital.id, { freeBeds: event.target.value })}
                    aria-label={t('{name}: boş yer', { name: hospital.short })}
                  />
                </label>
                <label className="row resource-toggle">
                  <Toggle on={hospital.active !== false} onChange={(active) => admin.updateHospital(hospital.id, { active })} label={t('{name}: aktiv', { name: hospital.short })} />
                  <span className="small">{t(hospital.active === false ? 'Deaktiv' : 'Aktiv')}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'units' && (
        <>
          <SectionHeading
            title={t('Ekipajlar')}
            description="Texniki baxışda olan ekipaj dispetçerə təklif olunmur."
            action={
              <Button variant="accent" icon="plus" onClick={() => setAdding(true)}>
                {t('Ekipaj əlavə et')}</Button>
            }
          />
          <ul className="resource-list">
            {admin.ambulances.map((unit) => {
              const inService = unit.status === 'available';
              return (
                <li key={unit.id} className={`resource-row ${inService ? '' : 'is-off'}`}>
                  <span className="resource-icon">
                    <Icon name={serviceOf(unit).icon} size={18} />
                  </span>
                  <div className="grow">
                    <strong className="num">{unit.id}</strong>
                    <small className="muted">
                      {t(PROVIDER_LABELS[unit.provider])}: {t(serviceOf(unit).label)} · {unit.type} · {unit.crew}
                    </small>
                  </div>
                  <StatusPill tone={inService ? 'green' : 'amber'}>{inService ? t('Xətdədir') : t('Texniki baxışda')}</StatusPill>
                  <Button size="sm" variant="secondary" onClick={() => admin.updateAmbulance(unit.id, { status: inService ? 'service' : 'available' })}>
                    {inService ? t('Texniki baxışa göndər') : t('Xəttə qaytar')}
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {adding && <AddUnitModal onSubmit={admin.addAmbulance} onClose={() => setAdding(false)} />}
    </section>
  );
}
