import { useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import PhotoPicker from '../../components/PhotoPicker';
import { Avatar, Button, Field, Modal, SectionHeading, StatusPill, Tabs, Toggle } from '../../components/UI';
import { BLOOD_GROUPS } from '../../../core/data/reference';
import { isValid, rules, validate } from '../../../core/utils/validation';
import { birthDateToIso, isoToBirthDate } from '../../../core/utils/format';
import { useAuth } from '../../../core/context/AuthContext';
import { useProfile } from '../../../core/context/ProfileContext';
import { useFamily } from '../../../core/context/FamilyContext';
import { useSos } from '../../../core/context/SosContext';
import FamilyTab from './FamilyTab';
import HistoryTab from './HistoryTab';
import SettingsTab from './SettingsTab';
import HelpTab from './HelpTab';
import { t } from '../../../core/i18n';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import './Profile.css';

const PROFILE_SCHEMA = {
  name: [rules.required('Ad və soyadı yazın.')],
  birthIso: [rules.birthDate()],
  phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()],
};
const BLOOD_OPTIONS = BLOOD_GROUPS.map((group) => ({ value: group, label: group }));

// Şəxsiyyət vəsiqəsi: FİN və seriya nömrəsi (reyestrdən, dəyişdirilmir). Kənar baxışdan qorumaq üçün göz ikonu ilə açılır.
function IdentityCard({ profile }) {
  const [shown, setShown] = useState(false);
  const card = profile.idCard;
  if (!card) return null;
  const mask = (value) => (shown ? value : `${value.slice(0, 2)}${'•'.repeat(Math.max(0, value.length - 4))}${value.slice(-2)}`);

  return (
    <section className="card identity-card">
      {profile.idPhoto && <img src={profile.idPhoto} alt={t('Sənəd şəkli')} />}
      <div className="grow">
        <div className="row between wrap">
          <h3>{t('Şəxsiyyət vəsiqəsi')}</h3>
          <button type="button" className="eye-btn static" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={t(shown ? 'Gizlət' : 'Göstər')}>
            <Icon name={shown ? 'eye-off' : 'eye'} size={18} />
          </button>
        </div>
        <dl className="identity-facts">
          <div>
            <dt>{t('FİN')}</dt>
            <dd className="num">{mask(card.fin)}</dd>
          </div>
          <div>
            <dt>{t('Seriya nömrəsi')}</dt>
            <dd className="num">{mask(card.serial)}</dd>
          </div>
          {profile.birthDate && (
            <div>
              <dt>{t('Doğum tarixi')}</dt>
              <dd className="num">{profile.birthDate}</dd>
            </div>
          )}
        </dl>
        <small className="muted">{t('Məlumat dövlət reyestrindən gəlir və dəyişdirilə bilməz.')}</small>
      </div>
    </section>
  );
}

