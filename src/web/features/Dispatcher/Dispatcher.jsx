import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { Avatar, Button, Empty, LoadError, Modal, Splash, Stat, Tabs } from '../../components/UI';
import TopActions from '../../components/TopActions';
import { DESKS, PRESENCE, deskLabel, serviceOf } from '../../../core/data/reference';
import { LevelBadge, StatePill } from '../../components/CallState';
import { PhoneProvider } from '../../../core/context/PhoneContext';
import { api } from '../../../core/services/api';
import Select from '../../components/Select';
import Softphone, { useTicker } from './Softphone';
import PhoneDesk from './PhoneDesk';
import { useAuth } from '../../../core/context/AuthContext';
import { useSos } from '../../../core/context/SosContext';
import { useSettings } from '../../../core/context/SettingsContext';
import { useToast } from '../../../core/context/ToastContext';
import { useIncomingCalls } from '../../../core/hooks/useIncomingCalls';
import { notificationPermission, playAlert, requestNotificationPermission } from '../../../core/services/alerts';
import { needsRedFlagReview } from '../../../core/data/triage';
import { TRIAGE_RULES } from '../../../core/data/triageRules';
import { buildDispatchStats, busyAmbulanceIds } from '../../../core/utils/stats';
import { formatTime, minutesSince } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import CasePanel from './CasePanel';
import CrewWaitList, { useCrewWait } from './CrewWaitList';
import { NEXT_STEP, deskFilterTabs, deskPriority } from './shared';
import { DESK_FILTERS } from '../../../core/data/callStatus';
import './Dispatcher.css';

// Tətbiq dispetçerinin növbəsi: gözləyən (hələ heç kimin qəbul etmədiyi) SOS-lar və özünün çağırışları.
// Tablar zəng masası ilə eynidir: core/data/callStatus.js → DESK_FILTERS (deskFilterTabs).
// Yuxarıdakı tablar: hər işçidə yalnız öz masasının tabı açıqdır (müdir təyin edir), qalanları kilidlidir.
const DESK_TABS = [
  { key: 'phone', label: 'Zənglər', icon: 'phone' },
  { key: 'app', label: 'Tətbiq', icon: 'smartphone' },
  { key: 'map', label: 'Xəritə', icon: 'map' },
  { key: 'reports', label: 'Hesabatlar', icon: 'chart' },
];
const PRESENCE_OPTIONS = ['ready', 'busy', 'break'].map((key) => ({ value: key, label: PRESENCE[key].label }));

const SHORTCUTS = [
  ['↑ / ↓', 'Növbədə əvvəlki / növbəti çağırış'],
  ['N', 'Seçilmiş çağırışda növbəti addım (qəbul et və yola sal, çatdı)'],
  ['/', 'Axtarışa keç'],
  ['Esc', 'Axtarışı təmizlə, pəncərəni bağla'],
  ['?', 'Bu siyahını göstər'],
];

// Növbə: əvvəl təsdiq gözləyən qırmızılar və həkimin hospitalizasiya icazəsi, sonra qırmızılar, sonra daha çox gözləyən.
// Bağlanmışlar yenidən köhnəyə.
const byPriority = deskPriority;
const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
const matches = (call, needle) =>
  !needle || [call.name, call.id, call.phone, call.location, call.symptom, t(call.symptom), call.ambulanceId].filter(Boolean).join(' ').toLowerCase().includes(needle);
const isTyping = (target) => target.closest?.('input, textarea, [contenteditable="true"], [role="listbox"]');

export default function Dispatcher() {
  return (
    <PhoneProvider>
      <DispatcherShell />
    </PhoneProvider>
  );
}

// Növbə vaxtı (girişdən bəri) və iş vəziyyəti.
function ShiftClock({ since }) {
  const now = useTicker(true);
  const seconds = Math.max(0, Math.round((now - since) / 1000));
  const hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return (
    <span className="shift-clock num" title={t('Növbə müddəti')}>
      <Icon name="clock" size={14} /> {hh}:{mm}:{ss}
    </span>
  );
}

