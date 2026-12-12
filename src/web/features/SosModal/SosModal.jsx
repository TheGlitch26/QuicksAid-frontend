import { useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field, Modal, Tabs } from '../../components/UI';
import {
  GENDERS,
  PATIENT_TYPES,
  RELATIONS,
  PROVIDERS,
  SEVERE_SYMPTOMS,
  SPECIALTIES,
  defaultSpecialty,
  findService,
  servicesFor,
  specialtyLabel,
  suggestedSpecialty,
  symptoms,
} from '../../../core/data/reference';
import { useSos } from '../../../core/context/SosContext';
import { useProfile } from '../../../core/context/ProfileContext';
import { useSettings } from '../../../core/context/SettingsContext';
import { useCountdown } from '../../../core/hooks/useCountdown';
import { useVoiceRecorder } from '../../../core/hooks/useVoiceRecorder';
import VoiceNoteInput from '../../components/VoiceNoteInput';
import AddressSearch from '../../components/AddressSearch';
import { useOnline } from '../../../core/hooks/useOnline';
import { formatKm } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import './SosModal.css';

const PROVIDER_TABS = PROVIDERS.map((item) => ({ key: item.id, label: item.label }));
// Dövlət təcili yardımında xəstəxananı dispetçer seçir (həkim icazə istəyəndə). Yalnız özəl xidmətdə klinika seçilir.

// "Evə həkim çağırışı" seçiləndə: kim üçün → şikayətə görə təklif → ixtisas.
function DoctorOptions({ doctor, symptom, onChange }) {
  const suggestion = suggestedSpecialty(symptom.id);

  return (
    <div className="doctor-box">
      <Field label="Həkim kim üçündür?" group>
        <div className="chip-set">
          {PATIENT_TYPES.map((type) => (
            <button
              type="button"
              key={type.id}
              className="chip"
              aria-pressed={doctor.patientType === type.id}
              onClick={() => onChange({ patientType: type.id, specialty: defaultSpecialty(type.id) })}
            >
              {t(type.label)}
            </button>
          ))}
        </div>
      </Field>

      {suggestion && suggestion !== doctor.specialty && (
        <div className="suggestion">
          <Icon name="stethoscope" size={18} />
          <span className="grow">
            {t(symptom.label)}: <strong>{specialtyLabel(suggestion).toLowerCase()}</strong> {' '}{t('tövsiyə olunur.')}</span>
          <Button type="button" size="sm" variant="accent" onClick={() => onChange({ ...doctor, specialty: suggestion })}>
            {t('Seç')}</Button>
        </div>
      )}

      <Field label="İxtisas" hint="Əmin deyilsinizsə, klinika özü uyğun həkimi seçəcək." group>
        <div className="chip-set">
          {SPECIALTIES.map((item) => (
            <button type="button" key={item.id} className="chip" aria-pressed={doctor.specialty === item.id} onClick={() => onChange({ ...doctor, specialty: item.id })}>
              {t(item.label)}
            </button>
          ))}
        </div>
      </Field>
    </div>
  );
}

