import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { Button } from '../../components/UI';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAuth } from '../../../core/context/AuthContext';
import { t } from '../../../core/i18n';

const POLL_MS = 1500;

// DEMO QR: sorğu id-sindən qurulan naxış (real QR deyil). Real layihədə backend-in verdiyi `qr` mətni QR kitabxanası ilə çəkilir.
function DemoQr({ value }) {
  const size = 25;
  let seed = [...value].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const next = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return seed % 100;
  };
  const finder = (x, y) => [[0, 0], [size - 7, 0], [0, size - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  const finderOn = (x, y) => {
    const [fx, fy] = [[0, 0], [size - 7, 0], [0, size - 7]].find(([ax, ay]) => x >= ax && x < ax + 7 && y >= ay && y < ay + 7);
    const dx = x - fx;
    const dy = y - fy;
    return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
  };
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on = finder(x, y) ? finderOn(x, y) : next() < 45;
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    }
  }
  return (
    <svg className="sima-qr" viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label={t('SİMA üçün QR kod')}>
      <rect x="-2" y="-2" width={size + 4} height={size + 4} fill="#fff" />
      <g fill="#0b1220">{cells}</g>
    </svg>
  );
}

// SİMA ilə giriş / qeydiyyat. FİN və ya vəsiqə soruşulmur: şəxsiyyəti SİMA (üz tanıma) təsdiqləyir.
// Kompüterdə QR kod göstərilir (telefondakı SİMA ilə skan olunur), telefonda isə SİMA tətbiqinə keçid düyməsi.
// purpose: 'login' | 'register'. onApproved(result) — serverin təsdiq cavabı. onNoSima — vəsiqə ilə davam etmək.
export default function SimaAuth({ purpose, onApproved, onNoSima }) {
  const { simaStart, simaStatus } = useAuth();
  const mobile = useMediaQuery('(max-width: 640px)');
  const [request, setRequest] = useState(null);
  const [state, setState] = useState('starting'); // starting | pending | expired | error
  const [error, setError] = useState(null);
  const done = useRef(false);

  const start = useCallback(async () => {
    setState('starting');
    setError(null);
    try {
      const next = await simaStart({ purpose });
      setRequest(next);
      setState('pending');
    } catch (problem) {
      setError(problem.message);
      setState('error');
    }
  }, [purpose, simaStart]);

  useEffect(() => {
    done.current = false;
    start();
    return () => {
      done.current = true;
    };
  }, [start]);

  // Təsdiq gözlənilərkən status hər 1,5 saniyədən bir yoxlanılır.
  useEffect(() => {
    if (state !== 'pending' || !request) return undefined;
    const timer = setInterval(async () => {
      try {
        const result = await simaStatus(request.requestId);
        if (done.current) return;
        if (result.status === 'approved') {
          done.current = true;
          clearInterval(timer);
          onApproved(result);
        } else if (result.status === 'expired' || result.status === 'rejected') {
          clearInterval(timer);
          setState('expired');
        }
      } catch (problem) {
        clearInterval(timer);
        setError(problem.message);
        setState('error');
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [state, request, simaStatus, onApproved]);

  return (
    <div className="form-stack sima-auth">
      {state === 'pending' && request && (
        <>
          {mobile ? (
            <a className="btn btn-accent btn-md btn-block sima-open" href={request.deepLink}>
              <Icon name="shield" size={18} /> {t('SİMA tətbiqini aç')}
            </a>
          ) : (
            <div className="sima-qr-wrap">
              <DemoQr value={request.requestId} />
              <ol className="sima-steps">
                <li>{t('Telefonunuzda SİMA tətbiqini açın')}</li>
                <li>{t('QR kodu skan edin')}</li>
                <li>{t('Üzünüzlə təsdiqləyin')}</li>
              </ol>
            </div>
          )}
          <div className="sima-wait" role="status">
            <span className="sima-pulse">
              <Icon name="phone" size={22} />
            </span>
            <span>
              <strong>{t('SİMA-da təsdiq gözlənilir…')}</strong>
              <small>{t('Təsdiqləyəndən sonra bu ekran özü davam edəcək.')}</small>
            </span>
          </div>
        </>
      )}

      {state === 'starting' && <p className="muted">{t('SİMA sorğusu hazırlanır…')}</p>}

      {(state === 'expired' || state === 'error') && (
        <div className="stack-sm">
          <p className="form-error" role="alert">
            <Icon name="alert-circle" size={16} /> {error ? t(error) : t('Sorğunun vaxtı bitdi və ya imtina edildi.')}
          </p>
          <Button block icon="refresh" onClick={start}>
            {t('Yenidən cəhd et')}
          </Button>
        </div>
      )}

      <button type="button" className="sima-fallback" onClick={onNoSima}>
        <Icon name="user" size={18} />
        <span className="grow">
          <strong>{t('SİMA-nız yoxdur?')}</strong>
          <small>{t(purpose === 'login' ? 'Telefon nömrəsi və şifrə ilə daxil olun və ya vəsiqə ilə qeydiyyatdan keçin.' : 'Şəxsiyyət vəsiqəsi ilə qeydiyyatdan keçin.')}</small>
        </span>
        <Icon name="chevron" size={16} />
      </button>

      <p className="auth-note">
        <Icon name="shield" size={15} /> {t('Demo rejim: SİMA təsdiqi bir neçə saniyəyə avtomatik gəlir.')}
      </p>
    </div>
  );
}
