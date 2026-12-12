import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import GeoMap from '../../components/GeoMap';
import Select from '../../components/Select';
import { Button, Empty, LoadError, Modal, Splash } from '../../components/UI';
import { LevelBadge, StatePill } from '../../components/CallState';
import { useAuth } from '../../../core/context/AuthContext';
import { useSos } from '../../../core/context/SosContext';
import { useSettings } from '../../../core/context/SettingsContext';
import { CREW_STEPS } from '../../../core/data/callStatus';
import { GENDERS, serviceOf } from '../../../core/data/reference';
import { playAlert } from '../../../core/services/alerts';
import { formatEta, formatTime } from '../../../core/utils/format';
import { LANGUAGES, t } from '../../../core/i18n';
import { useResolvedTheme } from '../../styles/applyTheme';
import './Crew.css';

// EKİPAJ (HƏKİM) PLANŞETİ — /ekipaj.
// Ekipaj maşındakı planşetdən ekipaj kodu (TTY-07) və planşet şifrəsi ilə daxil olur. Ekranda:
// - dispetçerin göndərdiyi aktiv çağırış: xəstə, şikayət, ünvan (mərtəbə, mənzil, çağıranın qeydi), telefon, tibbi məlumat, xəritə;
// - böyük addım düymələri: Çatdıq → Yerində yardım göstərildi — bağla / Xəstəxanaya aparmaq lazımdır — icazə istə →
//   (dispetçer xəstəxananı seçir) → Xəstəxanaya aparırıq → Təhvil verdim — bağla.
// Xəstəxana icazəsini, imtina vərəqəsini və ehtiyat halında əl ilə bağlamanı dispetçer edir (core/data/callStatus.js → CREW_STEPS).
const ACTIVE = ['on-way', 'arrived', 'hosp-request', 'hosp-selected', 'transporting'];
const LANGUAGE_OPTIONS = LANGUAGES.map((item) => ({ value: item.code, label: item.label }));
const DAY_MS = 24 * 60 * 60 * 1000;

// Hər status üçün planşetdə yuxarıda görünən qısa izah.
const STAGE_TEXT = {
  'on-way': { title: 'Ünvana gedirsiniz', hint: 'Çatanda «Çatdıq» basın.' },
  arrived: { title: 'Xəstənin yanındasınız', hint: 'Yerində yardım kifayətdirsə, çağırışı bağlayın. Xəstəxanaya aparmaq lazımdırsa, dispetçerdən icazə istəyin.' },
  'hosp-request': { title: 'İcazə gözlənilir', hint: 'Dispetçer xəstəxananı seçir. Cavab gələndə burada görünəcək.' },
  'hosp-selected': { title: 'İcazə verildi', hint: 'Xəstəni götürüb yola düşəndə «Xəstəxanaya aparırıq» basın.' },
  transporting: { title: 'Xəstəxanaya aparırsınız', hint: 'Xəstəni qəbul şöbəsinə təhvil verəndən sonra çağırışı bağlayın.' },
};

function Header({ unit, busy }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, lang, setLang } = useSettings();
  const shown = useResolvedTheme(theme);
  return (
    <header className="crew-head">
      <div className="crew-brand">
        <span className="brand-mark">+</span>
        <div>
          <strong>
            {t('Ekipaj')} {user.unitId}
          </strong>
          <small>{unit ? `${t(unit.type)} · ${t(unit.crew)}` : t('Ekipaj planşeti')}</small>
        </div>
      </div>
      <span className={`crew-status ${busy ? 'is-busy' : 'is-free'}`}>
        <span className="status-dot" /> {t(busy ? 'Çağırışda' : 'Boş')}
      </span>
      <div className="crew-tools">
        <button type="button" className="icon-btn" onClick={() => toggleTheme(shown)} aria-label={shown === 'light' ? t('Qaranlıq rejimə keç') : t('Açıq rejimə keç')}>
          <Icon name={shown === 'light' ? 'moon' : 'sun'} size={18} />
        </button>
        <Select compact align="end" value={lang} onChange={setLang} options={LANGUAGE_OPTIONS} label={t('Dil')} />
        <button type="button" className="icon-btn" onClick={logout} aria-label={t('Çıxış')} title={t('Çıxış')}>
          <Icon name="logout" size={18} />
        </button>
      </div>
    </header>
  );
}

