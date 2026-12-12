import { useToast } from '../../core/context/ToastContext';
import Icon from './Icon';
import { t } from '../../core/i18n';

export default function ToastView() {
  const { toast, hideToast } = useToast();
  if (!toast) return null;

  return (
    <div key={toast.id} className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
      <Icon name={toast.tone === 'error' ? 'alert-circle' : 'check'} size={17} />
      <span>{t(toast.message)}</span>
      <button onClick={hideToast} aria-label={t('Bildirişi bağla')}>
        <Icon name="x" size={15} />
      </button>
    </div>
  );
}
