import { useState } from 'react';
import Icon from '../../components/Icon';
import MedicationForm from './MedicationForm';
import { Button, Empty, LoadError, Modal, SectionHeading, StatusPill } from '../../components/UI';
import { WEEKDAYS } from '../../../core/data/reference';
import { useMedications } from '../../../core/context/MedicationContext';
import { amountOf, formatAmount, mealLabel, timesOf } from '../../../core/utils/medSchedule';
import { formatDate } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import './Medications.css';

const CELL_LABEL = { taken: 'Qəbul edilib', partial: 'Qismən qəbul edilib', skipped: 'Ötürülüb', missed: 'Buraxılıb', pending: 'Gözləyir', off: 'Bu gün yoxdur' };
const CELL_ICON = { taken: 'check', partial: 'check', skipped: 'x', missed: 'alert-circle', pending: 'clock' };

// "09:00 (2 ədəd) · 21:00" — say 1-dən fərqlidirsə, mötərizədə göstərilir.
const timesText = (med) => timesOf(med).map((time) => (amountOf(med, time) === 1 ? time : `${time} (${t('{n} ədəd', { n: formatAmount(amountOf(med, time)) })})`)).join(' · ');
// "YYYY-MM-DD" yerli tarix kimi oxunsun (UTC yox), yoxsa saat qurşağına görə bir gün sürüşə bilər.
const dayLabel = (key) => formatDate(`${key}T00:00:00`);
// Bu günün dozası üçün say da yazılır: "2 ədəd × 500 mg, Yeməkdən əvvəl".
const doseLine = (med) => [med.amount != null ? `${t('{n} ədəd', { n: formatAmount(med.amount) })} × ${med.dose}` : med.dose, mealLabel(med.meal) && t(mealLabel(med.meal))].filter(Boolean).join(', ');

