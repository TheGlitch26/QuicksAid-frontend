import { useState } from 'react';
import Icon from '../../components/Icon';
import { Modal } from '../../components/UI';
import VoiceNoteInput from '../../components/VoiceNoteInput';
import useMediaQuery from '../../hooks/useMediaQuery';
import { symptoms as BUILT_IN } from '../../../core/data/reference';
import { useReasons } from '../../../core/hooks/useReasons';
import { useSos } from '../../../core/context/SosContext';
import { useVoiceRecorder } from '../../../core/hooks/useVoiceRecorder';
import { t } from '../../../core/i18n';
import '../../styles/messaging.css';

const OTHER = 'other';
const BUILT_IN_OTHER = BUILT_IN.find((item) => item.id === OTHER);

// SOS-dan əvvəlki hissə. Mobil 5, veb 10 kart göstərilir; bunların biri həmişə "Digər"dir.
// Qalan şikayətlər "Digər seçimlər" siyahısında axtarışla tapılır.
// Qeyd və səs yalnız "Digər" seçiləndə açılır.
// Siyahını müdir idarə edir ("Vətəndaş tətbiqində" işarəli növlər). Server cavab verənə qədər və ya xəta olsa
// sabit siyahı göstərilir — SOS heç vaxt siyahını gözləmir.
export default function SosComposer() {
  const catalog = useReasons({ citizenOnly: true });
  const symptoms = catalog.reasons.length ? catalog.reasons : BUILT_IN;
  const OTHER_SYMPTOM = symptoms.find((item) => item.id === OTHER) ?? BUILT_IN_OTHER;
  const MAIN_SYMPTOMS = symptoms.filter((item) => item.id !== OTHER);
  const { openSos } = useSos();
  const recorder = useVoiceRecorder();
  const narrow = useMediaQuery('(max-width: 640px)');
  const [symptomId, setSymptomId] = useState('chest');
  const [note, setNote] = useState('');
  const [voice, setVoice] = useState(null);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState('');

  const cards = MAIN_SYMPTOMS.slice(0, (narrow ? 5 : 10) - 1);
  const isOther = symptomId === OTHER;
  const selected = symptoms.find((item) => item.id === symptomId) ?? OTHER_SYMPTOM;
  const selectedInCards = isOther || cards.some((item) => item.id === symptomId);
  const needle = search.trim().toLowerCase();
  const matches = symptoms.filter((item) => !needle || t(item.label).toLowerCase().includes(needle));

  // SOS basılanda yazı hələ gedirsə, əvvəlcə dayandırılır. Qeyd və səs yalnız "Digər"də göndərilir.
  const startSos = async () => {
    const recorded = recorder.recording ? await recorder.stop() : voice;
    setVoice(recorded);
    const chosen = symptoms.find((item) => item.id === symptomId) ?? OTHER_SYMPTOM;
    openSos({ symptomId: chosen.id, symptom: { id: chosen.id, label: chosen.label, icon: chosen.icon, redFlag: Boolean(chosen.redFlag) }, note: isOther ? note : '', voice: isOther ? recorded : null });
  };

  const chip = (symptom) => (
    <button key={symptom.id} className="symptom-chip" aria-pressed={symptomId === symptom.id} onClick={() => setSymptomId(symptom.id)}>
      <Icon name={symptom.icon || 'aid'} size={18} />
      {t(symptom.label)}
    </button>
  );

  const pick = (id) => {
    setSymptomId(id);
    setPicking(false);
    setSearch('');
  };

  return (
    <section className="card sos-hero">
      <div className="sos-hero-copy">
        <div className="stack-sm">
          <h2>{t('Təcili yardım lazımdır?')}</h2>
          <p className="muted">{t('Nə baş verdiyini seçin və SOS düyməsinə basın. Növbəti addımda xidmət növünü seçib çağırışı göndərəcəksiniz.')}</p>
        </div>

        <div className="symptom-grid" role="group" aria-label={t('Şikayət')}>
          {cards.map(chip)}
          {chip(OTHER_SYMPTOM)}
        </div>

        <button type="button" className="more-options" onClick={() => setPicking(true)}>
          <Icon name="search" size={17} />
          <span className="grow">
            {t('Digər seçimlər')}
            {!selectedInCards && <small> · {t(selected.label)}</small>}
          </span>
          <Icon name="chevron" size={16} />
        </button>

        {isOther && (
          <div className="sos-note">
            <VoiceNoteInput
              recorder={recorder}
              label="Qeyd və ya səs (istəyə bağlı)"
              value={note}
              onChange={setNote}
              voice={voice}
              onVoice={setVoice}
              placeholder="Siyahıda olmayan vəziyyəti yazın: məsələn, huşunu itirib, zəhərlənmə, hamiləlik"
            />
          </div>
        )}
      </div>

      <div className="sos-stage">
        <span className="sos-halo halo-outer" aria-hidden="true" />
        <span className="sos-halo halo-inner" aria-hidden="true" />
        <button className="sos-button" onClick={startSos} aria-label={t('SOS: kömək çağır')}>
          <strong>{t('SOS')}</strong>
          <small>{t('Kömək çağır')}</small>
        </button>
      </div>

      {picking && (
        <Modal title={t('Digər seçimlər')} onClose={() => setPicking(false)}>
          <div className="stack-sm">
            <label className="chat-search symptom-search">
              <Icon name="search" size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('Şikayət axtar')} aria-label={t('Şikayət axtar')} autoFocus />
            </label>
            <div className="symptom-list">
              {matches.map((item) => (
                <button key={item.id} type="button" className="symptom-option" aria-pressed={symptomId === item.id} onClick={() => pick(item.id)}>
                  <Icon name={item.icon || 'aid'} size={18} />
                  {t(item.label)}
                </button>
              ))}
              {matches.length === 0 && <p className="muted">{t('Heç nə tapılmadı')}</p>}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
