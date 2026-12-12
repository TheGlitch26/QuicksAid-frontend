import { useCallback, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import TermsModal from './TermsModal';
import { Button, Field, Tabs, PasswordInput } from '../../components/UI';
import { useAuth } from '../../../core/context/AuthContext';
import { useToast } from '../../../core/context/ToastContext';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import SimaAuth from './SimaAuth';
import { useForm } from '../../../core/hooks/useForm';
import { rules } from '../../../core/utils/validation';
import { t } from '../../../core/i18n';
import './Auth.css';

// Giriş axını: login → (qeydiyyat → OTP) və ya (şifrəni unutdum → OTP → yeni şifrə).
// İşçilər (dispetçer, müdir, admin) qeydiyyatdan keçmir: hesabı admin yaradır və xidməti ID ilə şifrə verir.
// audience — hansı ünvandan açılıb (bax: web/portal.js):
//   'citizen'    (/)          — vətəndaş: telefon + şifrə, SİMA, qeydiyyat, şifrə bərpası
//   'dispatcher' (/dispetcer) — əvvəl masa seçilir (Tətbiq · Zəng · Müdir), sonra xidməti ID + şifrə
//   'admin'      (/admin)     — xidməti ID + şifrə + iş telefonuna kod. Ana səhifədə görünmür.
// Vətəndaş və dispetçer girişi eyni səhifədə tab kimi keçir (ünvan da dəyişir).
const PORTAL_TABS = [
  { key: 'citizen', label: 'Vətəndaş', icon: 'user' },
  { key: 'dispatcher', label: 'Dispetçer', icon: 'headset' },
];

// Dispetçer masası. Seçim hesabla yoxlanılır (server): zəng dispetçeri "Tətbiq" seçsə, giriş rədd edilir —
// masanı müdir təyin edir. demo — demo rejimdə həmin masanın hesabı formaya yazılır.
const DESKS = [
  { key: 'app', label: 'Tətbiq', hint: 'Tətbiqdən gələn SOS çağırışları', icon: 'smartphone', demo: 'DSP-0103' },
  { key: 'phone', label: 'Zəng', hint: '103 telefon zəngləri', icon: 'phone', demo: 'DSP-0117' },
  { key: 'manager', label: 'Müdir', hint: 'Növbəyə nəzarət, briqadalar, hesabatlar', icon: 'users', demo: 'MDR-0001' },
];
const DESK_KEY = 'tty.desk'; // bu kompüterdə son seçilən masa (növbəti dəfə hazır gəlir)
const savedDesk = () => {
  try {
    const value = JSON.parse(window.localStorage.getItem(DESK_KEY));
    return DESKS.some((item) => item.key === value) ? value : null;
  } catch {
    return null;
  }
};
const saveDesk = (value) => {
  try {
    window.localStorage.setItem(DESK_KEY, JSON.stringify(value));
  } catch {
    // brauzer yaddaşı bağlıdırsa, növbəti dəfə yenidən seçilir
  }
};

// Demo rejimdə sahələr əvvəlcədən doldurulur.
const DEMO_LOGIN = {
  user: { identifier: '+994 50 555 12 34', password: 'demo1234' },
  admin: { identifier: 'ADM-0001', password: 'admin1234' },
  crew: { identifier: 'TTY-07', password: 'demo1234' },
};
const demoLogin = (role, desk) => (role === 'dispatcher' ? { identifier: DESKS.find((item) => item.key === desk)?.demo ?? '', password: 'demo1234' } : DEMO_LOGIN[role]);

const TITLES = {
  login: ['Xoş gəldiniz', 'Davam etmək üçün hesabınıza daxil olun.'],
  desk: ['Masanı seçin', 'Bu növbədə hansı masada işləyəcəksiniz?'],
  register: ['Hesab yaradın', 'Şəxsiyyətinizi təsdiqləyin: ad, doğum tarixi və şəkil avtomatik doldurulacaq.'],
  registerSima: ['SİMA ilə qeydiyyat', 'Ad, doğum tarixi, şəkil və telefon nömrəsi SİMA-dan avtomatik gəlir.'],
  simaLogin: ['SİMA ilə daxil olun', 'Telefonunuzdakı SİMA tətbiqi ilə təsdiqləyin, şifrə lazım deyil.'],
  registerId: ['Şəxsiyyət vəsiqəsi', 'FİN kodu və seriya nömrəsi vəsiqənin üzərində yazılıb.'],
  registerDetails: ['Məlumatlarınızı yoxlayın', 'Ad, doğum tarixi və şəkil dövlət reyestrindən gəlir və dəyişdirilə bilməz.'],
  otp: ['Kodu daxil edin', 'Telefonunuza 6 rəqəmli təsdiq kodu göndərdik.'],
  forgot: ['Şifrəni bərpa edin', 'Hesabınıza bağlı telefon nömrəsini yazın, sizə kod göndərək.'],
  reset: ['Yeni şifrə', 'Yeni şifrənizi təyin edin.'],
  staffOtp: ['Girişi təsdiqləyin', 'İş telefonunuza 6 rəqəmli kod göndərdik.'],
};

const SCHEMAS = {
  user: { identifier: [rules.required('Telefon nömrəsini yazın.'), rules.phone()], password: [rules.required('Şifrəni yazın.')] },
  staff: { identifier: [rules.required('Xidməti ID-ni yazın.'), rules.serviceId()], password: [rules.required('Şifrəni yazın.')] },
  crew: { identifier: [rules.required('Ekipaj kodunu yazın.'), rules.crewCode()], password: [rules.required('Şifrəni yazın.')] },
  idCard: { fin: [rules.required('FİN kodunu yazın.'), rules.fin()], serial: [rules.required('Seriya nömrəsini yazın.'), rules.idSerial()] },
  register: {
    phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()],
    password: [rules.minLength(8)],
    agree: [rules.checked('Davam etmək üçün şərtlərlə razılaşın.')],
  },
  forgot: { phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()] },
  otp: { otp: [rules.digits(6)] },
  reset: { newPassword: [rules.minLength(8)], confirm: [rules.sameAs('newPassword', 'Şifrələr eyni deyil.')] },
};

