import Icon from './Icon';
import { formatDuration } from '../../core/utils/format';
import { t } from '../../core/i18n';
import '../styles/messaging.css';

// Çağırış yazışmasındakı bir mesajın məzmunu: mətn və ya səs (istifadəçi ↔ ekipaj / dispetçer).
export default function CallMessage({ message }) {
  if (!message.voice) return <span>{message.text}</span>;
  return message.voice.url ? (
    <audio controls src={message.voice.url} aria-label={t('Səs mesajı ({time})', { time: formatDuration(message.voice.seconds) })} />
  ) : (
    <span className="attachment">
      <Icon name="mic" size={15} /> {t('Səs mesajı ({time})', { time: formatDuration(message.voice.seconds) })}
    </span>
  );
}
