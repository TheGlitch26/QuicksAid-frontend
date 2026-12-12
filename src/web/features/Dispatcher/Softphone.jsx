import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Button } from '../../components/UI';
import { usePhone } from '../../../core/context/PhoneContext';
import { formatDuration } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', '#'];
const secondsSince = (iso, now) => (iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000)) : 0);

// Saniyəlik sayğac (zəng müddəti, gözləmə vaxtı).
export function useTicker(active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

// Çalan zəngin kartı: nömrə, gözləmə saniyəsi, tətbiqdə qeydiyyat və təkrar zəng nişanları.
// onReject: "Rədd et" — zəng növbədə başqa hazır dispetçerə keçir.
export function RingingCard({ item, now, onAnswer, onReject }) {
  return (
    <div className="ring-card" role="alert">
      <span className="ring-icon">
        <Icon name="phone" size={18} />
      </span>
      <div className="grow">
        <strong className="num">{item.number}</strong>
        <small className="num">{t('Gözləyir: {time}', { time: formatDuration(secondsSince(item.at, now)) })}</small>
        <span className="row wrap ring-tags">
          {item.registered && (
            <span className="pill pill-blue">
              <Icon name="smartphone" size={12} /> {t('Tətbiqdə qeydiyyatlı')}
            </span>
          )}
          {item.repeat && <span className="pill pill-amber">{t('Təkrar zəng: {n}', { n: item.repeat.count })}</span>}
        </span>
      </div>
      <div className="ring-actions">
        <Button size="sm" variant="accent" icon="phone" onClick={() => onAnswer(item)}>
          {t('Cavab ver')}
        </Button>
        {onReject && (
          <Button size="sm" variant="ghost" icon="phone-off" className="ring-reject" onClick={() => onReject(item)} title={t('Zəng başqa hazır dispetçerə keçəcək')}>
            {t('Rədd et')}
          </Button>
        )}
      </div>
    </div>
  );
}

// Ekranın altındakı zəng paneli (softfon): aktiv zəng, gözlətmə, səssiz, bitir və geri zəng üçün klaviatura.
export default function Softphone({ showRinging = false, onAnswered }) {
  const phone = usePhone();
  const [muted, setMuted] = useState(false);
  const [pad, setPad] = useState(false);
  const [number, setNumber] = useState('');
  const now = useTicker(Boolean(phone.current || phone.ringing.length || phone.held.length));
  const { current } = phone;

  useEffect(() => {
    if (!current) setMuted(false);
  }, [current]);

  const answer = async (item) => {
    const answered = await phone.answer(item.id);
    if (answered) onAnswered?.(answered);
  };

  const dial = async (event) => {
    event.preventDefault();
    if (!number.trim()) return;
    const placed = await phone.dial(number.trim());
    if (placed) {
      setNumber('');
      setPad(false);
    }
  };

  return (
    <footer className="softphone" aria-label={t('Zəng paneli')}>
      {showRinging && phone.ringing[0] && !current && <RingingCard item={phone.ringing[0]} now={now} onAnswer={answer} onReject={(item) => phone.reject(item.id)} />}

      {current ? (
        <div className="sp-line is-live">
          <span className={`sp-dot ${current.state === 'dialing' ? 'is-dialing' : ''}`} aria-hidden="true" />
          <div className="grow">
            <strong className="num">{current.number}</strong>
            <small>
              {current.state === 'dialing' ? t('Zəng edilir…') : t('Danışıq')}
              {current.registered?.name ? ` · ${current.registered.name}` : ''}
              {current.state === 'active' && (
                <>
                  {' · '}
                  <span className="num">{formatDuration(secondsSince(current.answeredAt, now))}</span>
                  <span className="sp-rec">
                    <i /> {t('Yazılır')}
                  </span>
                </>
              )}
            </small>
          </div>
          <div className="sp-actions">
            <button className="sp-btn" onClick={() => phone.hold(current.id, true)} disabled={current.state !== 'active'} aria-label={t('Gözlət')} title={t('Gözlət')}>
              <Icon name="pause" size={18} />
            </button>
            <button className={`sp-btn ${muted ? 'is-on' : ''}`} onClick={() => setMuted(!muted)} aria-pressed={muted} aria-label={t(muted ? 'Səsi aç' : 'Səssiz')} title={t(muted ? 'Səsi aç' : 'Səssiz')}>
              <Icon name={muted ? 'mic-off' : 'mic'} size={18} />
            </button>
            <button className="sp-btn sp-end" onClick={() => phone.end(current.id)} aria-label={t('Zəngi bitir')} title={t('Zəngi bitir')}>
              <Icon name="phone-off" size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div className="sp-line">
          <span className="sp-dot is-idle" aria-hidden="true" />
          <div className="grow">
            <strong>{t('Xətt boşdur')}</strong>
            <small>{showRinging ? t('Yeni zəng gələndə burada görünəcək.') : t('Vətəndaşa geri zəng etmək üçün klaviaturanı açın.')}</small>
          </div>
        </div>
      )}

      {phone.held.map((item) => (
        <div key={item.id} className="sp-held">
          <Icon name="pause" size={14} />
          <span className="num">{item.number}</span>
          <button className="btn-link small" onClick={() => phone.hold(item.id, false)} disabled={Boolean(current)}>
            {t('Davam et')}
          </button>
          <button className="btn-link small danger" onClick={() => phone.end(item.id)}>
            {t('Bitir')}
          </button>
        </div>
      ))}

      <div className="sp-pad-wrap">
        <button className={`sp-btn ${pad ? 'is-on' : ''}`} onClick={() => setPad(!pad)} aria-expanded={pad} aria-label={t('Nömrə yığ')} title={t('Nömrə yığ')}>
          <Icon name="grid" size={18} />
        </button>
        {pad && (
          <form className="sp-pad card" onSubmit={dial}>
            <input className="input num" value={number} onChange={(event) => setNumber(event.target.value)} placeholder="+994 50 000 00 00" aria-label={t('Nömrə')} autoFocus />
            <div className="sp-keys">
              {KEYS.map((key) => (
                <button type="button" key={key} onClick={() => setNumber((value) => value + key)}>
                  {key}
                </button>
              ))}
            </div>
            <Button type="submit" variant="accent" icon="phone" block disabled={!number.trim() || Boolean(current)}>
              {t('Zəng et')}
            </Button>
          </form>
        )}
      </div>
    </footer>
  );
}
