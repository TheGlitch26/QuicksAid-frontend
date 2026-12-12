import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Avatar, Empty, LoadError, Modal, Splash, Stat, StatusPill } from '../../components/UI';
import Select from '../../components/Select';
import { useApiAction } from '../../../core/hooks/useApiAction';
import TopActions from '../../components/TopActions';
import { StateDot, StatePill } from '../../components/CallState';
import { useAuth } from '../../../core/context/AuthContext';
import { useSos } from '../../../core/context/SosContext';
import { useSettings } from '../../../core/context/SettingsContext';
import { PhoneProvider, usePhone } from '../../../core/context/PhoneContext';
import { DESKS, PHONE_OUTCOMES, PRESENCE, serviceOf, vehicleColor } from '../../../core/data/reference';
import { STATE_GROUPS, stateInfo } from '../../../core/data/callStatus';
import { api } from '../../../core/services/api';
import { buildDispatchStats, busyAmbulanceIds } from '../../../core/utils/stats';
import { formatDate, formatDuration, formatTime } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import CasePanel from '../Dispatcher/CasePanel';
import LiveMap from '../Dispatcher/LiveMap';
import StatsPanel from '../Dispatcher/StatsPanel';
import HospitalsTab from '../Dispatcher/HospitalsTab';
import ReasonsSection from './ReasonsSection';
import '../Dispatcher/Dispatcher.css';
import './Manager.css';

