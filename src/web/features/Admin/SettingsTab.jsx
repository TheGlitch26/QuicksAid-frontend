import { SectionHeading, StatusPill } from '../../components/UI';
import { t } from '../../../core/i18n';

// Sistem ayarları. İşçi hesablarını yalnız admin yaradır: dispetçer və müdir özü müraciət edə bilməz.
export default function SettingsTab() {

  return (
    <div className="stack">
      <section className="card stack-sm">
        <SectionHeading title={t('Hesab yaratma qaydası')} />
        <div className="list-row">
          <div className="grow">
            <strong>{t('Hesabları yalnız admin yaradır')}</strong>
            <small>{t('Admin işçiyə xidməti ID və müvəqqəti şifrə verir, işçi təsdiq gözləmədən daxil olur. Dispetçer özü hesab üçün müraciət edə bilməz.')}</small>
          </div>
          <StatusPill tone="green">{t('Həmişə aktiv')}</StatusPill>
        </div>
      </section>

      <section className="card stack-sm">
        <SectionHeading title={t('Təhlükəsizlik')} />
        <div className="list-row">
          <div className="grow">
            <strong>{t('İlk girişdə şifrə dəyişmək məcburidir')}</strong>
            <small>{t('Dəvət və ya şifrə sıfırlamadan sonra işçi müvəqqəti şifrəni öz şifrəsi ilə əvəz etməlidir.')}</small>
          </div>
          <StatusPill tone="green">{t('Həmişə aktiv')}</StatusPill>
        </div>
        <div className="list-row">
          <div className="grow">
            <strong>{t('İki addımlı təsdiq (SMS və ya authenticator)')}</strong>
            <small>{t('Backend qoşulandan sonra aktivləşdiriləcək.')}</small>
          </div>
          <StatusPill>{t('Tezliklə')}</StatusPill>
        </div>
      </section>
    </div>
  );
}
