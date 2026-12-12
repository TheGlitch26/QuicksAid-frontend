import Icon from './Icon';
import { formatDuration } from '../../core/utils/format';
import { t } from '../../core/i18n';
import '../styles/messaging.css';

// Qeyd sahəsi + sağda WhatsApp üslubunda mikrofon. Səs qeydi { url, seconds } kimi qaytarılır.
// SOS ekranında "Digər" seçiləndə və SOS pəncərəsinin altında eyni komponent işlənir.
// recorder valideyndən gəlir (useVoiceRecorder): göndərmədən əvvəl gedən yazını dayandıra bilsin deyə.
export default function VoiceNoteInput({ recorder, label, value, onChange, voice, onVoice, placeholder, rows = 2 }) {
  const toggle = async () => {
    if (recorder.recording) {
      onVoice(await recorder.stop());
    } else {
      onVoice(null);
      recorder.start();
    }
  };

  return (
    <div className="field voice-note">
      {label && <span>{t(label)}</span>}
      <div className="wa-input">
        <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder ? t(placeholder) : ''} aria-label={t(label || 'Qeyd')} />
        <button type="button" className={`wa-mic ${recorder.recording ? 'recording' : ''}`} onClick={toggle} aria-label={t(recorder.recording ? 'Səs yazısını dayandır' : 'Səs yaz')}>
          <Icon name={recorder.recording ? 'stop' : 'mic'} size={18} />
        </button>
      </div>
      {recorder.recording && (
        <span className="recording-bar" role="status">
          <i /> {t('Səs yazılır')} <span className="num">{formatDuration(recorder.seconds)}</span>
        </span>
      )}
      {voice && !recorder.recording && (
        <span className="voice-chip">
          <Icon name="check" size={14} /> {t('Səs qeydi:')} {formatDuration(voice.seconds)}
          <button type="button" onClick={() => onVoice(null)} aria-label={t('Səs qeydini sil')}>
            <Icon name="x" size={14} />
          </button>
        </span>
      )}
    </div>
  );
}
