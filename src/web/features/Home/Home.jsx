import Icon from '../../components/Icon';
import { LoadError } from '../../components/UI';
import { useSos } from '../../../core/context/SosContext';
import { useProfile } from '../../../core/context/ProfileContext';
import { useMedications } from '../../../core/context/MedicationContext';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import SosComposer from './SosComposer';
import { ActiveBanner, FamilyAlerts, FamilyStrip, LocationCard } from './HomeWidgets';
import { t } from '../../../core/i18n';
import './Home.css';

export default function Home() {
  const { activeSos, loadError, reload } = useSos();
  const { profile } = useProfile();
  const { nextDose, today } = useMedications();
  const { navigate } = useNavigation();

  return (
    <div className="page-stack home-page">
      <header className="stack-sm">
        <h1>{t('Salam,')}{' '}{profile.name.split(' ')[0]}</h1>
        <p className="muted">{activeSos ? t('Çağırışınız aktivdir. Ekipajı xəritədə izləyə bilərsiniz.') : t('Hər şey qaydasındadır. Lazım olsa, kömək bir toxunuş uzaqlıqdadır.')}</p>
      </header>

      {/* Çağırış göndəriləndə SosComposer səhifədən çıxır, ona görə qeyd və səs növbəti dəfə boş başlayır. */}
      <FamilyAlerts />
      {loadError ? <LoadError inline message={loadError} onRetry={reload} /> : activeSos ? <ActiveBanner call={activeSos} /> : <SosComposer />}


      <div className="home-duo">
        <LocationCard />
        <FamilyStrip call={activeSos} />
      </div>

      <section className="shortcut-grid">
        <button className="card shortcut" onClick={() => navigate('medications')}>
          <span className="shortcut-icon tone-amber">
            <Icon name="pills" size={20} />
          </span>
          <span className="grow">
            <small>{t('Növbəti dərman')}</small>
            <strong>{nextDose ? `${nextDose.time}, ${nextDose.name}` : today.length ? t('Bu günün dərmanları tamamdır') : t('Bu gün dərman yoxdur')}</strong>
          </span>
          <Icon name="chevron" size={16} />
        </button>
        <button className="card shortcut" onClick={() => navigate('firstaid')}>
          <span className="shortcut-icon tone-red">
            <Icon name="firstaid" size={20} />
          </span>
          <span className="grow">
            <small>{t('Ekipaj gələnə qədər')}</small>
            <strong>{t('İlk yardım təlimatları')}</strong>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      </section>

      <section className="direct-call">
        <div>
          <strong>{t('İnternet yoxdur və ya tətbiq işləmir?')}</strong>
          <p className="muted small">{t('Birbaşa təcili yardım xəttinə zəng edin.')}</p>
        </div>
        <div className="row">
          <a className="tel-chip" href="tel:103">103</a>
          <a className="tel-chip" href="tel:113">113</a>
        </div>
      </section>
    </div>
  );
}