// Xəstə, ünvan və tibbi məlumat — həkimin yolda oxuması üçün böyük şriftlə.
function CallInfo({ call }) {
  const gender = GENDERS.find((item) => item.value === call.gender)?.label;
  const address = call.address ?? {};
  const details = [address.block && t('Korpus {n}', { n: address.block }), address.floor && t('Mərtəbə {n}', { n: address.floor }), address.apt && t('Mənzil {n}', { n: address.apt })].filter(Boolean);
  const phone = call.callerPhone || call.phone;
  return (
    <section className="card crew-info">
      <div className="crew-patient">
        <LevelBadge call={call} size="lg" />
        <div className="grow">
          <h2>{t(call.symptom)}</h2>
          <p>
            <strong>{call.name}</strong>
            {call.age != null && `, ${t('{n} yaş', { n: call.age })}`}
            {gender && `, ${t(gender)}`}
          </p>
          <small className="muted num">
            {t('Protokol')} {call.protocol} · {formatTime(call.createdAt)}
          </small>
        </div>
      </div>

      <dl className="crew-facts">
        <div className="crew-address">
          <dt>
            <Icon name="location" size={16} /> {t('Ünvan')}
          </dt>
          <dd>
            <strong>{call.location}</strong>
            {details.length > 0 && <span>{details.join(', ')}</span>}
            {address.landmark && <span>{t('Oriyentir: {text}', { text: address.landmark })}</span>}
            {call.forOther?.addressNote && <span className="crew-note">{t('Çağıranın qeydi: {text}', { text: call.forOther.addressNote })}</span>}
          </dd>
        </div>
        {phone && (
          <div>
            <dt>
              <Icon name="phone" size={16} /> {t(call.callerName ? 'Çağıran' : 'Xəstənin telefonu')}
            </dt>
            <dd>
              {call.callerName && <span>{call.callerName}</span>}
              <a className="btn btn-secondary btn-sm crew-call" href={`tel:${phone.replace(/\s/g, '')}`}>
                <Icon name="phone" size={15} /> <span className="num">{phone}</span>
              </a>
            </dd>
          </div>
        )}
        {call.note && (
          <div>
            <dt>
              <Icon name="message" size={16} /> {t('Qeyd')}
            </dt>
            <dd>{call.note}</dd>
          </div>
        )}
        {call.notes?.length > 0 && (
          <div>
            <dt>
              <Icon name="headset" size={16} /> {t('Dispetçerin qeydləri')}
            </dt>
            <dd>
              {call.notes.map((item) => (
                <span key={item.id}>{item.text}</span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      <section className="crew-medical">
        <h3>{t('Tibbi məlumat')}</h3>
        {call.medical ? (
          <dl>
            <div>
              <dt>{t('Qan qrupu')}</dt>
              <dd className="num">{call.medical.blood || '—'}</dd>
            </div>
            <div>
              <dt>{t('Allergiyalar')}</dt>
              <dd className={call.medical.allergies && call.medical.allergies !== 'Yoxdur' ? 'is-warn' : ''}>{call.medical.allergies || t('Yoxdur')}</dd>
            </div>
            <div>
              <dt>{t('Xroniki xəstəliklər')}</dt>
              <dd>{call.medical.conditions || t('Yoxdur')}</dd>
            </div>
            {call.medical.permanentMedications && (
              <div>
                <dt>{t('Daimi dərmanlar')}</dt>
                <dd>{call.medical.permanentMedications}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="muted">{t('Tibbi məlumat paylaşılmayıb.')}</p>
        )}
      </section>
    </section>
  );
}

// Böyük addım düymələri. Bağlamaq geri qaytarılmır, ona görə təsdiq istənir.
function Steps({ call, hospital }) {
  const { updateCall } = useSos();
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const steps = CREW_STEPS[call.status] ?? [];
  const stage = STAGE_TEXT[call.status];
  const denied = call.status === 'arrived' && call.events?.at(-1)?.type === 'hosp-denied';

  const send = async (step) => {
    setConfirming(null);
    setBusy(true);
    await updateCall(call.id, { status: step.status, ...(step.outcome ? { outcome: step.outcome } : {}) }, t(step.status === 'closed' ? 'Çağırış bağlandı.' : 'Qeyd olundu: {step}', { step: t(step.label) }));
    setBusy(false);
  };

  return (
    <section className={`card crew-steps stage-${call.status}`} aria-live="polite">
      <div className="crew-stage">
        <StatePill call={call} />
        <h2>{t(stage.title)}</h2>
        <p className="muted">{t(stage.hint)}</p>
        {call.status === 'on-way' && call.eta != null && (
          <p className="crew-eta">
            <Icon name="clock" size={16} /> {t('Təxmini yol: {eta}', { eta: formatEta(call.eta) })}
          </p>
        )}
        {denied && (
          <p className="crew-alert" role="alert">
            <Icon name="alert-circle" size={16} /> {t('Dispetçer hospitalizasiyaya icazə vermədi: yerində yardım göstərin.')}
          </p>
        )}
        {['hosp-selected', 'transporting'].includes(call.status) && hospital && (
          <p className="crew-hospital">
            <Icon name="cross" size={18} /> <strong>{hospital.short}</strong>
            {hospital.address && <small className="muted">{hospital.address}</small>}
          </p>
        )}
        {call.status === 'hosp-request' && (
          <p className="crew-wait">
            <span className="crew-spinner" aria-hidden="true" /> {t('Dispetçerin cavabı gözlənilir…')}
          </p>
        )}
      </div>
      {steps.length > 0 && (
        <div className="crew-actions">
          {steps.map((step) => (
            <button key={`${step.status}-${step.outcome ?? ''}`} type="button" className={`crew-btn tone-${step.tone}`} disabled={busy} onClick={() => (step.confirm ? setConfirming(step) : send(step))}>
              <Icon name={step.icon} size={26} />
              <span>{t(step.label)}</span>
            </button>
          ))}
        </div>
      )}

      {confirming && (
        <Modal
          title={t('Çağırışı bağlamaq')}
          onClose={() => setConfirming(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirming(null)}>
                {t('Ləğv et')}
              </Button>
              <Button variant="accent" icon="check" onClick={() => send(confirming)}>
                {t('Bəli, bağla')}
              </Button>
            </>
          }
        >
          <p className="crew-confirm">{t(confirming.outcome === 'hospitalized' ? 'Xəstə xəstəxanaya təhvil verildi?' : 'Yerində yardım göstərildi, çağırış bağlansın?')}</p>
          <p className="muted small">{t('Bağlanandan sonra dəyişmək olmur. Səhv basılıbsa, dispetçerə ratsiya ilə bildirin.')}</p>
        </Modal>
      )}
    </section>
  );
}

function Timeline({ call }) {
  return (
    <details className="card crew-timeline">
      <summary>
        <Icon name="history" size={16} /> {t('Vaxt xətti')} <span className="count num">{call.events?.length ?? 0}</span>
      </summary>
      <ol>
        {(call.events ?? []).map((item) => (
          <li key={item.id}>
            <time className="num">{formatTime(item.at)}</time>
            <span>{t(item.text, item.params)}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Idle({ done }) {
  return (
    <div className="crew-idle">
      <section className="card crew-ready">
        <span className="crew-ready-icon">
          <Icon name="ambulance" size={40} />
        </span>
        <h2>{t('Hazırsınız')}</h2>
        <p className="muted">{t('Dispetçer çağırış göndərəndə burada görünəcək və səs siqnalı gələcək.')}</p>
      </section>
      <section className="card">
        <h3>{t('Son 24 saat')}</h3>
        {done.length === 0 ? (
          <Empty icon="history" title={t('Hələ bağlanmış çağırış yoxdur')} />
        ) : (
          <ul className="crew-done">
            {done.map((call) => (
              <li key={call.id}>
                <LevelBadge call={call} size="xs" />
                <span className="grow">
                  <strong>{t(call.symptom)}</strong>
                  <small className="muted">
                    {call.name} · {call.location}
                  </small>
                </span>
                <StatePill call={call} />
                <time className="num muted">{formatTime(call.createdAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function Crew() {
  const { user } = useAuth();
  const { calls, loading, loadError, reload, hospitalById, ambulanceById } = useSos();
  const unit = ambulanceById(user.unitId);
  const active = useMemo(() => calls.filter((call) => ACTIVE.includes(call.status)).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0] ?? null, [calls]);
  const done = useMemo(() => calls.filter((call) => call.status === 'closed' && Date.now() - new Date(call.createdAt).getTime() < DAY_MS).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [calls]);

  // Yeni çağırış gələndə səs siqnalı (planşet maşında, həkim ekrana baxmaya bilər).
  const seen = useRef(null);
  useEffect(() => {
    if (loading) return;
    if (seen.current && active && !seen.current.has(active.id)) playAlert('high');
    seen.current = new Set(calls.map((call) => call.id));
  }, [calls, active, loading]);

  useEffect(() => {
    document.title = active ? `● ${t('Çağırış')} — ${user.unitId}` : `${t('Ekipaj')} ${user.unitId} — RTTTYM`;
  }, [active, user.unitId]);

  if (loadError) return <LoadError message={loadError} onRetry={reload} />;
  if (loading) return <Splash />;

  const hospital = active ? hospitalById(active.hospitalId) : null;
  const toHospital = active && ['hosp-selected', 'transporting'].includes(active.status) && hospital;
  const service = active ? serviceOf(active) : null;

  return (
    <div className="crew">
      <Header unit={unit} busy={Boolean(active)} />
      <main className="crew-main" id="main">
        {active ? (
          <div className="crew-grid">
            <div className="crew-col">
              <Steps call={active} hospital={hospital} />
              <CallInfo call={active} />
            </div>
            <div className="crew-col">
              <div className="card crew-map">
                <GeoMap
                  label={t('Marşrut')}
                  points={[
                    { id: 'call', lat: active.lat, lng: active.lng, x: active.x, y: active.y, tone: 'call', icon: 'location', label: t('Hadisə yeri') },
                    ...(unit ? [{ ...unit, tone: 'ambulance', icon: service.icon, label: `${t(service.label)} ${unit.id}` }] : []),
                    ...(toHospital ? [{ ...hospital, tone: hospital.type, icon: 'cross', label: hospital.short }] : []),
                  ]}
                  route={toHospital ? [active, hospital] : unit && active.status === 'on-way' ? [unit, active] : null}
                />
              </div>
              <Timeline call={active} />
            </div>
          </div>
        ) : (
          <Idle done={done} />
        )}
      </main>
    </div>
  );
}
