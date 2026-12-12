import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { t } from '../../core/i18n';
import './Select.css';

// Açılan seçim siyahısı (native <select> əvəzinə): öz oxu və öz seçim görünüşü ilə.
// options: [{ value, label, hint?, disabled? }]
export default function Select({ value, onChange, options, label, placeholder = 'Seçin', compact = false, align = 'start' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const selected = options.find((option) => option.value === value) ?? null;

  useEffect(() => {
    if (!open) return undefined;
    // Açılanda siyahı görünən sahəyə gətirilir və seçilmiş variant fokuslanır.
    const list = listRef.current;
    list.scrollIntoView({ block: 'nearest' });
    (list.querySelector('[aria-selected="true"]') ?? list.querySelector('[role="option"]:not(:disabled)'))?.focus({ preventScroll: true });

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const choose = (option) => {
    onChange(option.value);
    close();
  };

  const onListKeyDown = (event) => {
    const items = [...listRef.current.querySelectorAll('[role="option"]:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[Math.min(index + 1, items.length - 1)]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[Math.max(index - 1, 0)]?.focus();
    } else if (event.key === 'Escape') {
      // Modal içindədirsə, yalnız siyahı bağlanır (modal açıq qalır).
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className={`select ${compact ? 'select-compact' : ''}`} ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        className="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label ? `${t(label)}: ${t(selected?.label ?? placeholder)}` : undefined}
        onClick={() => setOpen(!open)}
      >
        <span className="select-value">{t(selected?.label ?? placeholder)}</span>
        <span className="select-arrow">
          <Icon name="chevron-down" size={15} />
        </span>
      </button>

      {open && (
        <div className={`select-list align-${align}`} role="listbox" aria-label={t(label)} ref={listRef} onKeyDown={onListKeyDown}>
          {options.map((option) => (
            <button
              type="button"
              key={option.value}
              role="option"
              className="select-option"
              aria-selected={option.value === value}
              disabled={option.disabled}
              onClick={() => choose(option)}
            >
              <span>{t(option.label)}</span>
              {option.hint && <small>{t(option.hint)}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