export default function Medications() {
  const { active, finished, endingTomorrow, days, week, today, adherence, takenCount, missedCount, nextDose, logIntake, addMedication, removeMedication, extendMedication, restartMedication, loadError, reload } =
    useMedications();
  const [showAdd, setShowAdd] = useState(false);
  // Silmək təsdiq tələb edir: təsadüfən basılsa, cədvəl və tarixçə itməsin.
  const [removing, setRemoving] = useState(null);
  const confirmRemove = async () => {
    await removeMedication(removing.id);
    setRemoving(null);
  };

  const save = async (data) => {
    const saved = await addMedication(data);
    if (saved) setShowAdd(false);
    return saved;
  };

  if (loadError) return <LoadError inline message={loadError} onRetry={reload} />;

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>{t('Dərmanlar')}</h1>
          <p>{t('Bu günün qəbullarını qeyd edin və son həftəni izləyin.')}</p>
        </div>
        <Button icon="plus" onClick={() => setShowAdd(true)}>
          {t('Dərman əlavə et')}
        </Button>
      </header>

      {/* Müalicənin son günündən bir gün əvvəl: həkim uzadıbsa, buradan uzadılır */}
      {endingTomorrow.map((med) => (
        <div key={med.id} className="card course-ending" role="status">
          <Icon name="calendar" size={20} />
          <div className="grow">
            <strong>{t('Sabah {name} müalicəsinin son günüdür', { name: med.name })}</strong>
            <small className="muted">{t('Həkim müddəti uzadıbsa, uzadın. Uzatmasanız, xatırlatmalar özü dayanacaq.')}</small>
          </div>
          <div className="row wrap">
            <Button size="sm" variant="secondary" onClick={() => extendMedication(med, 7)}>
              {t('7 gün uzat')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => extendMedication(med, 30)}>
              {t('1 ay uzat')}
            </Button>
          </div>
        </div>
      ))}

      <section className="med-summary">
        <div className="card adherence">
          <div className="ring" style={{ background: `conic-gradient(var(--green) ${adherence * 3.6}deg, var(--line) 0)` }}>
            <span className="num">{adherence}%</span>
          </div>
          <div>
            <strong>{t('Son 7 gündə qəbul')}</strong>
            <p className="muted small">{t('{taken} doza qəbul edilib, {missed} buraxılıb və ya ötürülüb.', { taken: takenCount, missed: missedCount })}</p>
          </div>
        </div>
        <div className="card next-dose">
          <span className="label">{t('Növbəti doza')}</span>
          {nextDose ? (
            <>
              <strong className="num">{nextDose.time}</strong>
              <span>
                {nextDose.name}, {doseLine(nextDose)}
              </span>
            </>
          ) : (
            <strong>{t('Bu gün üçün hamısı tamamdır')}</strong>
          )}
        </div>
      </section>

      <section>
        <SectionHeading title={t('Bu gün')} />
        {today.length === 0 ? (
          <div className="card">
            <Empty icon="pills" title={t('Bu gün dərman yoxdur')} body="Cədvələ görə bu gün qəbul nəzərdə tutulmayıb." />
          </div>
        ) : (
          <ul className="today-list">
            {today.map((dose) => (
              <li key={dose.key} className={`card today-item ${dose.status}`}>
                <span className="num today-time">{dose.time}</span>
                <div className="grow">
                  <strong>{dose.name}</strong>
                  <small className="muted">{doseLine(dose)}</small>
                  {dose.progress && <small className="course-chip">{t('Gün {day} / {total}', dose.progress)}</small>}
                </div>
                {dose.status === 'pending' ? (
                  <div className="row">
                    <Button size="sm" variant="soft" icon="check" onClick={() => logIntake(dose.medId, dose.time, 'taken')}>
                      {t('Qəbul etdim')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => logIntake(dose.medId, dose.time, 'skipped')}>
                      {t('Ötür')}
                    </Button>
                  </div>
                ) : (
                  <StatusPill tone={dose.status === 'taken' ? 'green' : 'amber'} icon={CELL_ICON[dose.status]}>
                    {t(CELL_LABEL[dose.status])}
                  </StatusPill>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionHeading title={t('Son 7 gün')} description="Hər xana bir günün bütün dozalarını göstərir." />
        <div className="card week-card">
          <div className="week-scroll">
            <table className="week-table">
              <thead>
                <tr>
                  <th scope="col">{t('Dərman')}</th>
                  {days.map((day) => (
                    <th scope="col" key={day.key}>
                      <span>{t(WEEKDAYS[day.weekday])}</span>
                      <small>{day.day}</small>
                    </th>
                  ))}
                  <th scope="col">
                    <span className="sr-only">{t('Sil')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {week.map(({ med, cells }) => (
                  <tr key={med.id}>
                    <th scope="row">
                      <strong>{med.name}</strong>
                      <small>
                        {timesText(med)}, {doseLine(med)}
                      </small>
                      <small className="course-line">{med.end ? t('{date} tarixinədək', { date: dayLabel(med.end) }) : t('Davamlı')}</small>
                    </th>
                    {cells.map((cell, index) => {
                      const label = cell.total > 1 ? `${t(CELL_LABEL[cell.status])}: ${cell.taken}/${cell.total}` : t(CELL_LABEL[cell.status]);
                      return (
                        <td key={days[index].key}>
                          <span className={`cell cell-${cell.status}`} title={label} aria-label={label}>
                            {cell.status === 'partial' ? <span className="cell-count num">{`${cell.taken}/${cell.total}`}</span> : CELL_ICON[cell.status] && <Icon name={CELL_ICON[cell.status]} size={14} />}
                          </span>
                        </td>
                      );
                    })}
                    <td>
                      <button className="icon-btn" onClick={() => setRemoving(med)} title={t('Dərmanı sil')} aria-label={t('{name} dərmanını sil', { name: med.name })}>
                        <Icon name="trash" size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Telefonda cədvəl yerinə kartlar: hər dərman ayrıca, 7 gün bir sətirdə, "Sil" yuxarıda görünür (sola çəkmək lazım deyil). */}
          <ul className="week-cards">
            {week.map(({ med, cells }) => (
              <li key={med.id} className="week-med">
                <div className="week-med-head">
                  <div className="grow">
                    <strong>{med.name}</strong>
                    <small>
                      {timesText(med)}, {doseLine(med)}
                    </small>
                    <small className="course-line">{med.end ? t('{date} tarixinədək', { date: dayLabel(med.end) }) : t('Davamlı')}</small>
                  </div>
                  <button className="icon-btn" onClick={() => setRemoving(med)} title={t('Dərmanı sil')} aria-label={t('{name} dərmanını sil', { name: med.name })}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
                <ol className="week-strip">
                  {cells.map((cell, index) => {
                    const label = cell.total > 1 ? `${t(CELL_LABEL[cell.status])}: ${cell.taken}/${cell.total}` : t(CELL_LABEL[cell.status]);
                    return (
                      <li key={days[index].key}>
                        <small>{t(WEEKDAYS[days[index].weekday])}</small>
                        <span className={`cell cell-${cell.status}`} title={label} aria-label={`${t(WEEKDAYS[days[index].weekday])} ${days[index].day}: ${label}`}>
                          {cell.status === 'partial' ? <span className="cell-count num">{`${cell.taken}/${cell.total}`}</span> : CELL_ICON[cell.status] && <Icon name={CELL_ICON[cell.status]} size={14} />}
                        </span>
                        <small className="num">{days[index].day}</small>
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ul>
          {active.length === 0 && <Empty icon="pills" title={t('Hələ dərman əlavə etməmisiniz')} body="İlk dərmanınızı əlavə edin, xatırlatmalar burada görünəcək." />}
          <ul className="legend">
            {['taken', 'partial', 'skipped', 'missed', 'pending'].map((key) => (
              <li key={key}>
                <span className={`cell cell-${key}`}>{key === 'partial' ? <span className="cell-count">½</span> : <Icon name={CELL_ICON[key]} size={12} />}</span>
                {t(CELL_LABEL[key])}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {finished.length > 0 && (
        <section>
          <SectionHeading title={t('Bitmiş')} description="Müddəti bitən dərmanlar. Xatırlatma göndərilmir." />
          <ul className="finished-list">
            {finished.map((med) => (
              <li key={med.id} className="card finished-item">
                <span className="finished-icon">
                  <Icon name="pills" size={18} />
                </span>
                <div className="grow">
                  <strong>{med.name}</strong>
                  <small className="muted">
                    {doseLine(med)} · {timesText(med)}
                  </small>
                  <small className="muted">{t('{from} – {to}', { from: dayLabel(med.start), to: dayLabel(med.end) })}</small>
                </div>
                <div className="row">
                  <Button size="sm" variant="secondary" icon="refresh" onClick={() => restartMedication(med)}>
                    {t('Yenidən başlat')}
                  </Button>
                  <button className="icon-btn" onClick={() => setRemoving(med)} title={t('Dərmanı sil')} aria-label={t('{name} dərmanını sil', { name: med.name })}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {removing && (
        <Modal
          title={t('Dərmanı silmək')}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setRemoving(null)}>
                {t('Ləğv et')}
              </Button>
              <Button variant="danger" icon="trash" onClick={confirmRemove}>
                {t('Bəli, sil')}
              </Button>
            </>
          }
        >
          <p className="remove-question">{t('«{name}» silinsin?', { name: removing.name })}</p>
          <p className="muted small">{t('Bu dərmanın xatırlatmaları dayanacaq və qəbul tarixçəsi siyahıdan silinəcək.')}</p>
        </Modal>
      )}

      {showAdd && (
        <Modal title={t('Yeni dərman')} onClose={() => setShowAdd(false)}>
          <MedicationForm onSubmit={save} />
        </Modal>
      )}
    </div>
  );
}
