import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { Button } from '../../components/UI';
import { t } from '../../../core/i18n';

// Ritm sayğacı (ürək-ağciyər reanimasiyası): dəqiqədə 110 "tık" səsi + böyüyüb-kiçilən dairə + vibrasiya.
// 30 basqıdan sonra "2 nəfəs verin" fasiləsi (və ya "yalnız basın" rejimi), taymer, hər 2 dəqiqədə növbələşmə xatırlatması.
// Səs tətbiqin özündə yaranır (Web Audio), internet və fayl lazım deyil. Ekran sönməsin deyə Wake Lock istənir.
const BPM = 110;
const BEAT_MS = Math.round(60000 / BPM);
const BREATH_MS = 4000;
const SWAP_SECONDS = 120;

function useClick() {
  const ctxRef = useRef(null);
  const ensure = () => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctxRef.current = AudioCtx ? new AudioCtx() : null;
    }
    ctxRef.current?.resume?.();
    return ctxRef.current;
  };
  const tick = (accent = false, length = 0.05) => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = accent ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + length + 0.02);
  };
  useEffect(() => () => ctxRef.current?.close?.(), []);
  return { ensure, tick };
}

export default function CprTimer({ onClose, sosButton }) {
  const [running, setRunning] = useState(false);
  const [handsOnly, setHandsOnly] = useState(false);
  const [sound, setSound] = useState(true);
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState('compress'); // compress | breathe
  const [seconds, setSeconds] = useState(0);
  const [beat, setBeat] = useState(0);
  const audio = useClick();
  const wakeRef = useRef(null);
  const stateRef = useRef({ count: 0, phase: 'compress', handsOnly, sound });
  stateRef.current.handsOnly = handsOnly;
  stateRef.current.sound = sound;

  // Basqı ritmi
  useEffect(() => {
    if (!running) return undefined;
    let timer;
    const step = () => {
      const state = stateRef.current;
      if (state.phase === 'breathe') return;
      const next = state.count + 1;
      state.count = next;
      setCount(next);
      setBeat((value) => value + 1);
      if (state.sound) audio.tick(next === 30 && !state.handsOnly);
      navigator.vibrate?.(35);
      if (next >= 30 && !state.handsOnly) {
        state.phase = 'breathe';
        setPhase('breathe');
        if (state.sound) setTimeout(() => audio.tick(true, 0.25), 150);
        setTimeout(() => {
          state.phase = 'compress';
          state.count = 0;
          setPhase('compress');
          setCount(0);
        }, BREATH_MS);
      } else if (next >= 30) {
        state.count = 0;
      }
    };
    timer = setInterval(step, BEAT_MS);
    return () => clearInterval(timer);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ümumi vaxt
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  // Ekran sönməsin
  useEffect(() => {
    if (!running) return undefined;
    navigator.wakeLock
      ?.request('screen')
      .then((lock) => {
        wakeRef.current = lock;
      })
      .catch(() => {});
    return () => {
      wakeRef.current?.release?.().catch(() => {});
      wakeRef.current = null;
    };
  }, [running]);

  const start = () => {
    audio.ensure();
    stateRef.current.count = 0;
    stateRef.current.phase = 'compress';
    setCount(0);
    setPhase('compress');
    setRunning(true);
  };
  const stop = () => setRunning(false);
  const reset = () => {
    setRunning(false);
    setSeconds(0);
    setCount(0);
    setPhase('compress');
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const swapDue = running && seconds > 0 && seconds % SWAP_SECONDS < 10 && seconds >= SWAP_SECONDS;

  return (
    <div className="cpr" role="dialog" aria-modal="true" aria-label={t('Ritm sayğacı')}>
      <header className="cpr-top">
        <button className="icon-btn" onClick={onClose} aria-label={t('Bağla')}>
          <Icon name="x" size={20} />
        </button>
        <strong>{t('Ritm sayğacı')}</strong>
        {sosButton}
      </header>

      <div className="cpr-main">
        <div className={`cpr-ring ${phase === 'breathe' ? 'is-breathe' : ''} ${running ? 'is-running' : ''}`}>
          <span key={beat} className={`cpr-pulse ${running && phase === 'compress' ? 'beat' : ''}`} />
          <div className="cpr-center" aria-live="polite">
            {phase === 'breathe' ? (
              <>
                <strong>{t('2 nəfəs verin')}</strong>
                <small>{t('sonra yenidən basın')}</small>
              </>
            ) : (
              <>
                <strong className="num">{running ? count || '·' : '30'}</strong>
                <small>{running ? t('Hər tıkda basın') : t('basqı')}</small>
              </>
            )}
          </div>
        </div>

        <p className="cpr-time num" aria-label={t('Keçən vaxt')}>
          <Icon name="clock" size={16} /> {mm}:{ss} · {t('dəqiqədə {n}', { n: BPM })}
        </p>

        {swapDue && (
          <p className="cpr-swap" role="alert">
            <Icon name="users" size={16} /> {t('2 dəqiqə keçdi: yorulmusunuzsa, basan adamı dəyişin.')}
          </p>
        )}

        <ul className="cpr-tips">
          <li>{t('Əllər sinənin ortasında, qollar düz')}</li>
          <li>{t('5–6 sm dərinliyə basın, sinə tam qalxsın')}</li>
        </ul>
      </div>

      <footer className="cpr-controls">
        <div className="chip-set" role="radiogroup" aria-label={t('Rejim')}>
          <button type="button" className="chip" role="radio" aria-checked={!handsOnly} aria-pressed={!handsOnly} onClick={() => setHandsOnly(false)}>
            {t('30 basqı + 2 nəfəs')}
          </button>
          <button type="button" className="chip" role="radio" aria-checked={handsOnly} aria-pressed={handsOnly} onClick={() => setHandsOnly(true)}>
            {t('Yalnız basın')}
          </button>
          <button type="button" className="chip" aria-pressed={sound} onClick={() => setSound(!sound)}>
            <Icon name={sound ? 'volume' : 'volume-off'} size={14} /> {t(sound ? 'Səs açıq' : 'Səs bağlı')}
          </button>
        </div>
        <div className="row">
          {running ? (
            <Button variant="secondary" icon="pause" onClick={stop} block>
              {t('Dayandır')}
            </Button>
          ) : (
            <Button variant="danger" icon="pulse" onClick={start} block>
              {t(seconds ? 'Davam et' : 'Başla')}
            </Button>
          )}
          {!running && seconds > 0 && (
            <Button variant="ghost" icon="refresh" onClick={reset}>
              {t('Sıfırla')}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
