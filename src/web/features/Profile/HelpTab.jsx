import { useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Field, SectionHeading } from '../../components/UI';
import { useProfile } from '../../../core/context/ProfileContext';
import { formatDate, formatTime } from '../../../core/utils/format';
import { t } from '../../../core/i18n';
import TermsModal from '../Auth/TermsModal';

// Tez-tez verilən suallar — rəsmi üslubda, mövzulara görə qruplaşdırılıb.
const FAQ_GROUPS = [
  {
    title: 'Təcili tibbi yardım çağırışı',
    items: [
      {
        q: 'Təcili tibbi yardım çağırışı necə göndərilir?',
        a: 'Ana səhifədə vəziyyəti ən dəqiq ifadə edən şikayəti seçin və «SOS» düyməsini sıxın. Açılan pəncərədə xidmətin növünü təsdiq etdikdən sonra «Göndər» düyməsini sıxın. Çağırış dərhal növbətçi dispetçerə ötürülür, qəbul edildiyi barədə isə Sizə bildiriş göndərilir.',
      },
      {
        q: 'İnternet bağlantısı olmadıqda necə hərəkət etməliyəm?',
        a: 'İnternet bağlantısı olmadıqda çağırış tətbiq vasitəsilə göndərilə bilmir. Belə halda dərhal 103 (təcili tibbi yardım) və ya 113 (təcili xidmətlərin vahid nömrəsi) nömrəsinə zəng edin.',
      },
      {
        q: 'Çağırış göndərildikdən sonra hansı məlumatlar təqdim olunur?',
        a: 'Çağırış qəbul edildikdən sonra ekipajın xəritədə yeri, təxmini çatma müddəti və ekipajla əlaqə imkanı göstərilir. Ekipaj ünvanı müəyyən edə bilmədikdə onunla birbaşa telefon və ya mesaj vasitəsilə əlaqə saxlaya bilərsiniz.',
      },
    ],
  },
  {
    title: 'Şəxsi və tibbi məlumatlar',
    items: [
      {
        q: 'Məkan məlumatım kimə və nə vaxt ötürülür?',
        a: 'Məkan məlumatınız yalnız aktiv çağırış zamanı dispetçerə, təyin olunmuş ekipaja və razılıq verdiyiniz ailə üzvlərinə ötürülür. Paylaşma qaydasını «Profil → Ayarlar» bölməsində dəyişə bilərsiniz.',
      },
      {
        q: 'Tibbi məlumatlarım kimə göstərilir?',
        a: 'Qan qrupu, allergiyalar, xroniki xəstəliklər və daimi qəbul etdiyiniz dərmanlar yalnız çağırış zamanı dispetçer və ekipaj tərəfindən görülür. Tibbi məlumatların paylaşılmasını profilinizdə söndürə bilərsiniz.',
      },
      {
        q: 'Tibbi tarixçəmə özüm qeyd əlavə edə bilərəmmi?',
        a: 'Xeyr. Tibbi tarixçə (müayinə nəticələri, diaqnozlar, reseptlər) müayinədən sonra tibbi müəssisə tərəfindən sistemə daxil edilir və yalnız oxunma rejimində təqdim olunur.',
      },
      {
        q: 'Şəxsiyyət vəsiqəsi məlumatlarım nə üçün tələb olunur?',
        a: 'Təcili hallarda şəxsin düzgün müəyyənləşdirilməsi üçün hesab şəxsiyyət vəsiqəsi (və ya SİMA) və mobil nömrə ilə təsdiqlənir. Ad, doğum tarixi və sənəd şəkli dövlət reyestrindən alınır və dəyişdirilə bilməz.',
      },
    ],
  },
  {
    title: 'Dərmanlar və ilk yardım',
    items: [
      {
        q: 'Dərman qəbulu xatırlatması necə təyin edilir?',
        a: '«Dərmanlar» bölməsində dərmanın adını, dozasını, gün ərzində qəbul sayını, hər qəbulun vaxtını və müalicə müddətini qeyd edin. Müəyyən olunmuş vaxtda Sizə bildiriş göndəriləcək. Müalicə müddəti başa çatdıqda xatırlatmalar avtomatik dayandırılır.',
      },
      {
        q: '«İlk yardım» bölməsindən necə istifadə edilir?',
        a: '«İlk yardım» bölməsində ən çox rast gəlinən təcili vəziyyətlər üzrə addım-addım təlimatlar yerləşdirilib. Hər təlimatda 103-ə nə vaxt müraciət etməli, nə etməli və nə etməməli olduğunuz göstərilir. Bölmə hesaba daxil olmadan və internet bağlantısı olmadan da açılır. Təlimatlar həkim müayinəsini əvəz etmir.',
      },
    ],
  },
  {
    title: 'Hesab və təhlükəsizlik',
    items: [
      {
        q: 'Şifrəmi unutmuşam. Necə bərpa edə bilərəm?',
        a: 'Giriş səhifəsində «Şifrəni unutdum» düyməsini sıxın və mobil nömrənizə göndərilən təsdiq kodu ilə yeni şifrə təyin edin. Alternativ olaraq SİMA vasitəsilə daxil ola bilərsiniz.',
      },
      {
        q: 'Tətbiqi mobil cihaza necə quraşdırmaq olar?',
        a: 'Android cihazlarında və kompüterdə Chrome brauzerində «Tətbiqi quraşdır» düyməsini sıxın. iPhone cihazlarında Safari brauzerində «Paylaş», daha sonra «Ana ekrana əlavə et» seçimini edin.',
      },
    ],
  },
];
const FAQ = FAQ_GROUPS.flatMap((group) => group.items);

