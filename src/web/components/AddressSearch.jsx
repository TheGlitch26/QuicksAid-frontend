import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import { api } from '../../core/services/api';
import { t } from '../../core/i18n';

const KIND_ICON = { street: 'location', place: 'target', district: 'map' };
const KIND_LABEL = { street: 'Küçə', place: 'Yer', district: 'Rayon' };

// Ünvan axtarışı (xəritə proqramlarındakı kimi): yazdıqca küçə, ev nömrəsi, metro, meydan və rayonlar təklif olunur.
// value — başlanğıc mətn (məs. xəstənin yazılmış ünvanı), onPick(place) — nəticə seçiləndə:
// { label, street, building, districtId, district, lat, lng, x, y, kind }.
export default function AddressSearch({ value = '', onPick, label = 'Ünvan axtar', placeholder = 'Küçə, ev nömrəsi, metro və ya rayon', autoFocus = false, className = '' }) {
  const [text, setText] = useState(value);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const boxRef = useRef(null);
  const typed = useRef(false);

  useEffect(() => {
    setText(value);
    typed.current = false;
  }, [value]);

  useEffect(() => {
    if (!typed.current) return undefined;
    const query = text.trim();
    if (query.length < 2) {
      setResults([]);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .searchAddress(query)
        .then((list) => {
          if (!alive) return;
          setResults(list);
          setActive(0);
          setOpen(true);
        })
        .catch(() => alive && setResults([]))
        .finally(() => alive && setLoading(false));
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [text]);

  // Kənara basanda siyahı bağlanır.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (!boxRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const pick = (place) => {
    setText(place.district && place.kind !== 'district' ? `${place.label}, ${place.district}` : place.label);
    typed.current = false;
    setOpen(false);
    onPick?.(place);
  };

  const onKeyDown = (event) => {
    if (!open || !results.length) {
      if (event.key === 'ArrowDown' && results.length) setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(results[active]);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  };

  const showEmpty = open && typed.current && !loading && text.trim().length >= 2 && results.length === 0;

  return (
    <div className={`address-search ${className}`} ref={boxRef}>
      <label className="search-box">
        <Icon name="search" size={16} />
        <input
          value={text}
          onChange={(event) => {
            typed.current = true;
            setText(event.target.value);
          }}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t(placeholder)}
          aria-label={t(label)}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoFocus={autoFocus}
          autoComplete="off"
        />
        {text && (
          <button
            type="button"
            className="search-clear"
            onClick={() => {
              typed.current = true;
              setText('');
              setResults([]);
            }}
            aria-label={t('Axtarışı təmizlə')}
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </label>
      {open && results.length > 0 && (
        <ul className="address-results" id={listId} role="listbox" aria-label={t('Ünvan nəticələri')}>
          {results.map((place, index) => (
            <li key={place.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                className={index === active ? 'is-active' : ''}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(place)}
              >
                <Icon name={KIND_ICON[place.kind] ?? 'location'} size={15} />
                <span className="grow">
                  <strong>{place.label}</strong>
                  <small>{[place.kind !== 'district' && place.district && t('{district} rayonu', { district: t(place.district) }), t(KIND_LABEL[place.kind])].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {showEmpty && (
        <p className="address-empty muted small">
          {t('Ünvan tapılmadı. Başqa cür yazın və ya yeri xəritədə göstərin.')}
        </p>
      )}
    </div>
  );
}
