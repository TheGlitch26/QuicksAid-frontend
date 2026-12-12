import Icon from './Icon';
import { t } from '../../core/i18n';
import './TimePicker.css';

const pad = (value) => String(value).padStart(2, '0');

// Saat seçimi: saat və dəqiqə yuxarı / aşağı oxla tənzimlənir (siyahı və düymə yoxdur).
// value və onChange "HH:MM" formatındadır.
export default function TimePicker({ value = '08:00', onChange, label = 'Saat', minuteStep = 1 }) {
  const [hour, minute] = value.split(':').map(Number);
  const set = (h, m) => onChange(`${pad((h + 24) % 24)}:${pad((m + 60) % 60)}`);

  const column = (digits, onUp, onDown, upLabel, downLabel) => (
    <div className="time-col">
      <button type="button" className="time-arrow" onClick={onUp} aria-label={upLabel}>
        <Icon name="chevron-up" size={20} />
      </button>
      <output className="time-digits num">{digits}</output>
      <button type="button" className="time-arrow" onClick={onDown} aria-label={downLabel}>
        <Icon name="chevron-down" size={20} />
      </button>
    </div>
  );

  return (
    <div className="time-stepper" role="group" aria-label={t(label)}>
      {column(pad(hour), () => set(hour + 1, minute), () => set(hour - 1, minute), t('Saatı artır'), t('Saatı azalt'))}
      <span className="time-colon" aria-hidden="true">:</span>
      {column(pad(minute), () => set(hour, minute + minuteStep), () => set(hour, minute - minuteStep), t('Dəqiqəni artır'), t('Dəqiqəni azalt'))}
    </div>
  );
}
