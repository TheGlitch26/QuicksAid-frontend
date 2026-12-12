import { useState } from 'react';
import Icon from '../../components/Icon';
import GeoMap from '../../components/GeoMap';
import { Button, Empty, Modal } from '../../components/UI';
import { StatePill, StateSteps } from '../../components/CallState';
import { USER_POSITION, serviceOf, specialtyLabel } from '../../../core/data/reference';
import { stateInfo } from '../../../core/data/callStatus';
import { firstAidForSymptom } from '../../../core/data/firstAid';
import FirstAidArt from '../FirstAid/FirstAidArt';
import { useSos } from '../../../core/context/SosContext';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import { formatDuration, formatEta, formatTime } from '../../../core/utils/format';
import { FamilyStrip } from '../Home/HomeWidgets';
import CallMessage from '../../components/CallMessage';
import { useVoiceRecorder } from '../../../core/hooks/useVoiceRecorder';
import { t } from '../../../core/i18n';
import './Track.css';

// Xəritənin üstündəki böyük nişan: ekipaj gələnə qədər ETA, sonra statusun özü (rəngi status sistemindən).
function EtaBadge({ call, hospital }) {
  const info = stateInfo(call);
  if (['pending', 'accepted', 'on-way'].includes(call.status)) {
    return (
      <div className="track-eta" role="timer">
        <span className="num">{formatEta(call.eta)}</span>
        <small>{t('təxmini çatma')}</small>
      </div>
    );
  }
  const text = { arrived: 'Ekipaj çatdı', 'hosp-request': 'Xəstəxana seçilir', 'hosp-selected': 'Xəstəxana seçildi', transporting: 'Xəstəxanaya aparılır' }[call.status];
  return (
    <div className="track-eta is-state" style={{ background: `var(--${info.tone})` }} role="status">
      <Icon name={info.icon} size={22} />
      <small>{t(text ?? info.label)}</small>
      {hospital && ['hosp-selected', 'transporting'].includes(call.status) && <strong className="track-eta-place">{hospital.short}</strong>}
    </div>
  );
}

// Ekipaj və dispetçerlə yazışma: mətn və ya səs (WhatsApp kimi: mətn yoxdursa mikrofon, varsa göndər).
function MessagePanel({ call }) {
  const { sendCallMessage } = useSos();
  const recorder = useVoiceRecorder();
  const [text, setText] = useState('');

  const send = async (event) => {
    event.preventDefault();
    if (!text.trim()) return;
    const sent = await sendCallMessage(call.id, text.trim());
    if (sent) setText('');
  };

  const sendVoice = async () => {
    const voice = await recorder.stop();
    if (voice) await sendCallMessage(call.id, '', voice);
  };

  return (
    <div className="card-quiet stack-sm">
      {call.messages.length === 0 ? (
        <p className="muted small">{t('Ekipaja və dispetçerə yazın və ya səs göndərin: yolu izah edin, mərtəbə, giriş kodu, vəziyyətdəki dəyişiklik.')}</p>
      ) : (
        <ul className="mini-thread">
          {call.messages.slice(-6).map((message) => (
            <li key={message.id} className={message.from === 'user' ? 'mine' : ''}>
              <CallMessage message={message} />
              <small>
                {message.from === 'user' ? t('Siz') : t('Dispetçer')}, {formatTime(message.at)}
              </small>
            </li>
          ))}
        </ul>
      )}
      {recorder.recording ? (
        <div className="mini-composer">
          <button type="button" className="icon-btn" onClick={recorder.stop} aria-label={t('Səs yazısını ləğv et')}>
            <Icon name="trash" size={17} />
          </button>
          <span className="recording-bar grow" role="status">
            <i /> {t('Səs yazılır')} <span className="num">{formatDuration(recorder.seconds)}</span>
          </span>
          <button type="button" className="icon-btn send" onClick={sendVoice} aria-label={t('Səs mesajını göndər')}>
            <Icon name="send" size={17} />
          </button>
        </div>
      ) : (
        <form className="mini-composer" onSubmit={send}>
          <input className="input" value={text} onChange={(event) => setText(event.target.value)} placeholder={t('Ekipaja yazın')} aria-label={t('Ekipaja mesaj')} autoFocus />
          {text.trim() ? (
            <button className="icon-btn send" type="submit" aria-label={t('Göndər')}>
              <Icon name="send" size={17} />
            </button>
          ) : (
            <button className="icon-btn wa-mic" type="button" onClick={recorder.start} aria-label={t('Səs mesajı yaz')}>
              <Icon name="mic" size={17} />
            </button>
          )}
        </form>
      )}
    </div>
  );
}

