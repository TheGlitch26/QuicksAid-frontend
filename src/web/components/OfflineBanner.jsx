import Icon from './Icon';
import { useOnline } from '../../core/hooks/useOnline';
import { t } from '../../core/i18n';

// İnternet kəsiləndə bütün ekranların yuxarısında görünür.
export default function OfflineBanner() {
  const online = useOnline();
  if (online) return null;

  return (
    <div className="offline-banner" role="alert">
      <Icon name="alert-circle" size={17} />
      <span className="grow">{t('İnternet yoxdur. Çağırış göndərilə bilməz — təcili halda zəng edin. İlk yardım bələdçisi internetsiz də işləyir.')}</span>
      <a href="tel:103">103</a>
      <a href="tel:113">113</a>
    </div>
  );
}