function MedicalTab({ onShowQr, onEdit }) {
  const { profile, updateProfile } = useProfile();
  const [openRecord, setOpenRecord] = useState(null);

  return (
    <div className="profile-grid">
      <div className="stack">
        <IdentityCard profile={profile} />
        <section className="card medical-card">
          <div className="medical-body">
            <div className="row between wrap">
              <h2>{t('Təcili tibbi kart')}</h2>
              <Button variant="secondary" size="sm" icon="qr" onClick={onShowQr}>
                {t('QR kodu göstər')}</Button>
            </div>
            <div className="medical-tiles">
              <div className="med-tile tile-blood">
                <span className="med-tile-icon">
                  <Icon name="droplet" size={20} />
                </span>
                <small>{t('Qan qrupu')}</small>
                <strong className="num">{profile.blood}</strong>
              </div>
              <div className={`med-tile tile-allergy ${profile.allergies ? 'has-value' : ''}`}>
                <span className="med-tile-icon">
                  <Icon name="alert-circle" size={20} />
                </span>
                <small>{t('Allergiyalar')}</small>
                <strong>{profile.allergies || t('Yoxdur')}</strong>
              </div>
              <div className="med-tile tile-meds">
                <span className="med-tile-icon">
                  <Icon name="pills" size={20} />
                </span>
                <small>{t('Daimi dərmanlar')}</small>
                <strong>{profile.permanentMedications || t('Yoxdur')}</strong>
              </div>
              <div className="med-tile tile-conditions">
                <span className="med-tile-icon">
                  <Icon name="heart-pulse" size={20} />
                </span>
                <small>{t('Xroniki xəstəliklər')}</small>
                <strong>{profile.conditions || t('Yoxdur')}</strong>
              </div>
            </div>
            <div className="medical-notes">
              <span className="label">{t('Əlavə qeydlər')}</span>
              {profile.notes ? (
                <p>{profile.notes}</p>
              ) : (
                <p className="muted">
                  {t('Qeyd yoxdur.')}{' '}
                  <button className="btn-link" onClick={onEdit}>
                    {t('Əlavə et')}</button>
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="card">
          <SectionHeading
            title={t('Tibbi tarixçə')}
            description={t('Bu qeydləri yalnız xəstəxana müayinədən sonra daxil edir. Siz onları dəyişə bilməzsiniz.')}
          />
          <ul>
            {profile.records.map((record) => (
              <li key={record.id} className="list-row">
                <span className="record-icon">
                  <Icon name="file" size={17} />
                </span>
                <button className="record-link grow" onClick={() => setOpenRecord(record)}>
                  <strong>{record.title}</strong>
                  <small>{[record.doctor, record.hospital].filter(Boolean).join(', ') || t('Həkim qeyd olunmayıb')}</small>
                </button>
                <small className="num">{record.date}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="stack">
        <section className="card">
          <h3>{t('Çağırış zamanı nə paylaşılsın?')}</h3>
          <div className="list-row">
            <div className="grow">
              <strong>{t('Canlı məkan')}</strong>
              <small>{t('Ekipaj və ailə üzvləri yalnız çağırış aktiv olanda görür.')}</small>
            </div>
            <Toggle on={profile.shareLocation} onChange={(value) => updateProfile({ shareLocation: value })} label="Canlı məkanı paylaş" />
          </div>
          <div className="list-row">
            <div className="grow">
              <strong>{t('Tibbi məlumat')}</strong>
              <small>{t('Qan qrupu, allergiya, xroniki xəstəliklər və əlavə qeydlər dispetçerə göstərilir.')}</small>
            </div>
            <Toggle on={profile.shareMedical} onChange={(value) => updateProfile({ shareMedical: value })} label="Tibbi məlumatı paylaş" />
          </div>
        </section>
        <p className="privacy-note">
          <Icon name="shield" size={16} /> {' '}{t('Bu, demo versiyadır: məlumatlar yalnız brauzerin yaddaşında saxlanılır və səhifə yenilənəndə sıfırlanır.')}</p>
      </aside>

      {openRecord && (
        <Modal title={openRecord.title} onClose={() => setOpenRecord(null)}>
          <div className="stack-sm">
            <p>
              <strong>{openRecord.doctor || t('Həkim qeyd olunmayıb')}</strong>
              <br />
              <span className="muted">{[openRecord.specialty, openRecord.hospital, openRecord.date].filter(Boolean).join(', ')}</span>
            </p>
            {openRecord.note && <p className="card-quiet">{openRecord.note}</p>}
            <h3>{t('Resept')}</h3>
            {openRecord.prescription?.length ? (
              <ul>
                {openRecord.prescription.map((item) => (
                  <li key={item.name} className="list-row">
                    <Icon name="pills" size={17} />
                    <div className="grow">
                      <strong>
                        {item.name}, {item.dose}
                      </strong>
                      <small>{item.instruction}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">{t('Bu qeydə resept əlavə edilməyib.')}</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function Profile() {
  const { logout } = useAuth();
  const { profile, updateProfile } = useProfile();
  const { members } = useFamily();
  const { history } = useSos();
  const { params } = useNavigation();
  const [tab, setTab] = useState(params?.tab ?? 'medical');
  const [editing, setEditing] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [form, setForm] = useState(profile);
  const [errors, setErrors] = useState({});

  const tabs = [
    { key: 'medical', label: 'Tibbi kart', icon: 'heart-pulse' },
    { key: 'family', label: 'Ailə', icon: 'users', count: members.length },
    { key: 'history', label: 'Çağırışlar', icon: 'history', count: history.length },
    { key: 'settings', label: 'Ayarlar', icon: 'settings' },
    { key: 'help', label: 'Yardım', icon: 'aid' },
  ];

  // Formada doğum tarixi "yyyy-mm-dd" (birthIso), serverə "dd.MM.yyyy" gedir; yaşı server hesablayır.
  const openEdit = () => {
    setForm({ ...profile, birthIso: birthDateToIso(profile.birthDate) });
    setErrors({});
    setEditing(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const found = validate(form, PROFILE_SCHEMA);
    setErrors(found);
    if (!isValid(found)) return;
    const saved = await updateProfile(
      { name: form.name.trim() || profile.name, ...(profile.verified ? {} : { birthDate: isoToBirthDate(form.birthIso) }), photo: form.photo ?? null, phone: form.phone, blood: form.blood, allergies: form.allergies, conditions: form.conditions, permanentMedications: form.permanentMedications ?? '', notes: (form.notes ?? '').trim() },
      'Profil yeniləndi.',
    );
    if (saved) setEditing(false);
  };

  return (
    <div className="page-stack">
      <header className="profile-head">
        <Avatar name={profile.name} size="lg" src={profile.photo || profile.idPhoto} />
        <div className="grow">
          <h1>{profile.name}</h1>
          {profile.verified && (
            <span className="verified-badge">
              <Icon name="check" size={13} /> {t(profile.verified.method === 'sima' ? 'SİMA ilə təsdiqlənib' : 'Vəsiqə ilə təsdiqlənib')}
            </span>
          )}
          <p className="muted">
            {profile.birthDate ? `${profile.birthDate} · ${t('{n} yaş', { n: profile.age })}, ` : ''}{profile.phone}
          </p>
        </div>
        <div className="row wrap">
          <Button
            variant="accent"
            icon="edit"
            onClick={openEdit}
          >
            {t('Redaktə et')}</Button>
          <Button variant="ghost" icon="logout" onClick={logout}>
            {t('Çıxış')}</Button>
        </div>
      </header>

      <Tabs items={tabs} value={tab} onChange={setTab} label="Profil bölmələri" />

      {tab === 'medical' && <MedicalTab onShowQr={() => setShowQr(true)} onEdit={openEdit} />}
      {tab === 'family' && <FamilyTab />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'help' && <HelpTab />}

      {editing && (
        <Modal title={t('Profili redaktə et')} onClose={() => setEditing(false)}>
          <form className="form-stack" onSubmit={saveProfile} noValidate>
            <PhotoPicker name={form.name} photo={form.photo} fallback={profile.idPhoto} onChange={(photo) => setForm({ ...form, photo })} />
            {profile.verified && (
              <p className="verified-note">
                <Icon name="shield" size={15} /> {t('Ad, doğum tarixi və sənəd şəkli reyestrdən gəlir və dəyişdirilmir. Dispetçer və ekipaj sizi sənəd şəklinizlə tanıyır; profil şəkli yalnız tətbiqdə görünür.')}
              </p>
            )}
            <Field label="Ad və soyad" error={errors.name}>
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} readOnly={Boolean(profile.verified)} />
            </Field>
            <div className="form-two">
              <Field label="Doğum tarixi" error={errors.birthIso}>
                <input type="date" max={new Date().toISOString().slice(0, 10)} value={form.birthIso ?? ''} onChange={(event) => setForm({ ...form, birthIso: event.target.value })} readOnly={Boolean(profile.verified)} />
              </Field>
              <Field label="Qan qrupu" group>
                <Select value={form.blood} onChange={(blood) => setForm({ ...form, blood })} options={BLOOD_OPTIONS} label="Qan qrupu" />
              </Field>
            </div>
            <Field label="Telefon" error={errors.phone}>
              <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} inputMode="tel" />
            </Field>
            <Field label="Allergiyalar">
              <input value={form.allergies} onChange={(event) => setForm({ ...form, allergies: event.target.value })} />
            </Field>
            <Field label="Daimi dərmanlar">
              <input value={form.permanentMedications ?? ''} onChange={(event) => setForm({ ...form, permanentMedications: event.target.value })} placeholder={t('Məsələn, Metformin 500 mg, gündə 2 dəfə')} />
            </Field>
            <Field label="Xroniki xəstəliklər">
              <input value={form.conditions} onChange={(event) => setForm({ ...form, conditions: event.target.value })} />
            </Field>
            <Field label="Əlavə qeydlər" hint="Yuxarıda olmayan vacib məlumat: keçirdiyiniz əməliyyat, hamiləlik, başqa sağlamlıq problemi.">
              <textarea rows={3} value={form.notes ?? ''} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </Field>
            <Button type="submit" icon="check" block>
              {t('Dəyişiklikləri yadda saxla')}</Button>
          </form>
        </Modal>
      )}

      {showQr && (
        <Modal title={t('Təcili tibbi kart')} onClose={() => setShowQr(false)}>
          <div className="qr-modal">
            <div className="qr-code" aria-hidden="true" />
            <h3>{profile.name}</h3>
            <p>
              {t('Qan qrupu:')}{' '}<strong>{profile.blood}</strong>
              <br />
              {t('Allergiya:')}{' '}<strong>{profile.allergies || 'yoxdur'}</strong>
            </p>
            <StatusPill tone="amber">{t('Nümunə QR: real kod backend ilə yaradılacaq')}</StatusPill>
          </div>
        </Modal>
      )}
    </div>
  );
}