// Sual siyahısı: klik və ya Enter ilə açılır, ↑ ↓ ilə gəzilir, X və ya Esc ilə bağlanır.
function Faq() {
  const [open, setOpen] = useState(null);
  const refs = useRef([]);

  const focusAt = (index) => refs.current[(index + FAQ.length) % FAQ.length]?.focus();

  const onKey = (event, index) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === 'Escape') {
      setOpen(null);
    }
  };

  let index = -1;
  return (
    <div className="faq-wrap">
      {FAQ_GROUPS.map((group) => (
        <div key={group.title} className="faq-group">
          <h4 className="faq-group-title">{t(group.title)}</h4>
          <ul className="faq" role="list">
            {group.items.map((item) => {
              index += 1;
              const at = index;
              const isOpen = open === at;
              return (
                <li key={item.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    ref={(element) => (refs.current[at] = element)}
                    className="faq-q"
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${at}`}
                    onKeyDown={(event) => onKey(event, at)}
                    onClick={() => setOpen(isOpen ? null : at)}
                  >
                    <span>{t(item.q)}</span>
                    <span className="faq-toggle" aria-hidden="true">
                      <Icon name={isOpen ? 'x' : 'plus'} size={18} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="faq-a" id={`faq-a-${at}`}>
                      <p>{t(item.a)}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

// Hər növün öz nümunə mətni var (mövzu və təsvir sahələrində).
const TYPES = [
  {
    key: 'idea',
    label: 'Təklif',
    subject: 'Məsələn, dərman siyahısına şəkil əlavə etmək imkanı',
    text: 'Təklifinizi ətraflı yazın: nəyi əlavə etmək və ya dəyişmək lazımdır və bu, istifadəçilərə hansı faydanı verəcək.',
  },
  {
    key: 'technical',
    label: 'Texniki nasazlıq',
    subject: 'Məsələn, dərman xatırlatması vaxtında gəlmir',
    text: 'Nasazlığı ətraflı təsvir edin: hansı bölmədə və nə vaxt baş verdi, hansı addımları atdınız və nə gözləyirdiniz.',
  },
  {
    key: 'complaint',
    label: 'Şikayət',
    subject: 'Məsələn, ekipajın gecikməsi barədə',
    text: 'Şikayətinizin mahiyyətini ətraflı yazın: hadisənin tarixi və vaxtı, çağırış nömrəsi (varsa) və baş verənlər.',
  },
];
const MIN_TEXT = 20;
const MAX_TEXT = 1000;
const EMPTY = { type: 'idea', subject: '', text: '', email: '', consent: false };

// Müraciət forması (demo: serverə göndərilmir, qeydiyyat nömrəsi yerli yaradılır).
function Appeal() {
  const { profile } = useProfile();
  const [form, setForm] = useState(() => ({ ...EMPTY, email: profile?.email ?? '' }));
  const current = TYPES.find((item) => item.key === form.type) ?? TYPES[0];
  const [errors, setErrors] = useState({});
  const [receipt, setReceipt] = useState(null);
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  const send = (event) => {
    event.preventDefault();
    const found = {};
    if (!form.subject.trim()) found.subject = 'Müraciətin mövzusunu qeyd edin.';
    if (form.text.trim().length < MIN_TEXT) found.text = t('Müraciətin mətni ən azı {n} simvoldan ibarət olmalıdır.', { n: MIN_TEXT });
    if (!form.email.trim()) found.email = 'Cavab göndəriləcək e-poçt ünvanını qeyd edin.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'E-poçt ünvanını düzgün qeyd edin.';
    if (!form.consent) found.consent = 'Davam etmək üçün razılığınızı təsdiq edin.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const now = new Date();
    setReceipt({ number: `RT-${now.getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`, at: now.toISOString(), type: current.label, email: form.email.trim() });
    setForm((previous) => ({ ...EMPTY, email: previous.email }));
  };

  const error = (key) => (errors[key] ? { text: errors[key] } : null);

  if (receipt) {
    return (
      <section className="card appeal-receipt" role="status">
        <span className="appeal-receipt-icon">
          <Icon name="check" size={24} />
        </span>
        <h3>{t('Müraciətiniz qəbul edildi')}</h3>
        <dl className="appeal-facts">
          <div>
            <dt>{t('Qeydiyyat nömrəsi')}</dt>
            <dd className="num">{receipt.number}</dd>
          </div>
          <div>
            <dt>{t('Müraciətin növü')}</dt>
            <dd>{t(receipt.type)}</dd>
          </div>
          <div>
            <dt>{t('Tarix')}</dt>
            <dd className="num">
              {formatDate(receipt.at)}, {formatTime(receipt.at)}
            </dd>
          </div>
        </dl>
        <p className="muted small">{t('Müraciətinizə baxılmasının nəticəsi barədə Sizə {email} ünvanına məlumat göndəriləcək. Qeydiyyat nömrəsini saxlamağınız tövsiyə olunur.', { email: receipt.email })}</p>
        <Button variant="secondary" onClick={() => setReceipt(null)}>
          {t('Yeni müraciət')}
        </Button>
      </section>
    );
  }

  return (
    <form className="card form-stack appeal-form" onSubmit={send} noValidate>
      <SectionHeading title={t('Müraciət göndərin')} description={t('Tətbiqin işi ilə bağlı təklif, texniki nasazlıq və ya şikayətinizi bu forma vasitəsilə təqdim edə bilərsiniz.')} />
      <p className="appeal-warning">
        <Icon name="alert-circle" size={16} /> {t('Təcili tibbi yardım tələb olunan hallarda bu formadan istifadə etməyin — 103 nömrəsinə zəng edin.')}
      </p>

      <Field label="Müraciətin növü" group>
        <div className="chip-set" role="radiogroup" aria-label={t('Müraciətin növü')}>
          {TYPES.map((item) => (
            <button key={item.key} type="button" role="radio" aria-checked={form.type === item.key} className="chip" aria-pressed={form.type === item.key} onClick={() => set({ type: item.key })}>
              {t(item.label)}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Müraciətin mövzusu" error={error('subject')}>
        <input value={form.subject} maxLength={120} onChange={(event) => set({ subject: event.target.value })} placeholder={t(current.subject)} />
      </Field>
      <Field label="Müraciətin mətni" hint={t('{n} / {max} simvol', { n: form.text.length, max: MAX_TEXT })} error={error('text')}>
        <textarea rows={5} value={form.text} maxLength={MAX_TEXT} onChange={(event) => set({ text: event.target.value })} placeholder={t(current.text)} />
      </Field>
      <Field label="Cavab üçün e-poçt ünvanı" hint="Müraciətinizə cavab bu ünvana göndəriləcək." error={error('email')}>
        <input type="email" value={form.email} onChange={(event) => set({ email: event.target.value })} placeholder="ad@example.az" autoComplete="email" />
      </Field>
      <div className={`field ${errors.consent ? 'has-error' : ''}`}>
        <label className="check-row">
          <input type="checkbox" checked={form.consent} onChange={(event) => set({ consent: event.target.checked })} />
          <span>{t('Müraciətimə baxılması məqsədilə şəxsi məlumatlarımın işlənməsinə razılıq verirəm.')}</span>
        </label>
        {errors.consent && (
          <small className="field-error" role="alert">
            <Icon name="alert-circle" size={13} /> {t(errors.consent)}
          </small>
        )}
      </div>
      <Button type="submit" icon="send">
        {t('Müraciəti göndər')}
      </Button>
    </form>
  );
}

export default function HelpTab() {
  const [showTerms, setShowTerms] = useState(false);
  return (
    <div className="help-grid">
      <section className="card">
        <SectionHeading title={t('Tez-tez verilən suallar')} description={t('Sualı seçin: ↑ ↓ ilə gəzin, Enter ilə açın, X və ya Esc ilə bağlayın.')} />
        <Faq />
        <button type="button" className="btn-link help-terms" onClick={() => setShowTerms(true)}>
          <Icon name="shield" size={15} /> {t('İstifadə şərtləri və məxfilik siyasəti')}
        </button>
      </section>
      <Appeal />
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
    </div>
  );
}