// Sol menyu yalnız müdirdə (baş tibb bacısında) var. Dispetçerlərdə yalnız öz masalarının tabı açıqdır.
const SECTIONS = [
  { key: 'overview', label: 'Ümumi ekran', icon: 'list' },
  { key: 'map', label: 'Xəritə', icon: 'map' },
  { key: 'team', label: 'Komanda', icon: 'users' },
  { key: 'recordings', label: 'Zəng yazıları', icon: 'mic' },
  { key: 'units', label: 'Briqadalar', icon: 'ambulance' },
  { key: 'hospitals', label: 'Xəstəxanalar', icon: 'cross' },
  { key: 'reasons', label: 'Çağırış növləri', icon: 'flag' },
  { key: 'reports', label: 'Hesabatlar', icon: 'chart' },
];
const SOURCES = [
  { key: 'all', label: 'Hamısı' },
  { key: 'phone', label: 'Zəng' },
  { key: 'app', label: 'Tətbiq' },
];
const hms = (seconds = 0) => `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const searchable = (call) => [call.protocol, call.name, call.location, t(call.symptom), call.dispatcherName, call.phone, call.callerPhone, call.ambulanceId].filter(Boolean).join(' ').toLowerCase();

export default function Manager() {
  return (
    <PhoneProvider>
      <ManagerShell />
    </PhoneProvider>
  );
}

function ManagerShell() {
  const { user, logout } = useAuth();
  const { calls, ambulances, loading, loadError, reload } = useSos();
  const { lang } = useSettings();
  const [section, setSection] = useState('overview');
  const [openId, setOpenId] = useState(null);
  const [team, setTeam] = useState([]);
  const [teamError, setTeamError] = useState(null);

  const loadTeam = useCallback(() => {
    api
      .getTeam()
      .then((list) => {
        setTeam(list.map((member) => ({ ...member, presenceLabel: PRESENCE[member.presence]?.label ?? '' })));
        setTeamError(null);
      })
      .catch((error) => setTeamError(error.message));
  }, []);

  // Komanda göstəriciləri çağırışlar dəyişəndə və hər 30 saniyədən bir yenilənir.
  useEffect(() => {
    loadTeam();
    const timer = setInterval(loadTeam, 30000);
    return () => clearInterval(timer);
  }, [loadTeam, calls]);

  useEffect(() => {
    document.title = t('RTTTYM — Müdir paneli');
  }, [lang]);

  // Müdir dispetçerin masasını (zəng / tətbiq) dəyişir. Açıq işi varsa, keçid iş bitəndən sonra olur.
  const run = useApiAction();
  const changeDesk = async (member, desk) => {
    const updated = await run(() => api.setMemberDesk(member.id, desk));
    if (!updated) return;
    setTeam((list) => list.map((item) => (item.id === updated.id ? { ...item, ...updated, presenceLabel: item.presenceLabel } : item)));
  };

  const busy = useMemo(() => busyAmbulanceIds(calls, ambulances), [calls, ambulances]);
  const opened = calls.find((call) => call.id === openId) ?? null;

  if (loadError) return <LoadError message={loadError} onRetry={reload} />;
  if (loading) return <Splash label="Çağırışlar yüklənir…" />;

  return (
    <div className="manager">
      <aside className="manager-nav" aria-label={t('Bölmələr')}>
        <div className="manager-me">
          <Avatar name={user.name} />
          <strong>{user.name}</strong>
          <small>{t('Müdir')}</small>
          <button className="btn-link small manager-logout" onClick={logout}>
            <Icon name="logout" size={14} /> {t('Çıxış')}
          </button>
        </div>
        <nav>
          {SECTIONS.map((item) => (
            <button key={item.key} className={`manager-nav-item ${section === item.key ? 'is-active' : ''}`} onClick={() => setSection(item.key)} aria-current={section === item.key ? 'page' : undefined}>
              <Icon name={item.icon} size={18} />
              <span>{t(item.label)}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="manager-body">
        <header className="manager-top">
          <strong>{t(SECTIONS.find((item) => item.key === section).label)}</strong>
          <span className="grow" />
          <TopActions />
          <button className="icon-btn" onClick={logout} aria-label={t('Çıxış')} title={t('Çıxış')}>
            <Icon name="logout" size={17} />
          </button>
        </header>
        <main className="manager-main" id="main">
          {section === 'overview' && <Overview calls={calls} onOpen={setOpenId} />}
          {section === 'map' && <LiveMap calls={calls} busy={busy} selectedId={openId} onSelect={() => {}} onOpen={setOpenId} />}
          {section === 'team' && <TeamSection team={team} error={teamError} calls={calls} onOpen={setOpenId} onDesk={changeDesk} />}
          {section === 'recordings' && <Recordings calls={calls} team={team} onOpen={setOpenId} />}
          {section === 'units' && <Units ambulances={ambulances} onOpen={setOpenId} />}
          {section === 'hospitals' && <HospitalsTab />}
          {section === 'reasons' && <ReasonsSection />}
          {section === 'reports' && <Reports calls={calls} ambulances={ambulances} busy={busy} team={team} />}
        </main>
      </div>

      {opened && (
        <Modal title={t('Çağırış {protocol}', { protocol: opened.protocol ?? opened.id })} onClose={() => setOpenId(null)} wide>
          <CasePanel call={opened} busy={busy} now={Date.now()} onBack={() => setOpenId(null)} mode="manager" team={team} />
        </Modal>
      )}
    </div>
  );
}

// Çağırışların ümumi ekranı: status çipləri (sayları ilə), mənbə filtri, axtarış və cədvəl.
function Overview({ calls, onOpen }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(null);
  const [source, setSource] = useState('all');
  const needle = query.trim().toLowerCase();
  const bySource = calls.filter((call) => source === 'all' || call.source === source);
  const rows = bySource
    .filter((call) => (!group || STATE_GROUPS.find((item) => item.key === group).test(call)) && (!needle || searchable(call).includes(needle)))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <section className="card overview">
      <div className="overview-tools">
        <label className="search-box grow">
          <Icon name="search" size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Ümumi axtarış: ad, ünvan, protokol, dispetçer…')} aria-label={t('Çağırış axtar')} />
        </label>
        <div className="seg" role="radiogroup" aria-label={t('Mənbə')}>
          {SOURCES.map((item) => (
            <button key={item.key} type="button" role="radio" aria-checked={source === item.key} className={source === item.key ? 'is-on' : ''} onClick={() => setSource(item.key)}>
              {t(item.label)}
            </button>
          ))}
        </div>
      </div>
      <div className="state-chips" role="group" aria-label={t('Status filtri')}>
        {STATE_GROUPS.map((item) => (
          <button key={item.key} type="button" className={`state-chip ${group === item.key ? 'is-on' : ''}`} aria-pressed={group === item.key} onClick={() => setGroup(group === item.key ? null : item.key)}>
            <span className={`st-dot ${item.tone}`} /> {t(item.label)} <strong className="num">{bySource.filter(item.test).length}</strong>
          </button>
        ))}
      </div>
      <div className="table-scroll">
        <table className="data-table overview-table">
          <thead>
            <tr>
              <th>{t('Tarix')}</th>
              <th>{t('Protokol')}</th>
              <th>{t('Mənbə')}</th>
              <th>{t('Xəstə')}</th>
              <th>{t('Yaş')}</th>
              <th>{t('Ünvan')}</th>
              <th>{t('Səbəb')}</th>
              <th>{t('Dispetçer')}</th>
              <th>{t('Status')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((call) => (
              <tr key={call.id} onClick={() => onOpen(call.id)} tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && onOpen(call.id)} style={{ '--state': `var(--${stateInfo(call).tone})` }}>
                <td className="date-cell num">
                  <strong>{formatDate(call.createdAt)}</strong>
                  <small>{formatTime(call.createdAt)}</small>
                </td>
                <td className="num">{call.protocol}</td>
                <td>
                  <Icon name={call.source === 'phone' ? 'phone' : 'smartphone'} size={14} /> {t(call.source === 'phone' ? 'Zəng' : 'Tətbiq')}
                </td>
                <td>{call.name}</td>
                <td className="num">{call.age ?? '—'}</td>
                <td className="addr-cell">{call.location}</td>
                <td>{t(call.symptom)}</td>
                <td>{call.dispatcherName ?? '—'}</td>
                <td>
                  <StatePill call={call} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <Empty icon="search" title={t('Heç nə tapılmadı')} body="Filtri və ya axtarışı dəyişin." />}
      </div>
      <small className="muted">{t('{n} çağırış', { n: rows.length })}</small>
    </section>
  );
}

// Komanda: adminin bu müdirə bağladığı dispetçerlər, iş vəziyyəti və bugünkü göstəricilər.
// Masanı (zəng / tətbiq) müdir özü seçir: məs. tətbiqdən axın artanda bir neçə zəng dispetçerini ora keçirir.
const DESK_OPTIONS = Object.entries(DESKS).map(([key, desk]) => ({ value: key, label: desk.tab }));
function TeamSection({ team, error, calls, onOpen, onDesk }) {
  const [query, setQuery] = useState('');
  if (error) return <LoadError inline message={error} />;
  const needle = query.trim().toLowerCase();
  // Axtarış: ad, xidməti ID, telefon, masa və ya iş vəziyyəti üzrə (cəld tapmaq üçün).
  const matches = (member) =>
    !needle || [member.name, member.login, member.phone, t(DESKS[member.desk]?.label ?? ''), t(PRESENCE[member.presence]?.label ?? '')].join(' ').toLowerCase().includes(needle);
  const count = (key) => team.filter((member) => member.presence === key).length;
  const orphaned = calls.filter((call) => call.status !== 'closed' && call.dispatcherId && team.some((member) => member.id === call.dispatcherId && member.presence === 'offline'));

  return (
    <div className="stack">
      <div className="dispatch-kpis">
        <Stat label="Hazır" value={count('ready')} tone="green" icon="headset" />
        <Stat label="Məşğul" value={count('busy')} tone="amber" icon="phone" />
        <Stat label="Fasilə" value={count('break')} tone="blue" icon="clock" />
        <Stat label="Xətdə deyil" value={count('offline')} tone="red" icon="logout" />
      </div>
      {orphaned.length > 0 && (
        <div className="alert">
          <Icon name="alert-circle" size={18} />
          <div>
            <strong>{t('Xətdə olmayan dispetçerin {n} açıq çağırışı var', { n: orphaned.length })}</strong>
            <p>
              {orphaned.map((call) => (
                <button key={call.id} className="btn-link" onClick={() => onOpen(call.id)}>
                  {call.protocol} ({call.dispatcherName})
                </button>
              ))}
            </p>
          </div>
        </div>
      )}
      <p className="desk-balance">
        <Icon name="users" size={16} />
        {Object.entries(DESKS).map(([key, desk]) => (
          <span key={key} className="pill">
            <Icon name={desk.icon} size={12} /> {t(desk.tab)} <strong className="num">{team.filter((member) => member.desk === key).length}</strong>
          </span>
        ))}
        <small className="muted">{t('Masanı cədvəldə dəyişin: dispetçerin ekranında tab dərhal dəyişir.')}</small>
      </p>
      <label className="search-box">
        <Icon name="search" size={16} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Dispetçer axtar: ad, ID, telefon, vəziyyət')} aria-label={t('Komandada axtar')} />
        {query && (
          <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label={t('Axtarışı təmizlə')}>
            <Icon name="x" size={14} />
          </button>
        )}
      </label>
      {Object.entries(DESKS).map(([key, desk]) => {
        const members = team.filter((member) => member.desk === key && matches(member));
        if (needle && members.length === 0) return null;
        return (
          <section key={key} className="card">
            <h3 className="row">
              <Icon name={desk.icon} size={18} /> {t(desk.label)}: {members.length}
            </h3>
            <div className="table-scroll">
              <table className="data-table team-table">
                <thead>
                  <tr>
                    <th>{t('Dispetçer')}</th>
                    <th>{t('Vəziyyət')}</th>
                    <th>{t('Masa')}</th>
                    {key === 'phone' && <th>{t('Zəng sayı')}</th>}
                    {key === 'phone' && <th>{t('Danışıq')}</th>}
                    {key === 'phone' && <th>{t('Orta cavab')}</th>}
                    <th>{t('Açıq çağırış')}</th>
                    <th>{t('Bu gün bağlanan')}</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <span className="row">
                          <Avatar name={member.name} size="sm" />
                          <span>
                            <strong>{member.name}</strong>
                            <small className="muted block num">{member.login}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <StatusPill tone={PRESENCE[member.presence]?.tone}>{t(PRESENCE[member.presence]?.label ?? '—')}</StatusPill>
                        {member.status !== 'active' && <small className="muted block">{t(member.status === 'invited' ? 'İlk giriş gözlənilir' : 'Bloklanıb')}</small>}
                      </td>
                      <td className="desk-cell">
                        <Select value={member.pendingDesk ?? member.desk} onChange={(desk) => onDesk(member, desk)} options={DESK_OPTIONS} label={t('{name}: masa', { name: member.name })} compact />
                        {member.pendingDesk && member.pendingDesk !== member.desk && (
                          <small className="pending-desk block">{t('Açıq işi bitəndən sonra keçəcək')}</small>
                        )}
                      </td>
                      {key === 'phone' && <td className="num">{member.stats.phoneCalls}</td>}
                      {key === 'phone' && <td className="num">{hms(member.stats.talkSeconds)}</td>}
                      {key === 'phone' && <td className="num">{member.stats.avgAnswerSeconds != null ? t('{n} san', { n: member.stats.avgAnswerSeconds }) : '—'}</td>}
                      <td className="num">{member.stats.openCalls}</td>
                      <td className="num">{member.stats.closedToday}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <p className="muted small">{t('Komandaya dispetçer əlavə etmək və çıxarmaq admin panelindədir. Hər dəyişiklik jurnala yazılır.')}</p>
    </div>
  );
}

// Zəng yazıları: komandanın bütün 103 zəngləri. Səs faylı backend (telefoniya serveri) qoşulanda dinlənəcək.
// Mənbə: "103 zəngi" (gələn zənglər və zəng çağırışlarına geri zənglər) və "Tətbiq" (tətbiqdən SOS göndərən vətəndaşa geri zəng).
// Tətbiqdən gələn SOS telefon zəngi deyil, onun yazısı yoxdur; vətəndaşın səs mesajları çağırışın yazışmasındadır.
const RECORDING_SOURCES = [
  ['all', 'Hamısı'],
  ['phone', '103 zəngi'],
  ['app', 'Tətbiq (geri zəng)'],
];
function Recordings({ calls, team, onOpen }) {
  const phone = usePhone();
  const [filter, setFilter] = useState('all');
  const [source, setSource] = useState('all');
  const sourceOf = (item) => (item.direction === 'out' && calls.find((call) => call.id === item.callId)?.source === 'app' ? 'app' : 'phone');
  const [query, setQuery] = useState('');
  const nameOf = (id) => team.find((member) => member.id === id)?.name ?? '—';
  const protocolOf = (item) => (item.callId && calls.find((call) => call.id === item.callId)?.protocol) || '';
  const needle = query.trim().toLowerCase();
  const list = phone.calls
    .filter((item) => item.state !== 'ringing' && (filter === 'all' || (filter === 'missed' ? item.state === 'missed' : item.state === 'ended')))
    .filter((item) => source === 'all' || sourceOf(item) === source)
    .filter((item) => !needle || [item.number, item.number.replace(/\D/g, ''), nameOf(item.dispatcherId), protocolOf(item), item.outcome ? t(PHONE_OUTCOMES[item.outcome].label) : ''].join(' ').toLowerCase().includes(needle))
    .sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <section className="card stack">
      <div className="row between wrap">
        <div className="seg" role="radiogroup" aria-label={t('Zəng filtri')}>
          {[
            ['all', 'Hamısı'],
            ['ended', 'Uğurlu'],
            ['missed', 'Buraxılmış'],
          ].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={filter === key} className={filter === key ? 'is-on' : ''} onClick={() => setFilter(key)}>
              {t(label)}
            </button>
          ))}
        </div>
        <div className="seg" role="radiogroup" aria-label={t('Mənbə')}>
          {RECORDING_SOURCES.map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={source === key} className={source === key ? 'is-on' : ''} onClick={() => setSource(key)}>
              {t(label)}
            </button>
          ))}
        </div>
        <label className="search-box grow">
          <Icon name="search" size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Nömrə, dispetçer və ya protokol')} aria-label={t('Zəng axtar')} />
        </label>
      </div>
      <small className="muted">{t('Yazılar telefoniya serverində saxlanılır (demo: fayl yoxdur). Protokol olmayan zəngdə zəngin nəticəsi göstərilir.')}</small>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('Vaxt')}</th>
              <th>{t('Nömrə')}</th>
              <th>{t('İstiqamət')}</th>
              <th>{t('Mənbə')}</th>
              <th>{t('Dispetçer')}</th>
              <th>{t('Gözləmə')}</th>
              <th>{t('Müddət')}</th>
              <th>{t('Protokol')}</th>
              <th>{t('Yazı')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item) => {
              const linked = item.callId && calls.find((call) => call.id === item.callId);
              return (
                <tr key={item.id} className={item.state === 'missed' ? 'is-missed' : ''}>
                  <td className="num">{formatTime(item.at)}</td>
                  <td className="num">{item.number}</td>
                  <td>{item.state === 'missed' ? t('Buraxılıb') : t(item.direction === 'out' ? 'Geri zəng' : 'Gələn')}</td>
                  <td>
                    <Icon name={sourceOf(item) === 'app' ? 'smartphone' : 'phone'} size={13} /> {t(sourceOf(item) === 'app' ? 'Tətbiq' : '103')}
                  </td>
                  <td>{nameOf(item.dispatcherId)}</td>
                  <td className="num">{formatDuration(item.waitSeconds ?? 0)}</td>
                  <td className="num">{item.state === 'missed' ? '—' : formatDuration(item.seconds)}</td>
                  <td>
                    {linked ? (
                      <button className="btn-link num" onClick={() => onOpen(linked.id)}>
                        {linked.protocol}
                      </button>
                    ) : item.outcome ? (
                      <span className="outcome-tag">{t(PHONE_OUTCOMES[item.outcome].label)}</span>
                    ) : item.state === 'missed' ? (
                      <span className="muted">{t('Cavab verilməyib')}</span>
                    ) : (
                      <span className="muted">{t('Nəticə seçilməyib')}</span>
                    )}
                  </td>
                  <td>
                    {item.recording ? (
                      <button className="icon-btn" disabled title={t('Yazı backend qoşulanda dinləniləcək')} aria-label={t('Yazını dinlə')}>
                        <Icon name="play" size={15} />
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Briqadalar: hər ekipajın vəziyyəti və hazırda hansı çağırışdadır (stansiya yoxdur — ən yaxın ekipaj işləyir).
// Ümumi ekrandakı kimi rəngli filtr çipləri (boş, dolu, mərhələlər, texniki baxış) və axtarış.
const UNIT_GROUPS = [
  { key: 'free', label: 'Boş', tone: 'st-green', test: (unit) => unit.status === 'available' && !unit.activeCall },
  { key: 'active', label: 'Çağırışda: yolda / yerində', tone: 'st-yellow', test: (unit) => ['on-way', 'arrived'].includes(unit.activeCall?.status) },
  { key: 'hosp-request', label: 'Hospitalizasiya icazəsi istənib', tone: 'st-orange', test: (unit) => unit.activeCall?.status === 'hosp-request' },
  { key: 'hosp-selected', label: 'Xəstəxana seçildi', tone: 'st-teal', test: (unit) => unit.activeCall?.status === 'hosp-selected' },
  { key: 'transporting', label: 'Xəstəxanaya aparılır', tone: 'st-blue', test: (unit) => unit.activeCall?.status === 'transporting' },
  { key: 'service', label: 'Texniki baxışda', tone: 'st-gray', test: (unit) => unit.status !== 'available' },
];
function Units({ ambulances, onOpen }) {
  const [group, setGroup] = useState(null);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const rows = ambulances.filter(
    (unit) =>
      (!group || UNIT_GROUPS.find((item) => item.key === group).test(unit)) &&
      (!needle || [unit.id, t(serviceOf(unit).label), t(unit.type ?? ''), t(unit.crew ?? ''), unit.activeCall?.protocol ?? ''].join(' ').toLowerCase().includes(needle)),
  );
  return (
    <section className="card overview">
      <label className="search-box">
        <Icon name="search" size={16} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Ekipaj, növ, tərkib və ya protokol')} aria-label={t('Ekipaj axtar')} />
      </label>
      <div className="state-chips" role="group" aria-label={t('Ekipaj filtri')}>
        {UNIT_GROUPS.map((item) => (
          <button key={item.key} type="button" className={`state-chip ${group === item.key ? 'is-on' : ''}`} aria-pressed={group === item.key} onClick={() => setGroup(group === item.key ? null : item.key)}>
            <span className={`st-dot ${item.tone}`} /> {t(item.label)} <strong className="num">{ambulances.filter(item.test).length}</strong>
          </button>
        ))}
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t('Ekipaj')}</th>
              <th>{t('Növ')}</th>
              <th>{t('Tərkib')}</th>
              <th>{t('Briqada tipi')}</th>
              <th>{t('Vəziyyət')}</th>
              <th>{t('Çağırış')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((unit) => (
              <tr key={unit.id}>
                <td className="num">
                  <span className="row">
                    <span className={`unit-dot shape-${unit.provider} ${unit.activeCall ? 'is-busy' : ''}`} style={{ '--pin': vehicleColor(unit.service) }} />
                    <strong>{unit.id}</strong>
                  </span>
                </td>
                <td>
                  {t(serviceOf(unit).label)}
                  <small className="muted block">{t(unit.type)}</small>
                </td>
                <td>{t(unit.crew)}</td>
                <td>{t(unit.provider === 'government' ? 'Dövlət' : 'Özəl')}</td>
                <td>
                  {unit.status !== 'available' ? (
                    <StatusPill>{t('Texniki baxışda')}</StatusPill>
                  ) : unit.activeCall ? (
                    <StatePill state={unit.activeCall.status} />
                  ) : (
                    <span className="pill pill-st-green">
                      <span className="st-dot st-green" /> {t('Boş')}
                    </span>
                  )}
                </td>
                <td>
                  {unit.activeCall ? (
                    <button className="btn-link num" onClick={() => onOpen(unit.activeCall.id)}>
                      {unit.activeCall.protocol}
                    </button>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <Empty icon="search" title={t('Heç nə tapılmadı')} body="Filtri və ya axtarışı dəyişin." />}
      </div>
    </section>
  );
}

// Hesabatlar: ümumi statistika + masalar üzrə qısa müqayisə.
function Reports({ calls, ambulances, busy, team }) {
  const stats = useMemo(() => buildDispatchStats(calls, ambulances), [calls, ambulances]);
  const desk = (key) => {
    const list = calls.filter((call) => call.source === key);
    const members = team.filter((member) => member.desk === key);
    return {
      total: list.length,
      open: list.filter((call) => call.status !== 'closed').length,
      hospitalized: list.filter((call) => call.outcome === 'hospitalized').length,
      refused: list.filter((call) => call.outcome === 'refused').length,
      members: members.length,
      phoneCalls: members.reduce((sum, member) => sum + member.stats.phoneCalls, 0),
    };
  };
  const rows = [
    ['phone', desk('phone')],
    ['app', desk('app')],
  ];
  return (
    <div className="stack">
      <section className="card">
        <h3>{t('Masalar üzrə')}</h3>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Masa')}</th>
                <th>{t('Dispetçer')}</th>
                <th>{t('Çağırış')}</th>
                <th>{t('Açıq')}</th>
                <th>{t('Hospitalizasiya')}</th>
                <th>{t('İmtina')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([key, row]) => (
                <tr key={key}>
                  <td>{t(DESKS[key].label)}</td>
                  <td className="num">{row.members}</td>
                  <td className="num">{row.total}</td>
                  <td className="num">{row.open}</td>
                  <td className="num">{row.hospitalized}</td>
                  <td className="num">{row.refused}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <StatsPanel stats={stats} busy={busy} />
    </div>
  );
}