function DispatcherShell() {
  const { user, logout, updateUser } = useAuth();
  const { alertSound, setAlertSound } = useSettings();
  const { showToast } = useToast();
  const desk = user.desk === 'phone' ? 'phone' : 'app';
  const [pendingDesk, setPendingDesk] = useState(user.pendingDesk ?? null);

  // Müdir masanı dəyişəndə tab dərhal dəyişir. Açıq işi varsa, keçid iş bitəndən sonra olur (pendingDesk).
  useEffect(
    () =>
      api.subscribe('staff', ({ member }) => {
        if (member?.id !== user.id) return;
        setPendingDesk(member.pendingDesk ?? null);
        if (member.desk && member.desk !== user.desk) {
          updateUser({ desk: member.desk, pendingDesk: null });
          showToast(t('Müdir sizi «{desk}» masasına keçirdi.', { desk: t(DESKS[member.desk].tab) }));
        }
      }),
    [user.id, user.desk, updateUser, showToast],
  );
  const [presence, setPresence] = useState(user.presence && user.presence !== 'offline' ? user.presence : 'ready');
  const [since] = useState(Date.now());
  const [showHelp, setShowHelp] = useState(false);

  const changePresence = async (value) => {
    setPresence(value);
    await api.setPresence(value).catch(() => {});
  };

  const tabs = DESK_TABS.map((item) => ({ ...item, locked: item.key !== desk, lockedHint: 'Bu bölmə sizə açıq deyil. Müdirinizə müraciət edin.' }));

  return (
    <div className={`dispatch desk-${desk}`}>
      <header className="dispatch-bar">
        <div className="row dispatch-brand">
          <span className="brand-mark">+</span>
          <strong>{t('RTTTYM Dispetçer')}</strong>
        </div>
        <div className="dispatch-tabs">
          <Tabs items={tabs} value={desk} onChange={() => {}} label="Bölmələr" />
        </div>
        <div className="row dispatch-actions">
          <ShiftClock since={since} />
          <div className={`presence presence-${presence}`}>
            <Select value={presence} onChange={changePresence} options={PRESENCE_OPTIONS} label="İş vəziyyəti" compact align="end" />
          </div>
          <button
            className={`icon-btn ${alertSound ? '' : 'is-off'}`}
            onClick={() => setAlertSound(!alertSound)}
            aria-pressed={alertSound}
            aria-label={t(alertSound ? 'Yeni çağırış səsini söndür' : 'Yeni çağırış səsini yandır')}
            title={t(alertSound ? 'Yeni çağırış səsi: açıq' : 'Yeni çağırış səsi: söndürülüb')}
          >
            <Icon name={alertSound ? 'volume' : 'volume-off'} size={18} />
          </button>
          <button className="icon-btn hide-mobile" onClick={() => setShowHelp(true)} aria-label={t('Klaviatura qısayolları')} title={t('Klaviatura qısayolları')}>
            <Icon name="keyboard" size={18} />
          </button>
          <TopActions />
          <div className="dispatch-user">
            <Avatar name={user.name} size="sm" />
            <span>
              <strong>{user.name}</strong>
              <small>{t(deskLabel(user))}</small>
            </span>
          </div>
          <button className="icon-btn" onClick={logout} aria-label={t('Çıxış')}>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </header>

      {pendingDesk && pendingDesk !== desk && (
        <div className="desk-switch-bar" role="status">
          <Icon name="info" size={16} />
          <span>{t('Müdir sizi «{desk}» masasına keçirir. Açıq çağırışlarınız və zənginiz bitəndən sonra tab özü dəyişəcək.', { desk: t(DESKS[pendingDesk].tab) })}</span>
        </div>
      )}

      {desk === 'phone' ? <PhoneDesk key="phone" onHelp={() => setShowHelp(true)} /> : <AppDesk key="app" onHelp={() => setShowHelp(true)} />}

      {showHelp && (
        <Modal title={t('Klaviatura qısayolları')} onClose={() => setShowHelp(false)}>
          <dl className="shortcut-list">
            {SHORTCUTS.map(([keys, text]) => (
              <div key={keys}>
                <dt>
                  <kbd>{keys}</kbd>
                </dt>
                <dd>{t(text)}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </div>
  );
}

// TƏTBİQ masası: mobil tətbiqdən gələn SOS-lar. Gözləyən çağırışı qəbul edən dispetçer onu sona qədər aparır.
function AppDesk({ onHelp }) {
  const { calls, ambulances, loading, loadError, reload, updateCall } = useSos();
  const { alertSound, lang } = useSettings();
  const [filter, setFilter] = useState('open');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [permission, setPermission] = useState(notificationPermission);
  const [now, setNow] = useState(Date.now());
  const searchRef = useRef(null);

  const { unseen, unseenCount, markSeen } = useIncomingCalls(calls, { ready: !loading && !loadError, sound: alertSound });

  // Təsdiqlənməmiş qırmızı bayraq varsa, səs siqnalı müəyyən aralıqla təkrarlanır (dispetçer təsdiqləyənə qədər).
  const redFlags = useMemo(() => calls.filter(needsRedFlagReview), [calls]);
  useEffect(() => {
    if (!redFlags.length || !alertSound) return undefined;
    const timer = setInterval(() => playAlert('high'), TRIAGE_RULES.alarmRepeatSeconds * 1000);
    return () => clearInterval(timer);
  }, [redFlags.length, alertSound]);

  // Gözləmə müddətləri hər 30 saniyədən bir yenilənir.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Brauzer tabının başlığında açılmamış yeni çağırışların sayı.
  useEffect(() => {
    const base = t('RTTTYM — Dispetçer');
    document.title = unseenCount ? `(${unseenCount}) ${base}` : base;
  }, [unseenCount, lang]);

  const stats = useMemo(() => buildDispatchStats(calls, ambulances, now), [calls, ambulances, now]);
  const busy = useMemo(() => busyAmbulanceIds(calls, ambulances), [calls, ambulances]);
  const waiting = useCrewWait(calls, ambulances, busy, alertSound);
  const needle = query.trim().toLowerCase();
  const queue = useMemo(() => {
    const active = DESK_FILTERS.find((item) => item.key === filter);
    return calls.filter((call) => active.test(call) && matches(call, needle)).sort(filter === 'closed' ? byNewest : byPriority);
  }, [calls, filter, needle]);

  // Desktop-da həmişə bir hadisə açıqdır; mobil-də yalnız seçiləndə açılır (bax: .has-selection).
  const shown = calls.find((call) => call.id === selectedId) ?? queue[0] ?? null;

  const select = (id) => {
    setSelectedId(id);
    if (id) markSeen(id);
  };

  const openNewest = () => {
    const first = queue.find((call) => unseen.has(call.id)) ?? calls.find((call) => unseen.has(call.id));
    setFilter('open');
    setQuery('');
    if (first) select(first.id);
  };

  // Klaviatura qısayolları (yazı sahəsində olanda işləmir).
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) {
        if (event.key === 'Escape' && event.target === searchRef.current) {
          setQuery('');
          searchRef.current.blur();
        }
        return;
      }
      if (document.querySelector('.modal')) return;
      const index = queue.findIndex((call) => call.id === shown?.id);
      if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        const next = queue[Math.min(index + 1, queue.length - 1)];
        if (next) select(next.id);
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        const prev = queue[Math.max(index - 1, 0)];
        if (prev) select(prev.id);
      } else if (event.key === '/') {
        event.preventDefault();
        setTimeout(() => searchRef.current?.focus(), 0);
      } else if (event.key === '?') {
        onHelp();
      } else if (event.key === 'Escape') {
        setSelectedId(null);
      } else if ((event.key === 'n' || event.key === 'N') && shown) {
        const step = NEXT_STEP[shown.status];
        if (!step || (step.status === 'on-way' && !shown.ambulanceId)) return;
        updateCall(shown.id, { status: step.status }, t('{unit} yola salındı.', { unit: shown.ambulanceId }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loadError) return <LoadError message={loadError} onRetry={reload} />;
  if (loading) return <Splash label="Çağırışlar yüklənir…" />;

  const freeAmbulances = ambulances.filter((item) => item.status === 'available' && !busy.has(item.id)).length;
  const filterTabs = deskFilterTabs(calls);
  const askPermission = async () => setPermission(await requestNotificationPermission());

  return (
    <>
      <main className="dispatch-main" id="main">
        {permission === 'default' && (
          <div className="permission-bar">
            <Icon name="bell" size={18} />
            <span className="grow">{t('Başqa tabda olanda da yeni çağırışdan xəbər tutmaq üçün brauzer bildirişlərinə icazə verin.')}</span>
            <Button size="sm" variant="accent" onClick={askPermission}>
              {t('İcazə ver')}
            </Button>
          </div>
        )}

        {redFlags.length > 0 && (
          <button
            className="redflag-bar"
            onClick={() => {
              setFilter('open');
              setQuery('');
              select(redFlags[0].id);
            }}
          >
            <Icon name="flag" size={18} />
            <strong>{t('Qırmızı: {n} çağırışa hələ ekipaj göndərilməyib', { n: redFlags.length })}</strong>
            <span className="grow">{redFlags.map((call) => `${call.name} (${t(call.symptom)})`).join(', ')}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}

        {unseenCount > 0 && (
          <button className="incoming-bar" onClick={openNewest}>
            <span className="incoming-dot" aria-hidden="true" />
            <strong>{t(unseenCount === 1 ? '1 yeni çağırış' : '{n} yeni çağırış', { n: unseenCount })}</strong>
            <span className="grow">{t('Açmaq üçün basın')}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}

        <div className="dispatch-kpis">
          <Stat label="Gözləmədə" value={calls.filter(DESK_FILTERS[1].test).length} tone="red" icon="clock" />
          <Stat label="Mənim aktiv çağırışlarım" value={calls.filter((call) => call.status !== 'closed' && call.status !== 'pending').length} tone="amber" icon="pulse" />
          <Stat label="Orta cavab müddəti" value={t('{n} dəq', { n: stats.avgResponse })} tone="blue" icon="clock" />
          <Stat label="Boş ekipaj" value={freeAmbulances} tone="green" icon="ambulance" />
        </div>

        <div className={`dispatch-body ${selectedId ? 'has-selection' : ''}`}>
          <section className="queue-col card">
            <CrewWaitList waiting={waiting} selectedId={shown?.id} onOpen={select} now={now} />
            <label className="search-box">
              <Icon name="search" size={16} />
              <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Ad, telefon, ünvan və ya ID')} aria-label={t('Çağırış axtar')} />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label={t('Axtarışı təmizlə')}>
                  <Icon name="x" size={14} />
                </button>
              )}
            </label>
            <Tabs items={filterTabs} value={filter} onChange={setFilter} label="Çağırış statusu" />
            {queue.length === 0 ? (
              needle ? (
                <Empty icon="search" title={t('Heç nə tapılmadı')} body="Axtarışı dəyişin və ya təmizləyin." />
              ) : (
                <Empty icon="shield" title={t('Bu bölmədə çağırış yoxdur')} body="Yeni çağırış gələn kimi burada görünəcək." />
              )
            ) : (
              <ul className="queue-list">
                {queue.map((call) => {
                  const isNew = unseen.has(call.id);
                  return (
                    <li key={call.id}>
                      <button
                        className={`queue-row ${shown?.id === call.id ? 'selected' : ''} ${isNew ? `is-new ${call.redFlag ? 'is-critical' : ''}` : ''} ${needsRedFlagReview(call) ? 'is-redflag' : ''}`}
                        onClick={() => select(call.id)}
                        aria-current={shown?.id === call.id ? 'true' : undefined}
                      >
                        <LevelBadge call={call} />
                        <span className="grow">
                          <strong>
                            {call.name}
                            {isNew && <span className="new-badge">{t('Yeni')}</span>}
                            {needsRedFlagReview(call) && (
                              <span className="flag-badge" title={t('Qırmızı: ekipaj gözləyir')}>
                                <Icon name="flag" size={12} />
                              </span>
                            )}
                          </strong>
                          <small>
                            {t(call.symptom)}, {t('{n} yaş', { n: call.age })}
                          </small>
                          <small className="queue-service">
                            <Icon name={serviceOf(call).icon} size={13} /> {t(serviceOf(call).label)}
                          </small>
                        </span>
                        <span className="queue-meta">
                          <StatePill call={call} desk />
                          <small className="num">{call.status === 'closed' ? formatTime(call.createdAt) : t('{n} dəq əvvəl', { n: minutesSince(call.createdAt, now) })}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="case-col">
            {shown ? (
              <CasePanel call={shown} busy={busy} now={now} onBack={() => setSelectedId(null)} />
            ) : (
              <div className="card">
                <Empty icon="shield" title={t('Çağırış seçin')} body="Detalları görmək üçün növbədən bir hadisə seçin." />
              </div>
            )}
          </section>
        </div>
      </main>
      <Softphone />
    </>
  );
}
