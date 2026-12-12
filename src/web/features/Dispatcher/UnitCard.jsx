import Icon from '../../components/Icon';
import { Button, StatusPill } from '../../components/UI';
import { StatePill } from '../../components/CallState';
import { PROVIDER_LABELS, serviceOf, vehicleColor } from '../../../core/data/reference';
import { distanceKm, etaMinutes } from '../../../core/utils/geo';
import { t } from '../../../core/i18n';

// Ekipaj kartı: xəritədə nəqliyyata basanda açılır (müdir və dispetçer). incident — hadisə (məsafə üçün).
// onContinue verilibsə (dispetçerin "Xəritədə seç" ekranı), "Davam et" düyməsi görünür: ekipaj hələ göndərilmir,
// dispetçer hadisə səhifəsinə qayıdıb orada təsdiqləyir. desk — dispetçer görünüşündə status "İcrada" kimi.
export default function UnitCard({ unit, incident = null, onContinue, assigned = false, onOpenCall, desk = false }) {
  if (!unit) return null;
  const service = serviceOf(unit);
  const km = incident ? distanceKm(unit, incident) : null;
  const busy = Boolean(unit.activeCall) && !assigned;
  return (
    <section className="card unit-card" style={{ '--pin': vehicleColor(unit.service) }}>
      <header className="row">
        <span className={`unit-badge shape-${unit.provider}`}>
          <Icon name={service.icon} size={18} />
        </span>
        <div className="grow">
          <strong className="num">{unit.id}</strong>
          <small className="muted block">
            {t(service.label)} · {t(PROVIDER_LABELS[unit.provider])}
          </small>
        </div>
        {unit.status !== 'available' ? (
          <StatusPill>{t('Texniki baxışda')}</StatusPill>
        ) : unit.activeCall ? (
          <StatePill state={unit.activeCall.status} desk={desk} />
        ) : (
          <span className="pill pill-st-green">
            <span className="st-dot st-green" /> {t('Boş')}
          </span>
        )}
      </header>
      <dl className="unit-facts">
        {unit.type && (
          <div>
            <dt>{t('Briqada')}</dt>
            <dd>{t(unit.type)}</dd>
          </div>
        )}
        {unit.crew && (
          <div>
            <dt>{t('Tərkib')}</dt>
            <dd>{t(unit.crew)}</dd>
          </div>
        )}
        {unit.phone && (
          <div>
            <dt>{t('Telefon')}</dt>
            <dd className="num">{unit.phone}</dd>
          </div>
        )}
        {unit.activeCall && (
          <div>
            <dt>{t('Çağırış')}</dt>
            <dd>
              {onOpenCall ? (
                <button className="btn-link num" onClick={() => onOpenCall(unit.activeCall.id)}>
                  {unit.activeCall.protocol}
                </button>
              ) : (
                <span className="num">{unit.activeCall.protocol}</span>
              )}
            </dd>
          </div>
        )}
        {km != null && (
          <div>
            <dt>{t('Hadisəyə məsafə')}</dt>
            <dd className="num">{t('{km} km, təxminən {n} dəq', { km, n: etaMinutes(km) })}</dd>
          </div>
        )}
      </dl>
      {onContinue && unit.status === 'available' && (
        <>
          {assigned && (
            <p className="assigned-note">
              <Icon name="check" size={15} /> {t('Bu ekipaj təyin edilib')}
            </p>
          )}
          <Button variant="accent" icon="arrow" block disabled={busy} onClick={() => onContinue(unit.id)}>
            {busy ? t('Ekipaj başqa çağırışdadır') : t('Davam et')}
          </Button>
        </>
      )}
    </section>
  );
}
