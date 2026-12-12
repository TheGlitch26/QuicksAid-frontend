import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Button } from '../../components/UI';
import { FIRST_AID, FIRST_AID_REVIEW_NOTE, firstAidById } from '../../../core/data/firstAid';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import { useSos } from '../../../core/context/SosContext';
import { t } from '../../../core/i18n';
import FirstAidArt from './FirstAidArt';
import CprTimer from './CprTimer';
import './FirstAid.css';

// SOS düyməsi: giriş edilibsə SOS pəncərəsi açılır; girişsiz rejimdə birbaşa 103-ə zəng.
function SosLink({ guest, symptomId = 'other', compact = false }) {
  const sos = useSos();
  if (guest || !sos?.openSos) {
    return (
      <a className={`btn btn-danger ${compact ? 'btn-sm' : ''} fa-sos`} href="tel:103">
        <Icon name="phone" size={16} /> {t('103-ə zəng et')}
      </a>
    );
  }
  return (
    <Button variant="danger" size={compact ? 'sm' : undefined} icon="pulse" className="fa-sos" onClick={() => sos.openSos({ symptomId })}>
      {t('SOS göndər')}
    </Button>
  );
}

// İLK YARDIM: kartlar (siyahı + axtarış) → kart (nə vaxt 103, addımlar, etməyin). Girişsiz də açılır (guest).
export default function FirstAid({ guest = false, onExit, initialCard = null }) {
  const nav = useNavigation();
  const startCard = initialCard ?? nav?.params?.card ?? null;
  const [cardId, setCardId] = useState(startCard);
  const [query, setQuery] = useState('');
  const [cpr, setCpr] = useState(false);
  const card = cardId ? firstAidById(cardId) : null;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [cardId]);

  const needle = query.trim().toLowerCase();
  const list = FIRST_AID.filter((item) => !needle || [t(item.title), t(item.short), item.title, item.short].join(' ').toLowerCase().includes(needle));

  if (cpr) return <CprTimer onClose={() => setCpr(false)} sosButton={<SosLink guest={guest} symptomId="infarct" compact />} />;

  return (
    <div className={`page-stack first-aid ${guest ? 'is-guest' : ''}`}>
      <div className="fa-alert" role="note">
        <Icon name="alert-circle" size={18} />
        <span className="grow">{t('Həyat üçün təhlükə varsa, əvvəlcə yardım çağırın, sonra təlimata əməl edin.')}</span>
        <SosLink guest={guest} symptomId={card?.symptoms[0] ?? 'other'} compact />
      </div>

      {card ? (
        <article className="fa-card-page">
          <button className="btn-link fa-back" onClick={() => setCardId(null)}>
            <Icon name="chevron-left" size={16} /> {t('Bütün kartlar')}
          </button>
          <header className={`fa-hero tone-${card.tone}`}>
            <FirstAidArt id={card.id} />
            <div>
              <h1>{t(card.title)}</h1>
              <p className="muted">{t(card.short)}</p>
              {card.tool === 'cpr' && (
                <Button variant="danger" icon="pulse" onClick={() => setCpr(true)}>
                  {t('Ritm sayğacını aç')}
                </Button>
              )}
            </div>
          </header>

          <section className="card fa-call">
            <h2>
              <Icon name="phone" size={18} /> {t('Dərhal 103, əgər:')}
            </h2>
            <ul>
              {card.call103.map((item) => (
                <li key={item}>{t(item)}</li>
              ))}
            </ul>
            <SosLink guest={guest} symptomId={card.symptoms[0] ?? 'other'} />
          </section>

          <section className="card">
            <h2>{t('Nə etməli')}</h2>
            <ol className="fa-steps">
              {card.steps.map((step, index) => (
                <li key={step.title}>
                  <span className="fa-step-no num">{index + 1}</span>
                  <div>
                    <strong>{t(step.title)}</strong>
                    <p>{t(step.text)}</p>
                  </div>
                </li>
              ))}
            </ol>
            {card.note && (
              <p className="fa-note">
                <Icon name="info" size={16} /> {t(card.note)}
              </p>
            )}
          </section>

          <section className="card fa-dont">
            <h2>
              <Icon name="x" size={18} /> {t('Etməyin')}
            </h2>
            <ul>
              {card.dont.map((item) => (
                <li key={item}>{t(item)}</li>
              ))}
            </ul>
          </section>

          <p className="muted small fa-review">{t(FIRST_AID_REVIEW_NOTE)}</p>
        </article>
      ) : (
        <>
          <header className="page-head">
            <div>
              <h1>{t('İlk yardım')}</h1>
              <p>{t('Ekipaj gələnə qədər nə etməli: addım-addım təlimat. İnternetsiz də açılır.')}</p>
            </div>
            {guest && onExit && (
              <Button variant="secondary" icon="chevron-left" onClick={onExit}>
                {t('Girişə qayıt')}
              </Button>
            )}
          </header>
          <label className="search-box fa-search">
            <Icon name="search" size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Axtarın: yanıq, boğulma, qanaxma…')} aria-label={t('İlk yardım kartlarında axtar')} />
          </label>
          <button className="card fa-cpr-banner" onClick={() => setCpr(true)}>
            <span className="fa-cpr-icon">
              <Icon name="pulse" size={22} />
            </span>
            <span className="grow">
              <strong>{t('Ritm sayğacı')}</strong>
              <small>{t('Ürək masajı üçün səs və görüntü ilə tempi saxlayır: dəqiqədə 110 basqı')}</small>
            </span>
            <Icon name="chevron" size={16} />
          </button>
          {list.length === 0 ? (
            <p className="muted">{t('Heç nə tapılmadı')}</p>
          ) : (
            <ul className="fa-grid">
              {list.map((item) => (
                <li key={item.id}>
                  <button className={`card fa-tile tone-${item.tone}`} onClick={() => setCardId(item.id)}>
                    <FirstAidArt id={item.id} />
                    <strong>{t(item.title)}</strong>
                    <small>{t(item.short)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small fa-review">{t(FIRST_AID_REVIEW_NOTE)}</p>
        </>
      )}
    </div>
  );
}
