import { useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field, Toggle } from '../../components/UI';
import { BLOOD_GROUPS } from '../../../core/data/reference';
import { useAuth } from '../../../core/context/AuthContext';
import { useProfile } from '../../../core/context/ProfileContext';
import { useFamily } from '../../../core/context/FamilyContext';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import { isValid, rules, validate } from '../../../core/utils/validation';
import { birthDateToIso, isoToBirthDate } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import './Onboarding.css';

// Qeydiyyatdan sonrakı 3 addım. Sıra real ardıcıllıqdır, ona görə nömrələnib.
const STEPS = ['Tibbi məlumat', 'Təcili əlaqə', 'İcazələr'];
// Təcili əlaqə istəyə bağlıdır, amma ad yazılıbsa telefon da düzgün olmalıdır.
const MEDICAL_SCHEMA = { birthDate: [rules.required('Doğum tarixini seçin.'), rules.birthDate()] };
const TODAY = new Date().toISOString().slice(0, 10);
const CONTACT_SCHEMA = { phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()] };
const BLOOD_OPTIONS = BLOOD_GROUPS.map((group) => ({ value: group, label: group }));

export default function Onboarding() {
  const { completeOnboarding } = useAuth();
  const { profile, updateProfile } = useProfile();
  const { invite } = useFamily();
  const { navigate } = useNavigation();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  // Doğum tarixi formada "yyyy-mm-dd" (date input), serverə "dd.MM.yyyy" gedir. Yaş ondan hesablanır.
  const [medical, setMedical] = useState({ birthDate: birthDateToIso(profile.birthDate), blood: profile.blood, allergies: profile.allergies, conditions: profile.conditions, notes: profile.notes ?? '' });
  const [contact, setContact] = useState({ name: '', relation: '', phone: '' });
  const [errors, setErrors] = useState({});
  const [sharing, setSharing] = useState({ shareLocation: profile.shareLocation, shareMedical: profile.shareMedical });

  const leave = () => {
    completeOnboarding();
    navigate('home');
  };

  const next = () => {
    const found = step === 0 ? validate(medical, MEDICAL_SCHEMA) : step === 1 && contact.name.trim() ? validate(contact, CONTACT_SCHEMA) : {};
    setErrors(found);
    if (isValid(found)) setStep(step + 1);
  };

  const finish = async () => {
    setSaving(true);
    const { birthDate, ...rest } = medical;
    await updateProfile({ ...rest, ...(profile.verified ? {} : { birthDate: isoToBirthDate(birthDate) }), ...sharing });
    if (contact.name.trim()) await invite({ name: contact.name.trim(), relation: contact.relation.trim() || 'Yaxın', phone: contact.phone.trim() });
    setSaving(false);
    leave();
  };

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div className="row between">
          <div className="row">
            <span className="brand-mark">+</span>
            <strong>{t('Profilinizi hazırlayaq')}</strong>
          </div>
          <button className="btn-link" onClick={leave}>
            {t('İndi yox')}</button>
        </div>

        <ol className="stepper">
          {STEPS.map((label, index) => (
            <li key={label} className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined}>
              <span className="num">{index < step ? <Icon name="check" size={14} /> : index + 1}</span>
              {t(label)}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="form-stack">
            <p className="muted">{t('Bu məlumat SOS zamanı briqadaya göstərilir ki, sizə daha tez və düzgün kömək etsinlər.')}</p>
            <div className="form-two">
              <Field label="Doğum tarixi" error={errors.birthDate} hint={profile.verified ? 'Reyestrdən gəlir, dəyişdirilmir.' : undefined}>
                <input type="date" max={TODAY} value={medical.birthDate} onChange={(event) => setMedical({ ...medical, birthDate: event.target.value })} readOnly={Boolean(profile.verified)} />
              </Field>
              <Field label="Qan qrupu" group>
                <Select value={medical.blood} onChange={(blood) => setMedical({ ...medical, blood })} options={BLOOD_OPTIONS} label="Qan qrupu" />
              </Field>
            </div>
            <Field label="Allergiyalar" hint="Yoxdursa boş saxlayın.">
              <input value={medical.allergies} onChange={(event) => setMedical({ ...medical, allergies: event.target.value })} placeholder={t('Məsələn, penisillin')} />
            </Field>
            <Field label="Xroniki xəstəliklər" hint="Yoxdursa boş saxlayın.">
              <input value={medical.conditions} onChange={(event) => setMedical({ ...medical, conditions: event.target.value })} placeholder={t('Məsələn, hipertoniya')} />
            </Field>
            <Field label="Əlavə qeydlər" hint="Yuxarıda olmayan vacib məlumat: daimi dərmanlar, keçirdiyiniz əməliyyat, hamiləlik və s.">
              <textarea rows={2} value={medical.notes} onChange={(event) => setMedical({ ...medical, notes: event.target.value })} />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="form-stack">
            <p className="muted">{t('SOS göndərəndə bu şəxsə dərhal bildiriş gedəcək. Sonra profildən başqalarını da əlavə edə bilərsiniz.')}</p>
            <Field label="Ad və soyad">
              <input value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} placeholder={t('Məsələn, Samir Həsənov')} />
            </Field>
            <div className="form-two">
              <Field label="Kimdir?">
                <input value={contact.relation} onChange={(event) => setContact({ ...contact, relation: event.target.value })} placeholder={t('Qardaş, ana, dost…')} />
              </Field>
              <Field label="Telefon" error={errors.phone}>
                <input value={contact.phone} onChange={(event) => setContact({ ...contact, phone: event.target.value })} placeholder="+994 50 123 45 67" inputMode="tel" />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack-sm">
            <p className="muted">{t('Nəyin paylaşılacağına siz qərar verirsiniz. Bunu istənilən vaxt profildən dəyişə bilərsiniz.')}</p>
            <div className="card-quiet">
              <div className="list-row">
                <div className="grow">
                  <strong>{t('Canlı məkan')}</strong>
                  <small>{t('Yalnız SOS aktiv olanda briqada və ailənizlə paylaşılır.')}</small>
                </div>
                <Toggle on={sharing.shareLocation} onChange={(value) => setSharing({ ...sharing, shareLocation: value })} label="Canlı məkanı paylaş" />
              </div>
              <div className="list-row">
                <div className="grow">
                  <strong>{t('Tibbi məlumat')}</strong>
                  <small>{t('Qan qrupu, allergiya və xroniki xəstəliklər dispetçerə göstərilir.')}</small>
                </div>
                <Toggle on={sharing.shareMedical} onChange={(value) => setSharing({ ...sharing, shareMedical: value })} label="Tibbi məlumatı paylaş" />
              </div>
            </div>
          </div>
        )}

        <div className="row between">
          <Button variant="ghost" icon="back" onClick={() => setStep(step - 1)} disabled={step === 0}>
            {t('Geri')}</Button>
          {step < STEPS.length - 1 ? (
            <Button variant="accent" onClick={next}>
              {t('Davam et')}</Button>
          ) : (
            <Button onClick={finish} disabled={saving}>
              {saving ? t('Yadda saxlanılır…') : t('Bitir və başla')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