// Aktiv çağırış: SOS göndərilən kimi bu ekran açılır. Yuxarıda xəritə və böyük ETA, altda ekipaj kartı.
export default function Track() {
  const { activeSos: call, hospitalById, ambulanceById, cancelCall } = useSos();
  const { navigate } = useNavigation();
  const [showChat, setShowChat] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (!call) {
    return (
      <div className="track-empty">
        <Empty icon="shield" title={t('Aktiv çağırış yoxdur')} body="Çağırış bağlanıb və ya hələ göndərilməyib." />
        <Button variant="accent" icon="home" onClick={() => navigate('home')}>
          {t('Ana səhifəyə qayıt')}
        </Button>
      </div>
    );
  }

  const service = serviceOf(call);
  const hospital = hospitalById(call.hospitalId);
  const unit = ambulanceById(call.ambulanceId);
  const canCancel = ['pending', 'accepted', 'on-way'].includes(call.status);
  const toHospital = ['hosp-selected', 'transporting'].includes(call.status) && hospital;
  const crewPhone = unit?.phone ?? '103';
  // Başqası üçün çağırışda xəstə başqa ünvanda ola bilər: xəritədə hadisə yeri göstərilir.
  const patientPoint = call.forOther && call.lat != null ? { lat: call.lat, lng: call.lng, x: call.x, y: call.y } : USER_POSITION;

  const confirmCancel = async () => {
    setCancelling(true);
    const cancelled = await cancelCall(call.id);
    setCancelling(false);
    if (!cancelled) setConfirming(false);
  };

  return (
    <div className="track-page" aria-live="polite">
      <div className="track-map">
        <GeoMap
          label="Ekipajın canlı yeri"
          points={[
            call.forOther
              ? { id: 'me', ...patientPoint, tone: 'call', icon: 'location', label: t('Hadisə yeri') }
              : { id: 'me', ...USER_POSITION, tone: 'user', label: t('Siz buradasınız') },
            ...(unit ? [{ ...unit, tone: 'ambulance', icon: service.icon, label: `${t(service.label)} ${unit.id}` }] : []),
            ...(toHospital ? [{ ...hospital, tone: hospital.type, icon: 'cross', label: hospital.short }] : []),
          ]}
          route={toHospital ? [patientPoint, hospital] : unit ? [unit, patientPoint] : null}
        />
        <EtaBadge call={call} hospital={hospital} />
      </div>

      <section className="track-sheet">
        <div className="row between wrap">
          <StatePill call={call} />
          <small className="muted">{formatTime(call.createdAt)}</small>
        </div>
        <h2>{t(call.symptom)}</h2>
        {call.forOther && (
          <p className="for-other-note">
            <Icon name="users" size={15} /> {t('Başqası üçün çağırış: {name}', { name: t(call.name) })}
            {call.location && <small className="muted block">{call.location}</small>}
          </p>
        )}

        <StateSteps call={call} />
        <FirstAidHint call={call} />
        {!call.forOther && (
          <p className="muted small family-note">
            <Icon name="users" size={14} /> {t('Təcili əlaqələriniz də bu mərhələləri öz tətbiqində görür.')}
          </p>
        )}

        <div className="crew-card">
          <span className="crew-icon">
            <Icon name={service.icon} size={24} />
          </span>
          <div className="grow">
            <strong>
              {t(service.label)} {call.ambulanceId}
            </strong>
            {call.status === 'pending' && <small className="muted">{t('Dispetçer çağırışınıza baxır, ekipaj təyin olunur.')}</small>}
            <small className="muted">
              {[unit?.type, unit?.crew].filter(Boolean).join(' · ')}
              {call.doctor ? ` · ${specialtyLabel(call.doctor.specialty)}` : ''}
            </small>
            {service.hospital && hospital && (
              <small className="muted">
                {t('Təyinat:')} {hospital.short}
              </small>
            )}
          </div>
        </div>
        <div className="crew-actions">
          <a className="btn btn-danger btn-md" href={`tel:${crewPhone.replace(/\s/g, '')}`}>
            <Icon name="phone" size={17} /> {t('Ekipaja zəng')}
          </a>
          <Button variant="secondary" icon="message" onClick={() => setShowChat(!showChat)} aria-expanded={showChat}>
            {t('Mesaj')}
            {call.messages.length > 0 && <span className="count-badge">{call.messages.length}</span>}
          </Button>
        </div>
        <p className="muted small">{t('Ekipaj ünvanı tapa bilmirsə, birbaşa zəng edib yolu izah edin.')}</p>

        {showChat && <MessagePanel call={call} />}

        {!call.forOther && <FamilyStrip call={call} />}

        <div className="card-quiet row">
          <Icon name="location" size={16} />
          <span className="grow small">{t(call.location)}</span>
        </div>
        {call.voice && (
          <p className="voice-chip">
            <Icon name="mic" size={14} /> {t('Səs qeydiniz göndərildi:')} {formatDuration(call.voice.seconds)}
          </p>
        )}

        <div className="track-footer">
          <a className="btn btn-ghost btn-md" href="tel:103">
            <Icon name="phone" size={16} /> {t('103-ə zəng et')}
          </a>
          {canCancel && (
            <Button variant="ghost" icon="x" className="cancel-call" onClick={() => setConfirming(true)}>
              {t('Çağırışı ləğv et')}
            </Button>
          )}
        </div>
      </section>

      {confirming && (
        <Modal title={t('Çağırışı ləğv edək?')} onClose={() => setConfirming(false)}>
          <div className="stack-sm">
            <p>{t('Ekipaj geri çağırılacaq və dispetçerə xəbər veriləcək. Vəziyyət hələ də ciddidirsə, ləğv etməyin.')}</p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t('Xeyr, davam etsin')}
              </Button>
              <Button variant="danger" onClick={confirmCancel} disabled={cancelling}>
                {cancelling ? t('Ləğv edilir…') : t('Bəli, ləğv et')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// "Ekipaj gələnə qədər nə etməli": seçilmiş simptoma uyğun ilk yardım kartı (yoxdursa, bütün kartlar).
function FirstAidHint({ call }) {
  const { navigate } = useNavigation();
  const card = firstAidForSymptom(call.symptomId);
  if (call.status === 'closed') return null;
  return (
    <button className="card fa-inline" onClick={() => navigate('firstaid', card ? { card: card.id } : null)}>
      {card ? <FirstAidArt id={card.id} /> : <Icon name="firstaid" size={28} />}
      <span className="grow">
        <small>{t('Ekipaj gələnə qədər nə etməli')}</small>
        <strong>{card ? t(card.title) : t('İlk yardım təlimatları')}</strong>
      </span>
      <Icon name="chevron" size={16} />
    </button>
  );
}
