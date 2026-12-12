import { useState } from 'react';
import Icon from './Icon';
import { useResolvedTheme } from '../styles/applyTheme';
import Select from './Select';
import { Empty } from './UI';
import { useSettings } from '../../core/context/SettingsContext';
import { useNotifications } from '../../core/context/NotificationContext';
import { LANGUAGES, t } from '../../core/i18n';
import { timeAgo } from '../../core/utils/format';
import './TopActions.css';

// Yuxarı paneldəki ortaq düymələr (tema, dil, bildirişlər). Həm vətəndaş tətbiqi, həm işçi paneli istifadə edir.
// Parametrlərdəki hazır sözlər də tərcümə olunur (məs. "yeməkdən sonra"); adlar lüğətdə olmadığı üçün olduğu kimi qalır.
const localParams = (params) => params && Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === 'string' ? t(value) : value]));
const NOTIFICATION_ICON = { sos: 'pulse', family: 'users', medication: 'pills', message: 'message' };
const LANGUAGE_OPTIONS = LANGUAGES.map((item) => ({ value: item.code, label: item.label }));

// Bildiriş mərkəzi: zəng ikonundan açılır. Desktop-da açılan panel, mobil-də tam enli vərəq.
export function NotificationPanel({ onClose }) {
  const { notifications, unreadCount, markAllRead } = useNotifications();

  return (
    <>
      <div className="panel-scrim" onClick={onClose} />
      <section className="notification-panel" role="dialog" aria-label={t('Bildirişlər')}>
        <div className="row between">
          <h3>{t('Bildirişlər')}</h3>
          <div className="row">
            {unreadCount > 0 && (
              <button className="btn-link small" onClick={markAllRead}>
                {t('Hamısını oxunmuş et')}</button>
            )}
            <button className="icon-btn" onClick={onClose} aria-label={t('Bağla')}>
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>
        {notifications.length === 0 ? (
          <Empty icon="bell" title={t('Bildiriş yoxdur')} body="Çağırış statusu, ailə cavabları və dərman xatırlatmaları burada görünəcək." />
        ) : (
          <ul className="notification-list">
            {notifications.map((item) => (
              <li key={item.id} className={item.read ? '' : 'is-unread'}>
                <span className={`notification-icon type-${item.type}`}>
                  <Icon name={NOTIFICATION_ICON[item.type] || 'bell'} size={16} />
                </span>
                <div className="grow">
                  <strong>{t(item.title, localParams(item.params))}</strong>
                  {item.body && <p>{t(item.body, localParams(item.params))}</p>}
                  <small>{timeAgo(item.at)}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function TopActions() {
  const { t, theme, toggleTheme, lang, setLang } = useSettings();
  const shown = useResolvedTheme(theme);
  const { unreadCount } = useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <div className="top-actions">
      <button className="icon-btn" onClick={() => toggleTheme(shown)} aria-label={shown === 'light' ? t('Qaranlıq rejimə keç') : t('Açıq rejimə keç')}>
        <Icon name={shown === 'light' ? 'moon' : 'sun'} size={17} />
      </button>
      <Select compact align="end" value={lang} onChange={setLang} options={LANGUAGE_OPTIONS} label={t('Dil')} />
      <div className="bell-wrap">
        <button className="icon-btn" onClick={() => setOpen(!open)} aria-label={unreadCount ? t('Bildirişlər, {n} oxunmamış', { n: unreadCount }) : t('Bildirişlər')} aria-expanded={open}>
          <Icon name="bell" size={18} />
          {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
        </button>
        {open && <NotificationPanel onClose={() => setOpen(false)} />}
      </div>
    </div>
  );
}

