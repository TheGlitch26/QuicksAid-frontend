import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { initials } from '../../core/utils/format';
import { t } from '../../core/i18n';

// Ortaq komponentlər mətn proplarını özləri tərcümə edir (t), ona görə ekranlarda Azərbaycan dilində yazmaq kifayətdir.
const tr = (value) => (typeof value === 'string' ? t(value) : value);

export function Button({ children, variant = 'primary', size = 'md', icon, block = false, className = '', ...props }) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, block ? 'btn-block' : '', className].filter(Boolean).join(' ');
  return (
    <button className={classes} {...props}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {tr(children)}
    </button>
  );
}

export function StatusPill({ children, tone = 'neutral', icon }) {
  return (
    <span className={`pill pill-${tone}`}>
      {icon && <Icon name={icon} size={13} />}
      {tr(children)}
    </span>
  );
}

export function SectionHeading({ title, description, action }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{tr(title)}</h2>
        {description && <p>{tr(description)}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, tone = 'blue', icon = 'pulse' }) {
  return (
    <div className={`stat stat-${tone}`}>
      <div className="stat-icon">
        <Icon name={icon} size={18} />
      </div>
      <div>
        <strong>{value}</strong>
        <span>{tr(label)}</span>
      </div>
    </div>
  );
}

export function Tabs({ items, value, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={tr(label)}>
      {items.map((item) => (
        <button
          type="button"
          key={item.key}
          role="tab"
          aria-selected={value === item.key}
          onClick={() => onChange(item.key)}
          disabled={item.locked}
          className={[item.locked && 'is-locked', item.className].filter(Boolean).join(' ') || undefined}
          title={item.locked ? tr(item.lockedHint ?? 'Bu bölmə sizə açıq deyil') : undefined}
        >
          {item.locked ? <Icon name="lock" size={14} /> : item.icon && <Icon name={item.icon} size={15} />}
          {tr(item.label)}
          {item.count != null && <span className="count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

// Sahə xətasının mətni: { text, params } (core/utils/validation) və ya sadə sətir.
export const errorText = (error) => (error ? t(error.text ?? error, error.params) : null);

// group: içində native input olmayan sahələr üçün (Select, TimePicker, çiplər) — <label> əvəzinə <div> render edir.
// error: yoxlama xətası; sahənin altında qırmızı yazı ilə göstərilir.
export function Field({ label, hint, error, group = false, children }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={`field ${error ? 'has-error' : ''}`} role={group ? 'group' : undefined} aria-label={group ? tr(label) : undefined}>
      <span>{tr(label)}</span>
      {children}
      {error ? (
        <small className="field-error" role="alert">
          <Icon name="alert-circle" size={13} /> {errorText(error)}
        </small>
      ) : (
        hint && <small>{tr(hint)}</small>
      )}
    </Tag>
  );
}

export function Toggle({ on, onChange, label }) {
  return (
    <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={tr(label)} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

// src verilibsə şəkil, yoxdursa ad-soyadın baş hərfləri.
export function Avatar({ name, size = 'md', tone = 'accent', src = null }) {
  return <span className={`avatar avatar-${size} avatar-${tone} ${src ? 'has-photo' : ''}`}>{src ? <img src={src} alt="" /> : initials(name)}</span>;
}

export function Empty({ icon = 'shield', title, body, action }) {
  return (
    <div className="empty">
      <Icon name={icon} size={26} />
      <h3>{tr(title)}</h3>
      {body && <p>{tr(body)}</p>}
      {action}
    </div>
  );
}

// Məlumat yüklənmədikdə: səbəb və "Yenidən cəhd et" düyməsi.
export function LoadError({ message, onRetry, inline = false }) {
  return (
    <div className={`load-error ${inline ? 'card' : 'splash'}`} role="alert">
      <span className="load-error-icon">
        <Icon name="alert-circle" size={24} />
      </span>
      <h3>{t('Məlumat yüklənmədi')}</h3>
      <p className="muted">{tr(message) || t('Bağlantını yoxlayıb yenidən cəhd edin.')}</p>
      {onRetry && (
        <Button variant="accent" icon="history" onClick={onRetry}>
          {t('Yenidən cəhd et')}</Button>
      )}
    </div>
  );
}

// inline: tam ekran əvəzinə bölmənin içində göstərilir.
export function Splash({ label = 'Yüklənir…', inline = false }) {
  return (
    <div className={`splash ${inline ? 'splash-inline' : ''}`} role="status">
      <span className="brand-mark">+</span>
      <div className="spinner" />
      <span>{tr(label)}</span>
    </div>
  );
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

// footer: həmişə görünən alt hissə (məsələn, Göndər / Ləğv et). Yalnız orta hissə sürüşür.
// Əlçatanlıq: açılanda fokus modalın içinə keçir, Tab modaldan çıxmır, bağlananda fokus əvvəlki yerə qayıdır.
// wide: true → 640px; wide: 'xl' → böyük pəncərə (məs. ekipaj seçimi xəritəsi, müdirin çağırış kartı).
// Pəncərə açıq olanda arxadakı səhifə sürüşməsin (telefonda siyahını sürüşdürəndə arxa plan hərəkət edirdi).
// Bir neçə pəncərə üst-üstə açıla bilər, ona görə sayğacla: sonuncu bağlananda kilid açılır.
let scrollLocks = 0;
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const root = document.documentElement;
    if (scrollLocks === 0) {
      root.dataset.scrollY = String(window.scrollY);
      root.classList.add('scroll-locked');
    }
    scrollLocks += 1;
    return () => {
      scrollLocks -= 1;
      if (scrollLocks > 0) return;
      root.classList.remove('scroll-locked');
      window.scrollTo(0, Number(root.dataset.scrollY || 0));
    };
  }, [active]);
}

export function Modal({ title, onClose, children, wide = false, footer }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useScrollLock();

  useEffect(() => {
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    const first = dialog.querySelector('.modal-body ' + FOCUSABLE) ?? dialog.querySelector(FOCUSABLE);
    first?.focus({ preventScroll: true });

    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll(FOCUSABLE)].filter((item) => item.offsetParent !== null);
      if (!items.length) return;
      const [head, tail] = [items[0], items[items.length - 1]];
      if (event.shiftKey && document.activeElement === head) {
        event.preventDefault();
        tail.focus();
      } else if (!event.shiftKey && document.activeElement === tail) {
        event.preventDefault();
        head.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''} ${wide === 'xl' ? 'modal-xl' : ''}`} role="dialog" aria-modal="true" aria-label={tr(title)} ref={dialogRef}>
        <div className="modal-head">
          <h2>{tr(title)}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('Bağla')}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

// Şifrə sahəsi: sağda mavi göz ikonu ilə göstər / gizlət.
export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-input">
      <input {...props} type={show ? 'text' : 'password'} />
      <button type="button" className="eye-btn" onClick={() => setShow(!show)} aria-pressed={show} aria-label={t(show ? 'Şifrəni gizlət' : 'Şifrəni göstər')}>
        <Icon name={show ? 'eye-off' : 'eye'} size={18} />
      </button>
    </div>
  );
}