function OtpInput({ value, onChange, invalid }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? '');

  const full = digits.every(Boolean);

  const setDigit = (index, raw) => {
    let typed = raw.replace(/\D/g, '');
    const current = digits[index];
    // Doldurulmuş xanaya yeni rəqəm yazılıb (köhnə + yeni = 2 rəqəm): yalnız yenisi götürülür.
    // Əvvəl bu, "yapışdırma" sayılırdı və 6 rəqəmdən sonra yazılan 7-ci rəqəm bütün kodu silirdi.
    if (current && typed.length === 2 && typed.includes(current)) {
      // 6 rəqəm tam yazılıb və sonuncu xanaya əlavə rəqəm gəlir → qəbul edilmir (6-dan artıq yazmaq olmaz).
      if (full && index === 5) return;
      typed = typed[0] === current ? typed[1] : typed[0];
    }
    // Bütün kod bir dəfəyə yapışdırılıbsa (və ya SMS-dən avtomatik doldurulubsa), hamısı paylanır.
    if (typed.length > 1) {
      onChange(typed.slice(0, 6));
      refs.current[Math.min(typed.length, 5)]?.focus();
      return;
    }
    const next = digits.map((item, position) => (position === index ? typed : item)).join('');
    onChange(next);
    if (typed && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <div className="otp-row" role="group" aria-label={t('Təsdiq kodu')}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          className="otp-box"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          value={digit}
          aria-invalid={invalid || undefined}
          aria-label={t('{n}-ci rəqəm', { n: index + 1 })}
          onChange={(event) => setDigit(index, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && !digit && index > 0) refs.current[index - 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <p className="form-error" role="alert">
      <Icon name="alert-circle" size={16} /> {t(message)}
    </p>
  );
}

// onFirstAid: vətəndaş tətbiqində girişsiz «İlk yardım» (təcili vəziyyətdə hesab olmadan da açılsın).
// onPortal(portal): vətəndaş ↔ dispetçer girişinə keçid (ünvan dəyişir).
export default function Auth({ audience = 'citizen', onFirstAid, onPortal }) {
  const { login, loginWithSession, register, requestOtp, verifyIdentity, verifyOtp, resetPassword } = useAuth();
  const { showToast } = useToast();
  const { navigate } = useNavigation();

  const role = audience === 'admin' ? 'admin' : audience === 'crew' ? 'crew' : audience === 'dispatcher' ? 'dispatcher' : 'user';
  const [desk, setDesk] = useState(() => (role === 'dispatcher' ? savedDesk() : null));
  const [showTerms, setShowTerms] = useState(false);
  const [view, setView] = useState(role === 'dispatcher' && !desk ? 'desk' : 'login');
  const [staffPhone, setStaffPhone] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('register');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const isStaff = role !== 'user';
  const loginForm = useForm(demoLogin(role, desk), role === 'crew' ? SCHEMAS.crew : isStaff ? SCHEMAS.staff : SCHEMAS.user);
  const deskInfo = DESKS.find((item) => item.key === desk);
  const staffOtpForm = useForm({ otp: '' }, SCHEMAS.otp);
  const registerForm = useForm({ phone: '', password: '', agree: false }, SCHEMAS.register);
  const idForm = useForm({ fin: '', serial: '' }, SCHEMAS.idCard);
  const [identity, setIdentity] = useState(null);
  const forgotForm = useForm({ phone: '' }, SCHEMAS.forgot);
  const otpForm = useForm({ otp: '' }, SCHEMAS.otp);
  const resetForm = useForm({ newPassword: '', confirm: '' }, SCHEMAS.reset);


  const phone = otpPurpose === 'reset' ? forgotForm.values.phone : registerForm.values.phone;
  const [title, subtitle] = TITLES[view];

  const go = (next) => {
    setFormError(null);
    setView(next);
  };

  const pickDesk = (next) => {
    setDesk(next);
    saveDesk(next);
    loginForm.reset(demoLogin('dispatcher', next));
    go('login');
  };

  // Bütün əməliyyatlar eyni qaydada: yoxla, düyməni kilidlə, API-ni çağır, server xətasını formda göstər.
  const submit = (form, action) => async (event) => {
    event.preventDefault();
    setFormError(null);
    if (form && !form.check()) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setFormError(error?.message || 'Əməliyyat alınmadı. Yenidən cəhd edin.');
    } finally {
      setBusy(false);
    }
  };

  const doLogin = submit(loginForm, async () => {
    const step = await login({ ...loginForm.values, role, ...(role === 'dispatcher' ? { desk } : {}) });
    if (step?.otpRequired) {
      setStaffPhone(step.phone);
      staffOtpForm.reset({ otp: '' });
      go('staffOtp');
      return;
    }
    navigate('home');
  });

  const confirmStaffOtp = submit(staffOtpForm, async () => {
    await login({ ...loginForm.values, role, code: staffOtpForm.values.otp });
  });

  // Qeydiyyat: 1) şəxsiyyət (SİMA və ya vəsiqə) → 2) reyestr məlumatını yoxlamaq + telefon, şifrə → 3) SMS kodu.
  // SİMA-dan gələn nömrə dəyişdirilməyibsə, o artıq təsdiqlidir (SMS kodu lazım deyil).
  const simaPhone = identity?.method === 'sima' && Boolean(identity.phone) && registerForm.values.phone.replace(/\s/g, '') === identity.phone.replace(/\s/g, '');

  // SİMA təsdiqləndi. Qeydiyyatda: reyestr məlumatı + SİMA-dakı telefon → yoxlama ekranı.
  // Girişdə: hesab varsa dərhal daxil olur, yoxdursa eyni məlumatla qeydiyyata keçir.
  const withIdentity = (next) => {
    setIdentity(next);
    registerForm.reset({ phone: next.phone ?? '', password: '', agree: false });
    go('registerDetails');
  };

  const simaRegistered = useCallback((result) => withIdentity(result.identity), []); // eslint-disable-line react-hooks/exhaustive-deps

  const simaLoggedIn = useCallback(
    (result) => {
      if (result.token) {
        loginWithSession(result);
        navigate('home');
        return;
      }
      showToast('Bu şəxsiyyətlə hesab tapılmadı. Qeydiyyatı tamamlayın.');
      withIdentity(result.identity);
    },
    [loginWithSession, navigate, showToast], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const startIdCard = submit(idForm, async () => {
    setIdentity(await verifyIdentity({ method: 'id', fin: idForm.values.fin, serial: idForm.values.serial }));
    go('registerDetails');
  });

  const startRegister = submit(registerForm, async () => {
    // SİMA-dakı nömrə artıq SİMA tərəfindən təsdiqlənib: dəyişdirilməyibsə SMS kodu lazım deyil.
    if (simaPhone) {
      await register({ identityToken: identity.token, phone: registerForm.values.phone, password: registerForm.values.password });
      navigate('home');
      return;
    }
    await requestOtp(registerForm.values.phone);
    setOtpPurpose('register');
    otpForm.reset({ otp: '' });
    go('otp');
  });

  const startReset = submit(forgotForm, async () => {
    await requestOtp(forgotForm.values.phone);
    setOtpPurpose('reset');
    otpForm.reset({ otp: '' });
    go('otp');
  });

  const confirmOtp = submit(otpForm, async () => {
    await verifyOtp(phone, otpForm.values.otp);
    if (otpPurpose === 'reset') {
      go('reset');
      return;
    }
    await register({ identityToken: identity?.token, phone, password: registerForm.values.password });
    navigate('home');
  });

  const saveNewPassword = submit(resetForm, async () => {
    await resetPassword({ phone, code: otpForm.values.otp, password: resetForm.values.newPassword });
    showToast('Şifrə yeniləndi. İndi daxil ola bilərsiniz.');
    go('login');
  });

  const back = () => {
    if (view === 'otp') go(otpPurpose === 'register' ? 'registerDetails' : 'forgot');
    else if (view === 'registerDetails' || view === 'registerSima' || view === 'registerId') go('register');
    else if (view === 'simaLogin') go('login');
    else go('login');
  };

  return (
    <div className="auth">
      <section className="auth-brand">
        <div className="auth-logo">
          <span className="brand-mark">+</span>
          <strong>{t('RTTTYM')}</strong>
          <span>{t(role === 'admin' ? 'Admin paneli' : role === 'crew' ? 'Ekipaj planşeti' : role === 'dispatcher' ? 'Dispetçer paneli' : 'Təcili Tibbi Yardım')}</span>
        </div>
        {role === 'admin' ? (
          <div className="auth-pitch">
            <h1>{t('Admin paneli.')}</h1>
            <ul>
              <li>
                <Icon name="users" size={18} /> {t('İşçi hesabları: yaratmaq, bloklamaq, şifrə sıfırlamaq')}
              </li>
              <li>
                <Icon name="history" size={18} /> {t('Audit jurnalı')}
              </li>
              <li>
                <Icon name="lock" size={18} /> {t('Giriş: xidməti ID, şifrə və iş telefonuna kod')}
              </li>
            </ul>
          </div>
        ) : role === 'crew' ? (
          <div className="auth-pitch">
            <h1>{t('Ekipaj planşeti.')}</h1>
            <ul>
              <li>
                <Icon name="ambulance" size={18} /> {t('Dispetçerin göndərdiyi çağırış dərhal burada')}
              </li>
              <li>
                <Icon name="route" size={18} /> {t('Ünvan, xəstə məlumatı və marşrut')}
              </li>
              <li>
                <Icon name="check" size={18} /> {t('Böyük düymələr: çatdıq, icazə istə, aparırıq, bağla')}
              </li>
            </ul>
          </div>
        ) : role === 'dispatcher' ? (
          <div className="auth-pitch">
            <h1>{t('Dispetçer paneli: tətbiq, zəng və müdir.')}</h1>
            <ul>
              <li>
                <Icon name="pulse" size={18} /> {t('Çağırış növbəsi, qırmızı bayraq xəbərdarlığı')}
              </li>
              <li>
                <Icon name="map" size={18} /> {t('Ekipajlar və xəstəxanalar canlı xəritədə')}
              </li>
              <li>
                <Icon name="lock" size={18} /> {t('Giriş: masanı seçin, sonra xidməti ID və şifrə')}
              </li>
            </ul>
          </div>
        ) : (
          <div className="auth-pitch">
            <h1>{t('Kömək çağırmaq bir toxunuş çəkməlidir.')}</h1>
            <ul>
              <li>
                <Icon name="route" size={18} /> {t('SOS göndərin və ekipajı xəritədə izləyin')}
              </li>
              <li>
                <Icon name="users" size={18} /> {t('Ailəniz dərhal xəbər tutsun')}
              </li>
              <li>
                <Icon name="firstaid" size={18} /> {t('İlk yardım təlimatları, dərmanlarınızı izləyin')}
              </li>
            </ul>
          </div>
        )}
      </section>

      <main className="auth-panel" id="main">
        <div className="auth-card">
          {(role === 'user' || role === 'dispatcher') && (view === 'login' || view === 'desk') && (
            <Tabs items={PORTAL_TABS} value={audience} onChange={(next) => next !== audience && onPortal?.(next)} label="Giriş növü" />
          )}
          {view !== 'login' && view !== 'desk' && (
            <button className="btn-link auth-back" onClick={back}>
              <Icon name="back" size={15} /> {t('Geri')}
            </button>
          )}
          <div className="stack-sm">
            <h2 className="auth-title">{t(title)}</h2>
            <p className="muted">{t(subtitle)}</p>
          </div>

          {view === 'desk' && (
            <div className="desk-pick" role="group" aria-label={t('Masa')}>
              {DESKS.map((item) => (
                <button type="button" key={item.key} data-desk={item.key} className={`desk-card ${desk === item.key ? 'is-on' : ''}`} aria-pressed={desk === item.key} onClick={() => pickDesk(item.key)}>
                  <span className="desk-icon">
                    <Icon name={item.icon} size={22} />
                  </span>
                  <strong>{t(item.label)}</strong>
                  <small>{t(item.hint)}</small>
                </button>
              ))}
            </div>
          )}

          {view === 'login' && (
            <form className="form-stack" onSubmit={doLogin} noValidate>
              {role === 'dispatcher' && deskInfo && (
                <div className="desk-current">
                  <span className="desk-icon">
                    <Icon name={deskInfo.icon} size={18} />
                  </span>
                  <span className="grow">
                    <small className="muted">{t('Masa')}</small>
                    <strong>{t(deskInfo.label)}</strong>
                  </span>
                  <button type="button" className="btn-link" onClick={() => go('desk')}>
                    {t('Dəyiş')}
                  </button>
                </div>
              )}
              <Field label={role === 'crew' ? t('Ekipaj kodu') : isStaff ? t('Xidməti ID') : t('Telefon nömrəsi')} hint={role === 'crew' ? 'Maşının üzərindəki kod, məsələn TTY-07.' : undefined} error={loginForm.errors.identifier}>
                <input {...loginForm.bind('identifier')} autoComplete="username" inputMode={isStaff ? 'text' : 'tel'} />
              </Field>
              <Field label={role === 'crew' ? 'Planşet şifrəsi' : 'Şifrə'} error={loginForm.errors.password}>
                <PasswordInput {...loginForm.bind('password')} autoComplete="current-password" />
              </Field>
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Daxil olunur…') : t('Daxil ol')}
              </Button>
              {!isStaff && (
                <>
                  <div className="or-divider">
                    <span>{t('və ya')}</span>
                  </div>
                  <button type="button" className="btn btn-secondary btn-md btn-block sima-login" onClick={() => go('simaLogin')}>
                    <Icon name="shield" size={18} /> {t('SİMA ilə daxil ol')}
                  </button>
                </>
              )}

              {role === 'user' && (
                <div className="row between wrap">
                  <button type="button" className="btn-link" onClick={() => go('forgot')}>
                    {t('Şifrəni unutdum')}
                  </button>
                  <button type="button" className="btn-link" onClick={() => go('register')}>
                    {t('Qeydiyyatdan keç')}
                  </button>
                </div>
              )}
              {role === 'dispatcher' && (
                <p className="auth-info">
                  <Icon name="lock" size={15} /> {t('Hesabı admin yaradır və sizə xidməti ID ilə şifrə verir. Hesabınız yoxdursa və ya şifrəni unutmusunuzsa, admininizə müraciət edin.')}
                </p>
              )}
              {role === 'admin' && (
                <p className="auth-info">
                  <Icon name="lock" size={15} /> {t('Admin hesabları sistem tərəfindən verilir.')}
                </p>
              )}
              {role === 'crew' && (
                <p className="auth-info">
                  <Icon name="lock" size={15} /> {t('Planşetin şifrəsini admin verir. Növbə bitəndə «Çıxış» basın.')}
                </p>
              )}
              {role === 'admin' && (
                <button type="button" className="btn-link auth-home" onClick={() => onPortal?.('citizen')}>
                  <Icon name="home" size={15} /> {t('Ana səhifəyə qayıt')}
                </button>
              )}
              <p className="auth-note">
                <Icon name="shield" size={15} />{' '}
                {role === 'user' ? t('Demo rejim: yazılmış məlumatla birbaşa daxil ola bilərsiniz.') : t('Demo giriş məlumatı artıq yazılıb.')}
              </p>
            </form>
          )}

          {view === 'register' && (
            <div className="form-stack">
              <button type="button" className="id-method recommended" onClick={() => go('registerSima')}>
                <span className="id-method-icon">
                  <Icon name="shield" size={22} />
                </span>
                <span className="grow">
                  <strong>{t('SİMA ilə')}</strong>
                  <small>{t('Ən sürətli: telefonunuzdakı SİMA tətbiqində bir toxunuşla təsdiq.')}</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
              <button type="button" className="id-method" onClick={() => go('registerId')}>
                <span className="id-method-icon">
                  <Icon name="user" size={22} />
                </span>
                <span className="grow">
                  <strong>{t('Şəxsiyyət vəsiqəsi ilə')}</strong>
                  <small>{t('FİN kodu və vəsiqənin seriya nömrəsi.')}</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
              <p className="auth-note">
                <Icon name="lock" size={15} /> {t('Təcili vəziyyətdə ekipaj sizi düzgün tanısın deyə hər hesab şəxsiyyət vəsiqəsi və telefon nömrəsi ilə təsdiqlənir.')}
              </p>
            </div>
          )}

          {view === 'registerSima' && <SimaAuth purpose="register" onApproved={simaRegistered} onNoSima={() => go('registerId')} />}

          {view === 'simaLogin' && <SimaAuth purpose="login" onApproved={simaLoggedIn} onNoSima={() => go('login')} />}

          {view === 'registerId' && (
            <form className="form-stack" onSubmit={startIdCard} noValidate>
              <Field label="FİN kodu" hint="Vəsiqədəki 7 simvollu kod." error={idForm.errors.fin}>
                <input {...idForm.bind('fin')} className="input-code" maxLength={7} placeholder="5ZK8H2P" autoCapitalize="characters" autoComplete="off" />
              </Field>
              <Field label="Seriya nömrəsi" hint="AZE12345678 (yeni vəsiqə) və ya AA1234567 (köhnə)." error={idForm.errors.serial}>
                <input {...idForm.bind('serial')} className="input-code" maxLength={12} placeholder="AZE12345678" autoCapitalize="characters" autoComplete="off" />
              </Field>
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Yoxlanılır…') : t('Yoxla')}
              </Button>
              <p className="auth-note">
                <Icon name="shield" size={15} /> {t('Demo rejim: düzgün formatda istənilən FİN və seriya qəbul olunur.')}
              </p>
            </form>
          )}

          {view === 'registerDetails' && identity && (
            <form className="form-stack" onSubmit={startRegister} noValidate>
              <div className="id-card">
                <img src={identity.photo} alt={t('Sənəd şəkli')} />
                <dl>
                  <div>
                    <dt>{t('Ad və soyad')}</dt>
                    <dd>{identity.name}</dd>
                  </div>
                  <div>
                    <dt>{t('Doğum tarixi')}</dt>
                    <dd className="num">
                      {identity.birthDate} ({t('{n} yaş', { n: identity.age })})
                    </dd>
                  </div>
                  <div>
                    <dt>{t('FİN')}</dt>
                    <dd className="num">{identity.finMasked}</dd>
                  </div>
                </dl>
                <span className="id-verified">
                  <Icon name="check" size={13} /> {t(identity.method === 'sima' ? 'SİMA ilə təsdiqləndi' : 'Vəsiqə ilə təsdiqləndi')}
                </span>
              </div>
              <Field label="Telefon nömrəsi" hint={simaPhone ? 'SİMA-dakı təsdiqlənmiş nömrə. Dəyişsəniz, yeni nömrəyə SMS kodu göndəriləcək.' : 'Təsdiq kodu bu nömrəyə göndəriləcək.'} error={registerForm.errors.phone}>
                <input {...registerForm.bind('phone')} placeholder="+994 50 123 45 67" inputMode="tel" autoComplete="tel" />
              </Field>
              <Field label="Şifrə" hint="Ən azı 8 simvol. Telefon nömrəsi ilə girmək üçün lazımdır." error={registerForm.errors.password}>
                <PasswordInput {...registerForm.bind('password')} autoComplete="new-password" />
              </Field>
              <div className={`field ${registerForm.errors.agree ? 'has-error' : ''}`}>
                <div className="check-row">
                  <input id="agree-terms" type="checkbox" checked={registerForm.values.agree} onChange={(event) => registerForm.setField('agree', event.target.checked)} />
                  <label htmlFor="agree-terms">
                    {t('Razıyam:')}{' '}
                    <button type="button" className="btn-link terms-link" onClick={() => setShowTerms(true)}>
                      {t('İstifadə şərtləri və məxfilik siyasəti')}
                    </button>
                  </label>
                </div>
                {registerForm.errors.agree && (
                  <small className="field-error" role="alert">
                    <Icon name="alert-circle" size={13} /> {t(registerForm.errors.agree.text)}
                  </small>
                )}
              </div>
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Göndərilir…') : t(simaPhone ? 'Hesab yarat' : 'Kod göndər')}
              </Button>
            </form>
          )}

          {view === 'forgot' && (
            <form className="form-stack" onSubmit={startReset} noValidate>
              <Field label="Telefon nömrəsi" error={forgotForm.errors.phone}>
                <input {...forgotForm.bind('phone')} placeholder="+994 50 123 45 67" inputMode="tel" autoComplete="tel" />
              </Field>
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Göndərilir…') : t('Kod göndər')}
              </Button>
            </form>
          )}

          {view === 'staffOtp' && (
            <form className="form-stack" onSubmit={confirmStaffOtp} noValidate>
              <p className="muted small">{t('Kod göndərildi: {phone}', { phone: staffPhone })}</p>
              <OtpInput value={staffOtpForm.values.otp} onChange={(otp) => staffOtpForm.setField('otp', otp)} invalid={Boolean(staffOtpForm.errors.otp)} />
              {staffOtpForm.errors.otp && (
                <small className="field-error" role="alert">
                  <Icon name="alert-circle" size={13} /> {t(staffOtpForm.errors.otp.text, staffOtpForm.errors.otp.params)}
                </small>
              )}
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Yoxlanılır…') : t('Təsdiqlə və daxil ol')}
              </Button>
              <p className="auth-note">
                <Icon name="shield" size={15} /> {t('Demo rejim: istənilən 6 rəqəmli kod qəbul olunur.')}
              </p>
            </form>
          )}

          {view === 'otp' && (
            <form className="form-stack" onSubmit={confirmOtp} noValidate>
              <p className="muted small">{t('Kod göndərildi: {phone}', { phone })}</p>
              <OtpInput value={otpForm.values.otp} onChange={(otp) => otpForm.setField('otp', otp)} invalid={Boolean(otpForm.errors.otp)} />
              {otpForm.errors.otp && (
                <small className="field-error" role="alert">
                  <Icon name="alert-circle" size={13} /> {t(otpForm.errors.otp.text, otpForm.errors.otp.params)}
                </small>
              )}
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {busy ? t('Yoxlanılır…') : t('Təsdiqlə')}
              </Button>
              <button type="button" className="btn-link" onClick={() => showToast('Kod yenidən göndərildi.')}>
                {t('Kodu yenidən göndər')}
              </button>
              <p className="auth-note">
                <Icon name="shield" size={15} /> {t('Demo rejim: istənilən 6 rəqəmli kod qəbul olunur.')}
              </p>
            </form>
          )}

          {view === 'reset' && (
            <form className="form-stack" onSubmit={saveNewPassword} noValidate>
              <Field label="Yeni şifrə" hint="Ən azı 8 simvol." error={resetForm.errors.newPassword}>
                <PasswordInput {...resetForm.bind('newPassword')} autoComplete="new-password" />
              </Field>
              <Field label="Şifrəni təkrarlayın" error={resetForm.errors.confirm}>
                <PasswordInput {...resetForm.bind('confirm')} autoComplete="new-password" />
              </Field>
              <FormError message={formError} />
              <Button type="submit" block disabled={busy}>
                {t('Şifrəni yenilə')}</Button>
            </form>
          )}

        </div>

        {audience === 'citizen' && (
          // Desktopda bu blok giriş kartından ƏVVƏL göstərilir (CSS order), ekranı sürüşdürmədən görünsün.
          <div className="auth-emergency">
            <span>{t('Təcili vəziyyətdə giriş etmədən zəng edin')}</span>
            <div className="auth-emergency-actions">
              <a className="tel-chip" href="tel:103">103</a>
              <a className="tel-chip" href="tel:113">113</a>
              {onFirstAid && (
                <button type="button" className="btn btn-secondary btn-md auth-first-aid" onClick={onFirstAid}>
                  <Icon name="firstaid" size={17} /> {t('İlk yardım (girişsiz)')}
                </button>
              )}
            </div>
          </div>
        )}
      </main>
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
    </div>
  );
}
