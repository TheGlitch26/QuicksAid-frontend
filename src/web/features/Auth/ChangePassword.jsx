import { useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Field, PasswordInput } from '../../components/UI';
import { useAuth } from '../../../core/context/AuthContext';
import { useToast } from '../../../core/context/ToastContext';
import { useForm } from '../../../core/hooks/useForm';
import { rules } from '../../../core/utils/validation';
import { t } from '../../../core/i18n';
import './Auth.css';

const SCHEMA = {
  current: [rules.required('Müvəqqəti şifrəni yazın.')],
  next: [rules.minLength(8)],
  confirm: [rules.sameAs('next', 'Şifrələr eyni deyil.')],
};

// İşçinin ilk girişi (və ya admin şifrəni sıfırlayandan sonrakı giriş): müvəqqəti şifrə dəyişdirilməlidir.
export default function ChangePassword() {
  const { user, changePassword, logout } = useAuth();
  const { showToast } = useToast();
  const form = useForm({ current: '', next: '', confirm: '' }, SCHEMA);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);
    if (!form.check()) return;
    setBusy(true);
    try {
      await changePassword({ current: form.values.current, next: form.values.next });
      showToast('Şifrə dəyişdirildi.');
    } catch (error) {
      setFormError(error?.message || 'Əməliyyat alınmadı. Yenidən cəhd edin.');
      setBusy(false);
    }
  };

  return (
    <main className="change-password" id="main">
      <form className="auth-card" onSubmit={submit} noValidate>
        <span className="change-icon">
          <Icon name="lock" size={24} />
        </span>
        <div className="stack-sm">
          <h2 className="auth-title">{t('Yeni şifrə təyin edin')}</h2>
          <p className="muted">{t('{name}, təhlükəsizlik üçün admin verdiyi müvəqqəti şifrəni dəyişməlisiniz.', { name: user.name.split(' ')[0] })}</p>
        </div>
        <Field label="Müvəqqəti şifrə" error={form.errors.current}>
          <PasswordInput {...form.bind('current')} autoComplete="current-password" />
        </Field>
        <Field label="Yeni şifrə" hint="Ən azı 8 simvol." error={form.errors.next}>
          <PasswordInput {...form.bind('next')} autoComplete="new-password" />
        </Field>
        <Field label="Yeni şifrəni təkrarlayın" error={form.errors.confirm}>
          <PasswordInput {...form.bind('confirm')} autoComplete="new-password" />
        </Field>
        {formError && (
          <p className="form-error" role="alert">
            <Icon name="alert-circle" size={16} /> {t(formError)}
          </p>
        )}
        <Button type="submit" variant="accent" block disabled={busy}>
          {busy ? t('Yadda saxlanılır…') : t('Şifrəni dəyiş və davam et')}
        </Button>
        <button type="button" className="btn-link" onClick={logout}>
          {t('Çıxış')}
        </button>
      </form>
    </main>
  );
}