// "Kim üçün?" — vətəndaş başqası üçün (qonşu, yoldan keçən, qohum) çağıra bilər.
// Onda xəstənin adı / yaşı soruşulur, ünvan öz yeri və ya başqa ünvan olur. Ailəyə bildiriş və tibbi məlumat getmir.
function ForWhom({ draft, onChange }) {
  const other = draft.forOther;
  const set = (patch) => onChange({ forOther: { ...other, ...patch } });
  return (
    <div className="for-whom">
      <Field label="Kim üçün çağırırsınız?" group>
        <div className="chip-set" role="radiogroup" aria-label={t('Kim üçün çağırırsınız?')}>
          <button type="button" role="radio" className="chip" aria-checked={!other} aria-pressed={!other} onClick={() => onChange({ forOther: null })}>
            <Icon name="user" size={14} /> {t('Özüm üçün')}
          </button>
          <button
            type="button"
            role="radio"
            className="chip"
            aria-checked={Boolean(other)}
            aria-pressed={Boolean(other)}
            onClick={() => onChange({ forOther: other ?? { name: '', age: '', gender: null, relation: 'passerby', place: null, placeMode: 'mine' } })}
          >
            <Icon name="users" size={14} /> {t('Başqası üçün')}
          </button>
        </div>
      </Field>
      {other && (
        <div className="other-box">
          <div className="form-two">
            <Field label="Xəstənin adı" hint="Bilmirsinizsə, boş saxlayın.">
              <input value={other.name} onChange={(event) => set({ name: event.target.value })} placeholder={t('Məsələn, Əli müəllim')} autoComplete="off" />
            </Field>
            <Field label="Təxmini yaşı">
              <input className="num" value={other.age} onChange={(event) => set({ age: event.target.value.replace(/\D/g, '').slice(0, 3) })} inputMode="numeric" placeholder="45" />
            </Field>
          </div>
          <Field label="Cinsi" group>
            <div className="chip-set">
              {GENDERS.map((item) => (
                <button key={item.value} type="button" className="chip" aria-pressed={other.gender === item.value} onClick={() => set({ gender: other.gender === item.value ? null : item.value })}>
                  {t(item.label)}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Sizin üçün kimdir?" group>
            <div className="chip-set">
              {Object.entries(RELATIONS).map(([key, label]) => (
                <button key={key} type="button" className="chip" aria-pressed={other.relation === key} onClick={() => set({ relation: key })}>
                  {t(label)}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Xəstə haradadır?" group>
            <div className="chip-set">
              <button type="button" className="chip" aria-pressed={other.placeMode === 'mine'} onClick={() => set({ placeMode: 'mine', place: null })}>
                <Icon name="location" size={14} /> {t('Mənim yanımdadır')}
              </button>
              <button type="button" className="chip" aria-pressed={other.placeMode === 'other'} onClick={() => set({ placeMode: 'other' })}>
                <Icon name="map" size={14} /> {t('Başqa ünvanda')}
              </button>
            </div>
          </Field>
          {other.placeMode === 'other' && (
            <>
              <AddressSearch value={other.place?.label ?? ''} onPick={(place) => set({ place })} label="Xəstənin ünvanı" />
              {!other.place && <small className="muted">{t('Ünvan seçilməsə, sizin yeriniz göndəriləcək və dispetçer ünvanı sizdən soruşacaq.')}</small>}
              <Field label="Ünvana əlavə (istəyə bağlı)" hint="Mənzil, mərtəbə, giriş. Ünvanı dəqiq bilmirsinizsə, bildiyinizi bura yazın — dispetçer görəcək.">
                <textarea rows={2} maxLength={300} value={other.addressNote ?? ''} onChange={(event) => set({ addressNote: event.target.value })} placeholder={t('Məsələn: 5 mərtəbəli binanın 2-ci girişi, 3-cü mərtəbə, aptekin yanı')} />
              </Field>
            </>
          )}
          <p className="other-note">
            <Icon name="shield" size={14} /> {t('Ailənizə bildiriş getməyəcək, tibbi məlumatınız paylaşılmayacaq. Statusu öz tətbiqinizdə izləyəcəksiniz.')}
          </p>
        </div>
      )}
    </div>
  );
}

// Çağırış pəncərəsi: əvvəl dövlət / özəl, sonra xidmət növü seçilir.
// Geri sayım ayarı söndürülübsə (default), çağırış yalnız "Göndər" basanda gedir.
export default function SosModal() {
  const { draft, location, hospitals, sending, closeSos, chooseProvider, chooseService, updateDraft, confirmSos } = useSos();
  const { profile } = useProfile();
  const { sosCountdown } = useSettings();
  const [autoSend, setAutoSend] = useState(sosCountdown); // "Dayandır" basılanda 0 olur
  const online = useOnline();
  const recorder = useVoiceRecorder();
  // Səs yazısı hələ gedirsə, göndərmədən əvvəl dayandırılır ki, qeyd itməsin.
  const send = async () => {
    const voice = recorder.recording ? await recorder.stop() : undefined;
    return confirmSos(voice ? { voice } : undefined);
  };
  // İnternet yoxdursa avtomatik göndərmə dayanır (çağırış serverə çatmayacaq).
  const { seconds, running } = useCountdown(online ? autoSend : 0, send);

  if (!draft) return null;

  const symptom = draft.symptom ?? symptoms.find((item) => item.id === draft.symptomId) ?? symptoms[0];
  const services = servicesFor(draft.provider);
  const service = findService(draft.provider, draft.service) ?? services[0];
  const providerHospitals = hospitals.filter((item) => item.type === draft.provider);
  const hospitalOptions = providerHospitals.map((item) => ({ value: item.id, label: item.short, hint: formatKm(item.distance) }));
  const mismatch = !service.urgent && (SEVERE_SYMPTOMS.includes(symptom.id) || Boolean(symptom.redFlag));
  const otherPlace = draft.forOther?.placeMode === 'other' ? draft.forOther.place : null;

  return (
    <Modal
      title={t('Kömək çağırın')}
      onClose={closeSos}
      wide
      footer={
        <div className="modal-actions sos-actions">
          <Button type="button" variant="secondary" icon="x" onClick={closeSos}>
            {t('Ləğv et')}</Button>
          <Button type="button" variant="danger" icon="phone" onClick={send} disabled={sending || !online}>
            {sending ? t('Göndərilir…') : t('Göndər')}
          </Button>
        </div>
      }
    >
      <div className="sos-modal">
        <p className="sos-symptom">
          <Icon name={symptom.icon} size={17} /> {' '}{t('Şikayət:')}{' '}<strong>{t(symptom.label)}</strong>
        </p>

        {!online && (
          <div className="sos-offline" role="alert">
            <Icon name="alert-circle" size={20} />
            <div className="grow">
              <strong>{t('İnternet yoxdur: çağırış göndərilə bilməz')}</strong>
              <p>{t('Dərhal təcili yardım xəttinə zəng edin.')}</p>
            </div>
            <div className="row">
              <a className="tel-chip" href="tel:103">103</a>
              <a className="tel-chip" href="tel:113">113</a>
            </div>
          </div>
        )}

        {running && (
          <div className="auto-send" role="timer" aria-live="polite">
            <strong className="num">{seconds}</strong>
            <span className="grow">{t('saniyəyə avtomatik göndəriləcək.')}</span>
            <Button type="button" size="sm" variant="secondary" onClick={() => setAutoSend(0)}>
              {t('Dayandır')}</Button>
          </div>
        )}

        <Tabs items={PROVIDER_TABS} value={draft.provider} onChange={chooseProvider} label="Dövlət və ya özəl" />

        <div className="service-list" role="radiogroup" aria-label={t('Xidmət növü')}>
          {services.map((item) => (
            <button type="button" key={item.id} role="radio" aria-checked={service.id === item.id} className="service-card" onClick={() => chooseService(item.id)}>
              <span className="service-icon">
                <Icon name={item.icon} size={20} />
              </span>
              <span className="grow">
                <strong>{t(item.label)}</strong>
                <small>{t(item.hint)}</small>
              </span>
              {item.price && <span className="service-price">{t(item.price)}</span>}
            </button>
          ))}
        </div>

        {mismatch && (
          <div className="sos-warning" role="alert">
            <Icon name="alert-circle" size={18} />
            <div className="grow">
              <strong>{t(symptom.label)} {' '}{t('təcili vəziyyət ola bilər')}</strong>
              <p>{t(service.label)} {' '}{t('təcili yardım deyil. Ambulans çağırmağınız tövsiyə olunur.')}</p>
            </div>
            <Button type="button" size="sm" variant="danger" onClick={() => chooseService('ambulance')}>
              {t('Ambulans seç')}</Button>
          </div>
        )}

        {service.id === 'doctor' && draft.doctor && <DoctorOptions doctor={draft.doctor} symptom={symptom} onChange={(doctor) => updateDraft({ doctor })} />}

        {draft.provider === 'private' && service.hospital && (
          <Field label="Klinika" hint="Ən yaxını avtomatik seçilib." group>
            <Select value={draft.hospitalId} onChange={(hospitalId) => updateDraft({ hospitalId })} options={hospitalOptions} label="Klinika" />
          </Field>
        )}

        <VoiceNoteInput
          recorder={recorder}
          label="Qeyd və ya səs (istəyə bağlı)"
          value={draft.note}
          onChange={(note) => updateDraft({ note })}
          voice={draft.voice}
          onVoice={(voice) => updateDraft({ voice })}
          placeholder="Məsələn: 3-cü mərtəbə, mənzil 12. Xəstə huşunu itirib."
        />

        <ForWhom draft={draft} onChange={updateDraft} />

        <div className="location-box">
          <Icon name="location" size={16} />
          <div>
            <strong>{otherPlace ? otherPlace.label : profile.shareLocation ? t(location.label) : t('Məkan paylaşılmır')}</strong>
            <span>
              {otherPlace
                ? t('Ekipaj bu ünvana göndəriləcək.')
                : profile.shareLocation
                ? location.error === 'denied'
                  ? t('Məkan icazəsi verilmədi, demo koordinat göndəriləcək.')
                  : t('Məkan yalnız ekipajın sizi tapması üçün göndərilir.')
                : t('Profildə məkan paylaşımını söndürmüsünüz. Ünvanı qeydə yazın.')}
            </span>
          </div>
        </div>

      </div>
    </Modal>
  );
}
