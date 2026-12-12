import { useState } from 'react';
import TimePicker from '../../components/TimePicker';
import { Button, Field } from '../../components/UI';
import { WEEKDAYS } from '../../../core/data/reference';
import Icon from '../../components/Icon';
import { DEFAULT_TIMES, DURATION_OPTIONS, MAX_AMOUNT, MAX_TIMES, MEAL_OPTIONS, MIN_AMOUNT, addDays, formatAmount } from '../../../core/utils/medSchedule';
import { isValid, rules, validate } from '../../../core/utils/validation';
import { dateKey } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // bazar ertəsindən başlayır
const COUNTS = Array.from({ length: MAX_TIMES }, (_, index) => index + 1);
const SCHEMA = {
  name: [rules.required('Dərmanın adını yazın.')],
  dose: [rules.required('Dozanı yazın.')],
  days: [rules.oneOrMore('Ən azı bir gün seçin.')],
};
const emptyForm = () => ({ name: '', dose: '', times: [...DEFAULT_TIMES[1]], amounts: [1], meal: 'any', days: [0, 1, 2, 3, 4, 5, 6], duration: null, start: dateKey(), end: '' });

// Yeni dərman: gündə neçə dəfə → hər qəbulun saatı (istifadəçi özü qoyur), yeməklə əlaqə, günlər və müalicə müddəti.
export default function MedicationForm({ onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  // Say dəyişəndə istifadəçinin artıq qoyduğu saatlar qalır, çatmayanlar təklif olunan saatla doldurulur.
  const setCount = (count) =>
    set({
      times: Array.from({ length: count }, (_, index) => form.times[index] ?? DEFAULT_TIMES[count][index]),
      amounts: Array.from({ length: count }, (_, index) => form.amounts[index] ?? 1),
    });
  // Bir qəbulda neçə ədəd: ½ addımla (yarım tablet də olur).
  const stepAmount = (index, delta) =>
    set({ amounts: form.amounts.map((item, at) => (at === index ? Math.min(MAX_AMOUNT, Math.max(MIN_AMOUNT, item + delta)) : item)) });
  const setTime = (index, time) => set({ times: form.times.map((item, at) => (at === index ? time : item)) });
  const toggleDay = (day) => set({ days: form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day] });

  const submit = async (event) => {
    event.preventDefault();
    const found = validate(form, SCHEMA);
    if (new Set(form.times).size !== form.times.length) found.times = { text: 'Eyni saat iki dəfə seçilib. Saatları fərqli edin.' };
    if (form.duration === 'custom') {
      if (!form.end) found.end = { text: 'Bitmə tarixini seçin.' };
      else if (form.end < form.start) found.end = { text: 'Bitmə tarixi başlamadan əvvəl ola bilməz.' };
    }
    setErrors(found);
    if (!isValid(found)) return;
    const end = form.duration === 'custom' ? form.end : typeof form.duration === 'number' ? addDays(form.start, form.duration - 1) : null;
    // Saat ↔ say cütləri saxlanılır: { "08:00": 2 } (1 olanlar yazılmır).
    const amounts = Object.fromEntries(form.times.map((time, index) => [time, form.amounts[index]]).filter(([, amount]) => amount !== 1));
    const saved = await onSubmit({ name: form.name.trim(), dose: form.dose.trim(), times: [...form.times].sort(), amounts, meal: form.meal, days: form.days, start: form.start, end });
    if (saved) {
      setForm(emptyForm());
      setErrors({});
    }
  };

  return (
    <form className="form-stack med-form" onSubmit={submit} noValidate>
      <Field label="Dərmanın adı" error={errors.name}>
        <input value={form.name} onChange={(event) => set({ name: event.target.value })} placeholder={t('Məsələn, Vitamin D')} />
      </Field>
      <Field label="Doza (bir ədəd)" error={errors.dose}>
        <input value={form.dose} onChange={(event) => set({ dose: event.target.value })} placeholder={t('Məsələn, 500 mg')} />
      </Field>

      <Field label="Gündə neçə dəfə?" group>
        <div className="chip-set count-chips" role="radiogroup" aria-label={t('Gündə neçə dəfə?')}>
          {COUNTS.map((count) => (
            <button type="button" key={count} role="radio" aria-checked={form.times.length === count} className="chip" aria-pressed={form.times.length === count} onClick={() => setCount(count)}>
              {count}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Qəbul saatları və sayı" hint="Saatları öz qaydanıza görə qoyun. Bir qəbulda neçə ədəd (tablet, kapsul, damcı) içdiyinizi də seçin." error={errors.times} group>
        <div className="time-grid">
          {form.times.map((time, index) => (
            <div key={index} className="time-slot">
              <small>{t('Qəbul {n}', { n: index + 1 })}</small>
              <TimePicker value={time} onChange={(value) => setTime(index, value)} label={t('Qəbul {n}', { n: index + 1 })} />
              <div className="amount-stepper" role="group" aria-label={t('Qəbul {n}: neçə ədəd', { n: index + 1 })}>
                <button type="button" onClick={() => stepAmount(index, -0.5)} disabled={form.amounts[index] <= MIN_AMOUNT} aria-label={t('Azalt')}>
                  <Icon name="minus" size={16} />
                </button>
                <output className="num">{t('{n} ədəd', { n: formatAmount(form.amounts[index]) })}</output>
                <button type="button" onClick={() => stepAmount(index, 0.5)} disabled={form.amounts[index] >= MAX_AMOUNT} aria-label={t('Artır')}>
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Field>

      <Field label="Yeməklə əlaqə" group>
        <div className="chip-set">
          {MEAL_OPTIONS.map((option) => (
            <button type="button" key={option.value} className="chip" aria-pressed={form.meal === option.value} onClick={() => set({ meal: option.value })}>
              {t(option.label)}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Hansı günlər?" error={errors.days} group>
        <div className="chip-set">
          {WEEK_ORDER.map((day) => (
            <button type="button" key={day} className="chip" aria-pressed={form.days.includes(day)} onClick={() => toggleDay(day)}>
              {t(WEEKDAYS[day])}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Nə qədər müddət?" hint="Müddət bitəndə xatırlatmalar özü dayanır." error={errors.end} group>
        <div className="chip-set">
          {DURATION_OPTIONS.map((option) => (
            <button type="button" key={String(option.value)} className="chip" aria-pressed={form.duration === option.value} onClick={() => set({ duration: option.value })}>
              {t(option.label)}
            </button>
          ))}
        </div>
        {form.duration === 'custom' && (
          <div className="form-two date-range">
            <label className="field">
              <span>{t('Başlama')}</span>
              <input type="date" value={form.start} onChange={(event) => set({ start: event.target.value })} />
            </label>
            <label className="field">
              <span>{t('Bitmə')}</span>
              <input type="date" value={form.end} min={form.start} onChange={(event) => set({ end: event.target.value })} />
            </label>
          </div>
        )}
      </Field>

      <Button type="submit" icon="plus" block>
        {t('Dərmanı əlavə et')}
      </Button>
    </form>
  );
}
