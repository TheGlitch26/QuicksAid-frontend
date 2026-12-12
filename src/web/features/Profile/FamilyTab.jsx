import { useState } from 'react';
import Icon from '../../components/Icon';
import { Avatar, Button, Empty, Field, LoadError, Modal, SectionHeading, StatusPill, Toggle } from '../../components/UI';
import { FAMILY_REPLIES } from '../../../core/data/reference';
import { useFamily } from '../../../core/context/FamilyContext';
import { useSos } from '../../../core/context/SosContext';
import { isValid, rules, validate } from '../../../core/utils/validation';
import { t } from '../../../core/i18n';
import { StatePill, StateSteps } from '../../components/CallState';
import GeoMap from '../../components/GeoMap';
import { stateInfo } from '../../../core/data/callStatus';
import { formatTime } from '../../../core/utils/format';

const SCHEMA = { name: [rules.required('Ad və soyadı yazın.')], phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()] };
const EMPTY_FORM = { name: '', relation: '', phone: '' };

export default function FamilyTab() {
  const { members, accepted, links, invite, acceptInvite, updateMember, removeMember, joinFamily, leaveFamily, loadError, reload } = useFamily();
  const { activeSos, replyAsFamily } = useSos();
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [showJoin, setShowJoin] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(null);

  // Başqasının dəvət kodu: TTY-1234. Format burada yoxlanır, qalanını (kod mövcuddurmu) server yoxlayır.
  const join = async (event) => {
    event.preventDefault();
    const value = code.trim().toUpperCase();
    if (!/^TTY-\d{4}$/.test(value)) {
      setCodeError(t('Kod belə olmalıdır: TTY-1234.'));
      return;
    }
    setCodeError(null);
    const link = await joinFamily(value);
    if (link) {
      setCode('');
      setShowJoin(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validate(form, SCHEMA);
    setErrors(found);
    if (!isValid(found)) return;
    const saved = await invite({ name: form.name.trim(), relation: form.relation.trim() || 'Yaxın', phone: form.phone.trim() });
    if (saved) {
      setForm(EMPTY_FORM);
      setShowInvite(false);
    }
  };

  if (loadError) return <LoadError inline message={loadError} onRetry={reload} />;

  return (
    <div className="stack">
      {activeSos && accepted.length > 0 && (
        <section className="card demo-family">
          <StatusPill tone="amber">{t('Demo görünüş')}</StatusPill>
          <h3>{t('Ailə üzvünün telefonuna gələn bildiriş')}</h3>
          <p className="muted">
            “{t('{name} SOS göndərdi: {symptom}. Yer: {place}.', { name: activeSos.name, symptom: t(activeSos.symptom), place: t(activeSos.location) })}” {t('Real sistemdə cavabı ailə üzvü öz cihazından seçir; burada onun yerinə siz seçə bilərsiniz.')}
          </p>
          {accepted.map((member) => (
            <div key={member.id} className="row wrap">
              <strong className="reply-name">{member.name.split(' ')[0]}:</strong>
              {FAMILY_REPLIES.map((reply) => (
                <Button key={reply} size="sm" variant="secondary" onClick={() => replyAsFamily(activeSos.id, member.id, reply)}>
                  {reply}
                </Button>
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <SectionHeading
          title={t('Ailə üzvləri və təcili əlaqələr')}
          description="SOS göndərəndə dəvəti qəbul etmiş şəxslərə dərhal bildiriş gedir."
          action={
            <div className="row wrap">
              <Button icon="link" size="sm" variant="secondary" onClick={() => setShowJoin(true)}>
                {t('Kodla qoşul')}
              </Button>
              <Button icon="plus" size="sm" onClick={() => setShowInvite(true)}>
                {t('Dəvət et')}
              </Button>
            </div>
          }
        />
        {members.length === 0 ? (
          <Empty icon="users" title={t('Hələ heç kim əlavə olunmayıb')} body="Yaxınlarınızı dəvət edin ki, təcili vəziyyətdə xəbər tutsunlar." />
        ) : (
          <ul className="member-list">
            {members.map((member) => (
              <li key={member.id} className="card-quiet member">
                <div className="row">
                  <Avatar name={member.name} tone={member.status === 'accepted' ? 'green' : 'blue'} />
                  <div className="grow">
                    <strong>{member.name}</strong>
                    <small className="muted">
                      {member.relation}
                      {member.phone ? `, ${member.phone}` : ''}
                    </small>
                  </div>
                  <StatusPill tone={member.status === 'accepted' ? 'green' : 'amber'}>{member.status === 'accepted' ? t('Qəbul edib') : t('Gözlənilir')}</StatusPill>
                </div>

                {member.status === 'pending' && (
                  <div className="invite-code row wrap">
                    <span>
                      {t('Dəvət kodu:')}{' '}<strong className="num">{member.inviteCode}</strong>
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => acceptInvite(member.id)}>
                      {t('Demo: qəbul edilmiş say')}</Button>
                  </div>
                )}

                <div className="member-permissions">
                  <label className="row">
                    <Toggle on={member.shareLocation} onChange={(value) => updateMember(member.id, { shareLocation: value })} label={t('{name}: məkanı paylaş', { name: member.name })} />
                    <span>{t('Məkanı görsün')}</span>
                  </label>
                  <label className="row">
                    <Toggle on={member.shareMedical} onChange={(value) => updateMember(member.id, { shareMedical: value })} label={t('{name}: tibbi məlumatı paylaş', { name: member.name })} />
                    <span>{t('Tibbi məlumatı görsün')}</span>
                  </label>
                  <button className="icon-btn" onClick={() => removeMember(member.id)} aria-label={t('{name} adlı üzvü sil', { name: member.name })}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <SectionHeading title={t('Mən kimin təcili əlaqəsiyəm')} description="Başqasının dəvət kodu ilə müraciət göndərin. Təsdiqləndikdən sonra o şəxs SOS göndərəndə Sizə bildiriş gələcək." />
        {links.length === 0 ? (
          <Empty icon="link" title={t('Hələ heç kimə müraciət göndərməmisiniz')} body="Yaxınınızın tətbiqindəki dəvət kodunu alın və «Kodla qoşul» düyməsini sıxın." />
        ) : (
          <ul className="member-list">
            {links.map((link) => (
              <li key={link.id} className="card-quiet member">
                <div className="row">
                  <Avatar name={link.name} tone={link.status === 'accepted' ? 'green' : 'blue'} />
                  <div className="grow">
                    <strong>{link.name}</strong>
                    <small className="muted">
                      {t(link.relation)}, {t('kod')}: <span className="num">{link.code}</span>
                    </small>
                  </div>
                  <StatusPill tone={link.status === 'accepted' ? 'green' : 'amber'}>{link.status === 'accepted' ? t('Təsdiqlənib') : t('Müraciət göndərilib')}</StatusPill>
                  <button className="icon-btn" onClick={() => leaveFamily(link.id)} aria-label={t('{name} ilə əlaqəni sil', { name: link.name })}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
                {link.call && <LinkedCall link={link} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      {showJoin && (
        <Modal title={t('Kodla qoşul')} onClose={() => setShowJoin(false)}>
          <form className="form-stack" onSubmit={join} noValidate>
            <p className="muted">{t('Sizi təcili əlaqə kimi əlavə etmək istəyən şəxsin dəvət kodunu yazın. Müraciətiniz ona göndəriləcək; təsdiqlədikdən sonra o SOS göndərəndə Sizə bildiriş gələcək.')}</p>
            <Field label="Dəvət kodu" error={codeError ? { text: codeError } : null}>
              <input value={code} onChange={(event) => setCode(event.target.value)} className="input-code" placeholder="TTY-1234" maxLength={8} autoCapitalize="characters" autoComplete="off" autoFocus />
            </Field>
            <p className="auth-note">
              <Icon name="shield" size={15} /> {t('Demo rejim: TTY-5512 və ya TTY-7340 kodunu yazın.')}
            </p>
            <Button type="submit" block icon="send">
              {t('Müraciət göndər')}
            </Button>
          </form>
        </Modal>
      )}

      {showInvite && (
        <Modal title={t('Ailə üzvünü dəvət et')} onClose={() => setShowInvite(false)}>
          <form className="form-stack" onSubmit={submit} noValidate>
            <Field label="Ad və soyad" error={errors.name}>
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <div className="form-two">
              <Field label="Kimdir?">
                <input value={form.relation} onChange={(event) => setForm({ ...form, relation: event.target.value })} placeholder={t('Ana, qardaş, dost…')} />
              </Field>
              <Field label="Telefon" error={errors.phone}>
                <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} inputMode="tel" placeholder="+994 50 123 45 67" />
              </Field>
            </div>
            <p className="muted small">{t('Dəvət kodu yaradılacaq. Həmin şəxs kodu öz tətbiqində daxil edəndə əlaqə aktivləşir.')}</p>
            <Button type="submit" block>
              {t('Dəvət göndər')}</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// Yaxınımın çağırışı: dispetçer və ekipajın hər addımı (xəstəxana seçimi, daşınma) burada eyni rənglərlə görünür.
export function LinkedCall({ link }) {
  const { call } = link;
  return (
    <div className="linked-call" style={{ '--state': `var(--${stateInfo(call).tone})` }}>
      <div className="row between wrap">
        <strong>
          <Icon name="pulse" size={15} /> {t('SOS: {symptom}', { symptom: t(call.symptom) })}
        </strong>
        <StatePill call={call} />
      </div>
      {call.patient && (
        <div className="linked-map">
          <GeoMap
            label="Yaxınımın yeri, ekipaj və xəstəxana"
            points={[
              { id: 'patient', ...call.patient, tone: 'call', icon: 'user', label: t('{name}: yeri', { name: link.name }) },
              ...(call.unit && call.status !== 'pending' ? [{ id: 'unit', ...call.unit, tone: 'ambulance', icon: 'ambulance', label: t('Ekipaj {unit}', { unit: call.ambulanceId }) }] : []),
              ...(call.hospitalPoint ? [{ id: 'hospital', ...call.hospitalPoint, tone: 'government', icon: 'cross', label: call.hospitalPoint.short }] : []),
            ]}
            route={call.status === 'on-way' ? [call.unit, call.patient] : call.status === 'transporting' && call.hospitalPoint ? [call.unit, call.hospitalPoint] : null}
          />
          <small className="linked-map-place">
            <Icon name="location" size={13} /> {call.status === 'closed' && call.hospital ? t('Xəstəxanadadır: {hospital}', { hospital: call.hospital }) : call.status === 'transporting' ? t('Xəstəxanaya aparılır: {hospital}', { hospital: call.hospital ?? '' }) : call.patient.label}
          </small>
        </div>
      )}
      <StateSteps call={call} />
      <small className="muted">
        {[call.ambulanceId && t('Ekipaj {unit}', { unit: call.ambulanceId }), call.hospital && t('Xəstəxana: {hospital}', { hospital: call.hospital }), t('Yeniləndi: {time}', { time: formatTime(call.updatedAt ?? call.createdAt) })].filter(Boolean).join(' · ')}
      </small>
    </div>
  );
}
