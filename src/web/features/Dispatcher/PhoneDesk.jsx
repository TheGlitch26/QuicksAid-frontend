import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Empty, LoadError, Splash, Tabs } from '../../components/UI';
import { DESK_FILTERS } from '../../../core/data/callStatus';
import { deskFilterTabs, deskPriority } from './shared';
import { StateDot, StatePill } from '../../components/CallState';
import { useSos } from '../../../core/context/SosContext';
import { usePhone } from '../../../core/context/PhoneContext';
import { busyAmbulanceIds } from '../../../core/utils/stats';
import { formatDuration, formatTime } from '../../../core/utils/format';
import { useSettings } from '../../../core/context/SettingsContext';
import { notify, playAlert } from '../../../core/services/alerts';
import { t } from '../../../core/i18n';
import CasePanel from './CasePanel';
import CrewWaitList, { useCrewWait } from './CrewWaitList';
import Select from '../../components/Select';
import { PHONE_OUTCOMES } from '../../../core/data/reference';
import CallSheet from './CallSheet';
import Softphone, { RingingCard, useTicker } from './Softphone';

const hms = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${String(h).padStart(2, '0')}:${m}:${s}`;
};
const PHONE_ICON = { in: 'phone', out: 'send' };

// ZƏNG masası (103): gələn zəngə cavab → çağırış vərəqəsi → ekipaj təyini. Sol tərəfdə zənglər və öz çağırışları,
// ortada vərəqə və ya seçilmiş çağırış, altda zəng paneli.
export default function PhoneDesk({ onHelp }) {
  const { calls, ambulances, loading, loadError, reload } = useSos();
  const phone = usePhone();
  const [sheet, setSheet] = useState(null); // { phoneCall } | { manual: true }
  const [selectedId, setSelectedId] = useState(null);
  const now = useTicker(phone.ringing.length > 0);
  const busy = useMemo(() => busyAmbulanceIds(calls, ambulances), [calls, ambulances]);
  const { alertSound } = useSettings();
  const waiting = useCrewWait(calls, ambulances, busy, alertSound);

  // Sol paneldəki tablar tətbiq masası ilə eynidir: Aktiv · Gözləmədə · İcrada · İcazə · Bağlanıb.
  const [filter, setFilter] = useState('open');
  const list = useMemo(() => {
    const active = DESK_FILTERS.find((item) => item.key === filter);
    return calls.filter(active.test).sort(filter === 'closed' ? (a, b) => new Date(b.createdAt) - new Date(a.createdAt) : deskPriority);
  }, [calls, filter]);
  const shown = calls.find((call) => call.id === selectedId) ?? null;

  // Yeni zəng çalanda səs və (başqa tabdadırsa) sistem bildirişi.
  const ringIds = phone.ringing.map((item) => item.id).join(',');
  const [heard, setHeard] = useState(() => new Set());
  useEffect(() => {
    const fresh = phone.ringing.filter((item) => !heard.has(item.id));
    if (!fresh.length) return;
    setHeard((set) => new Set([...set, ...fresh.map((item) => item.id)]));
    if (alertSound) playAlert('normal');
    notify(t('Gələn zəng'), fresh[0].number, { tag: fresh[0].id });
  }, [ringIds]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.title = phone.ringing.length ? `(${phone.ringing.length}) ${t('RTTTYM — Zəng gəlir')}` : t('RTTTYM — Dispetçer');
  }, [phone.ringing.length]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === '?' && !event.target.closest?.('input, textarea')) onHelp();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onHelp]);

  const answer = async (item) => {
    const answered = await phone.answer(item.id);
    if (answered) setSheet({ phoneCall: answered });
  };
  const created = (call) => {
    setSheet(null);
    setSelectedId(call.id);
  };

  if (loadError) return <LoadError message={loadError} onRetry={reload} />;
  if (loading) return <Splash label="Çağırışlar yüklənir…" />;

  return (
    <>
      <main className="dispatch-main phone-main" id="main">
        <div className={`dispatch-body ${sheet || selectedId ? 'has-selection' : ''}`}>
          <section className="queue-col card phone-col">
            <div className="row between">
              <h3>{t('Gələn zənglər')}</h3>
              <Button size="sm" variant="secondary" icon="plus" onClick={() => setSheet({ manual: true })}>
                {t('Yeni çağırış')}
              </Button>
            </div>
            {phone.ringing.length === 0 ? (
              <p className="muted small ring-empty">
                <Icon name="headset" size={16} /> {t('Hazırda zəng yoxdur. Yeni zəng gələndə səs və bildiriş olacaq.')}
              </p>
            ) : (
              <div className="stack-sm">
                {phone.ringing.map((item) => (
                  <RingingCard key={item.id} item={item} now={now} onAnswer={answer} onReject={(entry) => phone.reject(entry.id)} />
                ))}
              </div>
            )}

            <CrewWaitList waiting={waiting} selectedId={sheet ? null : shown?.id} onOpen={(id) => { setSheet(null); setSelectedId(id); }} />

            {phone.unresolved.length > 0 && <UnresolvedCalls items={phone.unresolved} calls={calls} onOpen={(id) => { setSheet(null); setSelectedId(id); }} />}

            <dl className="phone-stats">
              <div>
                <dt>{t('Zəng sayı')}</dt>
                <dd className="num">{phone.stats.total}</dd>
              </div>
              <div>
                <dt>{t('Ümumi danışıq')}</dt>
                <dd className="num">{hms(phone.stats.talkSeconds)}</dd>
              </div>
              <div>
                <dt>{t('Uğurlu zənglər')}</dt>
                <dd className="num tone-green">{phone.stats.answered}</dd>
              </div>
              <div>
                <dt>{t('Buraxılmış zənglər')}</dt>
                <dd className="num tone-red">{phone.stats.missed}</dd>
              </div>
            </dl>

            <h3>{t('Mənim çağırışlarım')}</h3>
            <Tabs items={deskFilterTabs(calls)} value={filter} onChange={setFilter} label="Çağırış statusu" />
            {list.length === 0 ? (
              <p className="muted small">{t(filter === 'open' ? 'Açıq çağırışınız yoxdur.' : 'Bu bölmədə çağırış yoxdur')}</p>
            ) : (
              <ul className="queue-list">
                {list.map((call) => (
                  <li key={call.id}>
                    <button className={`queue-row ${shown?.id === call.id && !sheet ? 'selected' : ''}`} onClick={() => { setSheet(null); setSelectedId(call.id); }} aria-current={shown?.id === call.id ? 'true' : undefined}>
                      <StateDot call={call} desk />
                      <span className="grow">
                        <strong>{call.name}</strong>
                        <small>
                          {t(call.symptom)} · <span className="num">{call.protocol}</span>
                        </small>
                      </span>
                      <span className="queue-meta">
                        <StatePill call={call} desk />
                        <small className="num">{formatTime(call.createdAt)}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <h3>{t('Son zənglər')}</h3>
            <ul className="phone-history">
              {phone.history.slice(0, 12).map((item) => {
                const linked = item.callId && calls.find((call) => call.id === item.callId);
                return (
                  <li key={item.id} className={item.state === 'missed' ? 'is-missed' : ''}>
                    <Icon name={item.state === 'missed' ? 'phone-off' : PHONE_ICON[item.direction]} size={15} />
                    <span className="grow num">{item.number}</span>
                    <small className="num muted">{formatTime(item.at)}</small>
                    <small className="num">{item.state === 'missed' ? t('Buraxılıb') : formatDuration(item.seconds)}</small>
                    {linked ? (
                      <button className="btn-link small num" onClick={() => { setSheet(null); setSelectedId(linked.id); }}>
                        {linked.protocol}
                      </button>
                    ) : (
                      item.outcome && <small className="outcome-tag">{t(PHONE_OUTCOMES[item.outcome].label)}</small>
                    )}
                  </li>
                );
              })}
            </ul>

          </section>

          <section className="case-col">
            {sheet ? (
              <CallSheet key={sheet.phoneCall?.id ?? 'manual'} phoneCall={sheet.phoneCall ?? null} onCreated={created} onCancel={() => setSheet(null)} onLinked={(id) => { setSheet(null); setSelectedId(id); }} />
            ) : shown ? (
              <CasePanel call={shown} busy={busy} now={Date.now()} onBack={() => setSelectedId(null)} />
            ) : (
              <div className="card">
                <Empty icon="headset" title={t('Zəng gözlənilir')} body="Zəngə cavab verəndə çağırış vərəqəsi burada açılacaq. Zəngsiz çağırış üçün «Yeni çağırış» düyməsini basın." />
              </div>
            )}
          </section>
        </div>
      </main>
      <Softphone showRinging onAnswered={(answered) => setSheet({ phoneCall: answered })} />
    </>
  );
}

// Cavab verilib, amma çağırış yaranmayıb: dispetçer nəticəni seçir (zəng yazılarında protokolun yerində görünür).
function UnresolvedCalls({ items, calls, onOpen }) {
  const phone = usePhone();
  const [repeatFor, setRepeatFor] = useState(null);
  const [target, setTarget] = useState(null);
  const open = calls.filter((call) => call.status !== 'closed');
  return (
    <section className="unresolved" aria-label={t('Nəticəsi seçilməyən zənglər')}>
      <h3>{t('Zəngin nəticəsini seçin')}</h3>
      {items.map((item) => (
        <div key={item.id} className="unresolved-item">
          <div className="row between">
            <strong className="num">{item.number}</strong>
            <small className="muted num">
              {formatTime(item.at)} · {formatDuration(item.seconds)}
            </small>
          </div>
          <div className="chip-set">
            {Object.entries(PHONE_OUTCOMES).map(([key, outcome]) =>
              key === 'repeat' ? (
                <button
                  key={key}
                  type="button"
                  className="chip"
                  aria-pressed={repeatFor === item.id}
                  onClick={() => {
                    if (item.repeat?.callId) phone.setOutcome(item.id, 'repeat', item.repeat.callId).then((saved) => saved && onOpen(item.repeat.callId));
                    else setRepeatFor(repeatFor === item.id ? null : item.id);
                  }}
                >
                  <Icon name={outcome.icon} size={13} /> {item.repeat ? t('Təkrar: {protocol}', { protocol: item.repeat.protocol }) : t(outcome.label)}
                </button>
              ) : (
                <button key={key} type="button" className="chip" onClick={() => phone.setOutcome(item.id, key)}>
                  <Icon name={outcome.icon} size={13} /> {t(outcome.label)}
                </button>
              ),
            )}
          </div>
          {repeatFor === item.id && (
            <div className="row">
              <Select value={target} onChange={setTarget} options={open.map((call) => ({ value: call.id, label: `${call.protocol} · ${call.name}` }))} label="Çağırış" placeholder={t('Açıq çağırışı seçin')} compact />
              <Button size="sm" variant="secondary" disabled={!target} onClick={() => phone.setOutcome(item.id, 'repeat', target).then((saved) => saved && onOpen(target))}>
                {t('Bağla')}
              </Button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
