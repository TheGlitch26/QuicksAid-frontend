import Icon from './Icon';
import { CALL_STATES, citizenSteps, deskStateInfo, stateInfo } from '../../core/data/callStatus';
import { t } from '../../core/i18n';

// Vahid status nişanları: dispetçer paneli, vətəndaş və ailə ekranı eyni komponenti işlədir.
// desk: dispetçer görünüşü — yolda / yerində / aparılır əvəzinə "İcrada" (core/data/callStatus.js → deskStateInfo).
const toneVar = (tone) => `var(--${tone})`;
const infoOf = (call, state, desk) => {
  const source = state ? { status: state } : call;
  if (desk) return deskStateInfo(source);
  return state ? CALL_STATES[state] : stateInfo(call);
};

export function StatePill({ call, state, desk = false }) {
  const info = infoOf(call, state, desk);
  return (
    <span className={`pill pill-${info.tone} state-pill`}>
      <span className={`st-dot ${info.tone}`} aria-hidden="true" />
      {t(info.label)}
    </span>
  );
}

export function StateDot({ call, state, desk = false }) {
  const info = infoOf(call, state, desk);
  return <span className={`st-dot ${info.tone}`} title={t(info.label)} aria-hidden="true" />;
}

// compact: yalnız rəngli zolaqlar (ailə kartı, ana səhifə banneri).
export function StateSteps({ call, compact = false }) {
  const steps = citizenSteps(call);
  return (
    <ol className={`state-steps ${compact ? 'compact' : ''}`} aria-label={t('Çağırışın mərhələləri')}>
      {steps.map((step) => (
        <li
          key={step.key}
          className={step.done ? 'done' : step.current ? 'current' : ''}
          style={{ '--tone': toneVar(step.tone) }}
          aria-current={step.current ? 'step' : undefined}
          title={compact ? t(step.label) : undefined}
        >
          {!compact && <span className="step-mark">{(step.done || step.current) && <Icon name={step.done ? 'check' : step.icon} size={11} />}</span>}
          {compact ? <span className="sr-only">{t(step.label)}</span> : t(step.label)}
        </li>
      ))}
    </ol>
  );
}

// Çağırışın dərəcəsi: QIRMIZI (bayraq) və ya SADƏ. Bal / prioritet yoxdur.
// size: 'xs' | 'md' (default) | 'lg'.
export function LevelBadge({ call, redFlag = call?.redFlag, size = 'md' }) {
  const label = t(redFlag ? 'Qırmızı' : 'Sadə');
  return (
    <span className={`lvl lvl-${redFlag ? 'red' : 'simple'} lvl-${size}`} role="img" aria-label={label} title={label}>
      <Icon name={redFlag ? 'flag' : 'aid'} size={size === 'lg' ? 26 : size === 'xs' ? 11 : 16} />
    </span>
  );
}
