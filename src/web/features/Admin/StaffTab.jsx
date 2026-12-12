import { useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Avatar, Button, Empty, Field, Modal, SectionHeading, StatusPill, Tabs } from '../../components/UI';
import { DESKS, PRESENCE, STAFF_STATUS, deskLabel } from '../../../core/data/reference';
import { useAdmin } from '../../../core/context/AdminContext';
import { useAuth } from '../../../core/context/AuthContext';
import { useToast } from '../../../core/context/ToastContext';
import { useForm } from '../../../core/hooks/useForm';
import { rules } from '../../../core/utils/validation';
import { formatDate, formatTime, timeAgo } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

const STATUS_FILTERS = [
  { key: 'all', label: 'Hamısı' },
  { key: 'active', label: 'Aktiv' },
  { key: 'invited', label: 'Dəvət edilib' },
  { key: 'blocked', label: 'Bloklanıb' },
];
const ROLE_OPTIONS = [
  { value: 'dispatcher', label: 'Dispetçer' },
  { value: 'manager', label: 'Müdir (baş tibb bacısı)' },
];
// Masa (Zənglər / Tətbiq) müdirin işidir: admin yalnız görür. Yeni dispetçer "Zəng" masasından başlayır.
const STAFF_SCHEMA = {
  name: [rules.required('Ad və soyadı yazın.')],
  phone: [rules.required('Telefon nömrəsini yazın.'), rules.phone()],
};
const EMPTY_STAFF = { name: '', phone: '', role: 'dispatcher', managerId: null };

// Dəvət və ya şifrə sıfırlamadan sonra: giriş məlumatı yalnız bir dəfə göstərilir.
function CredentialsModal({ result, title, onClose }) {
  const { showToast } = useToast();
  const { member, tempPassword } = result;
  const text = `${t('Xidməti ID')}: ${member.login}\n${t('Müvəqqəti şifrə')}: ${tempPassword}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Kopyalandı.');
    } catch {
      showToast('Kopyalamaq alınmadı. Əl ilə yazın.', 'error');
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack-sm">
        <p>{t('{name} üçün giriş məlumatı:', { name: member.name })}</p>
        <dl className="credentials">
          <div>
            <dt>{t('Xidməti ID')}</dt>
            <dd className="num">{member.login}</dd>
          </div>
          <div>
            <dt>{t('Müvəqqəti şifrə')}</dt>
            <dd className="num">{tempPassword}</dd>
          </div>
        </dl>
        <p className="notice-box">
          <Icon name="shield" size={16} /> {t('Bu şifrə yalnız indi göstərilir. Dispetçerə təhlükəsiz yolla (şəxsən və ya zənglə) çatdırın. İlk girişdə o, şifrəni dəyişməli olacaq.')}
        </p>
        <div className="modal-actions">
          <Button variant="secondary" icon="file" onClick={copy}>
            {t('Kopyala')}</Button>
          <Button variant="accent" onClick={onClose}>
            {t('Hazırdır')}</Button>
        </div>
      </div>
    </Modal>
  );
}

function StaffForm({ initial, managers, title, submitLabel, onSubmit, onClose, editing = false }) {
  const form = useForm({ ...initial, managerId: initial.managerId ?? managers[0]?.id ?? null }, STAFF_SCHEMA);
  const [busy, setBusy] = useState(false);
  const managerOptions = managers.map((item) => ({ value: item.id, label: item.name }));
  const isManager = form.values.role === 'manager';
  const setRole = (role) => form.setField('role', role);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    const ok = await onSubmit(form.values);
    if (!ok) setBusy(false);
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form className="form-stack" onSubmit={submit} noValidate>
        <Field label="Ad və soyad" error={form.errors.name}>
          <input {...form.bind('name')} autoComplete="off" />
        </Field>
        <Field label="Telefon" error={form.errors.phone}>
          <input {...form.bind('phone')} placeholder="+994 50 123 45 67" inputMode="tel" />
        </Field>
        {!editing && (
          <Field label="Vəzifə" group>
            <Select value={form.values.role} onChange={setRole} options={ROLE_OPTIONS} label="Vəzifə" />
          </Field>
        )}
        {!isManager && (
          <Field label="Müdir (komanda)" hint={editing ? 'Masanı (zəng / tətbiq) müdir öz komandasında seçir.' : 'Yeni dispetçer «Zənglər» masasından başlayır, sonra müdir dəyişə bilər.'} group>
            <Select value={form.values.managerId} onChange={(value) => form.setField('managerId', value)} options={managerOptions} label="Müdir" />
          </Field>
        )}
        <Button type="submit" variant="accent" block disabled={busy}>
          {submitLabel}
        </Button>
      </form>
    </Modal>
  );
}

function ConfirmModal({ title, body, confirmLabel, danger = false, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack-sm">
        <p>{body}</p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            {t('İmtina')}</Button>
          <Button
            variant={danger ? 'danger' : 'accent'}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default function StaffTab() {
  const admin = useAdmin();
  const { user } = useAuth();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null); // { type, member?, result? }
  const [view, setView] = useState('list'); // list | teams

  const close = () => setModal(null);
  const team = admin.staff;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return team
      .filter((item) => filter === 'all' || item.status === filter)
      .filter((item) => !needle || `${item.name} ${item.login ?? ''} ${item.phone}`.toLowerCase().includes(needle))
      .sort((a, b) => (a.role === 'admin') - (b.role === 'admin') || a.name.localeCompare(b.name));
  }, [team, filter, query]);

  const filterTabs = STATUS_FILTERS.map((item) => ({ ...item, count: item.key === 'all' ? team.length : team.filter((member) => member.status === item.key).length }));

  const showCredentials = (result, title) => result && setModal({ type: 'credentials', result, title });

  return (
    <div className="stack">
      <Tabs
        items={[
          { key: 'list', label: 'Siyahı', icon: 'list' },
          { key: 'teams', label: 'Komandalar', icon: 'users' },
        ]}
        value={view}
        onChange={setView}
        label="Görünüş"
      />

      {view === 'teams' && <TeamsView />}

      {view === 'list' && <section className="card stack-sm">
        <SectionHeading
          title={t('İşçilər')}
          description="Hesabları yalnız admin yaradır. Dəvət olunan şəxs ilk girişdə öz şifrəsini təyin edir."
          action={
            <Button variant="accent" icon="plus" onClick={() => setModal({ type: 'invite' })}>
              {t('Dispetçer dəvət et')}</Button>
          }
        />
        <div className="staff-toolbar">
          <Tabs items={filterTabs} value={filter} onChange={setFilter} label="Status" />
          <label className="search-box">
            <Icon name="search" size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Ad, ID və ya telefon')} aria-label={t('İşçi axtar')} />
          </label>
        </div>

        {visible.length === 0 ? (
          <Empty icon="users" title={t('Heç kim tapılmadı')} body="Filtri və ya axtarışı dəyişin." />
        ) : (
          <ul className="staff-list">
            {visible.map((member) => {
              const status = STAFF_STATUS[member.status];
              const isSelf = member.id === user.id;
              const isAdminAccount = member.role === 'admin';
              return (
                <li key={member.id} className={`staff-row ${member.status === 'blocked' ? 'is-blocked' : ''}`}>
                  <Avatar name={member.name} tone={isAdminAccount ? 'accent' : 'blue'} />
                  <div className="staff-main">
                    <strong>
                      {member.name} {isSelf && <span className="muted small">({t('siz')})</span>}
                    </strong>
                    <small className="muted">
                      <span className="num">{member.login}</span> · {t(deskLabel(member))}
                      {member.role === 'dispatcher' && ` · ${t('Müdir')}: ${admin.managerName(member.managerId) || '—'}`}
                    </small>
                  </div>
                  <div className="staff-meta">
                    <StatusPill tone={status.tone}>{t(status.label)}</StatusPill>
                    <small className="muted">{member.lastLoginAt ? t('Son giriş: {when}', { when: timeAgo(member.lastLoginAt) }) : t('Hələ daxil olmayıb')}</small>
                  </div>
                  {!isAdminAccount && (
                    <div className="staff-actions">
                      <Button size="sm" variant="secondary" icon="edit" onClick={() => setModal({ type: 'edit', member })}>
                        {t('Redaktə')}</Button>
                      <Button size="sm" variant="secondary" icon="lock" onClick={() => setModal({ type: 'reset', member })}>
                        {t('Şifrəni sıfırla')}</Button>
                      {member.status === 'blocked' ? (
                        <Button size="sm" variant="soft" icon="check" onClick={() => admin.setStaffStatus(member.id, 'active')}>
                          {t('Aktiv et')}</Button>
                      ) : (
                        <Button size="sm" variant="ghost" icon="x" className="danger-hover" onClick={() => setModal({ type: 'block', member })}>
                          {t('Blokla')}</Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>}

      {modal?.type === 'invite' && (
        <StaffForm
          initial={EMPTY_STAFF}
          managers={admin.managers}
          title={t('Dispetçer dəvət et')}
          submitLabel="Dəvət yarat"
          onClose={close}
          onSubmit={async (values) => {
            const result = await admin.inviteStaff(values);
            if (result) showCredentials(result, 'Dəvət yaradıldı');
            return Boolean(result);
          }}
        />
      )}
      {modal?.type === 'edit' && (
        <StaffForm
          initial={{ name: modal.member.name, phone: modal.member.phone, role: modal.member.role, managerId: modal.member.managerId }}
          managers={admin.managers}
          editing
          title={t('Redaktə: {name}', { name: modal.member.name })}
          submitLabel="Yadda saxla"
          onClose={close}
          onSubmit={async (values) => {
            const result = await admin.updateStaff(modal.member.id, values);
            if (result) close();
            return Boolean(result);
          }}
        />
      )}
      {modal?.type === 'credentials' && <CredentialsModal result={modal.result} title={modal.title} onClose={close} />}
      {modal?.type === 'block' && (
        <ConfirmModal
          title={t('Hesabı bloklayaq?')}
          body={t('{name} sistemə daxil ola bilməyəcək. Hesab silinmir: audit jurnalında adı qalır və istənilən vaxt yenidən aktiv edə bilərsiniz.', { name: modal.member.name })}
          confirmLabel="Blokla"
          danger
          onClose={close}
          onConfirm={() => admin.setStaffStatus(modal.member.id, 'blocked')}
        />
      )}
      {modal?.type === 'reset' && (
        <ConfirmModal
          title={t('Şifrəni sıfırlayaq?')}
          body={t('{name} üçün yeni müvəqqəti şifrə yaranacaq, köhnə şifrə işləməyəcək.', { name: modal.member.name })}
          confirmLabel="Sıfırla"
          onClose={close}
          onConfirm={async () => {
            const result = await admin.resetStaffPassword(modal.member.id);
            // ConfirmModal bağlandıqdan sonra giriş məlumatı göstərilir.
            setTimeout(() => showCredentials(result, 'Yeni müvəqqəti şifrə'), 0);
          }}
        />
      )}
    </div>
  );
}

// Komandalar: hər müdirin altında ona bağlı dispetçerlər (zəng və tətbiq masası). Dispetçeri başqa müdirə və ya masaya keçirmək olar.
function TeamsView() {
  const admin = useAdmin();
  const dispatchers = admin.staff.filter((item) => item.role === 'dispatcher');
  const managerOptions = [{ value: null, label: t('Komandasız') }, ...admin.managers.map((item) => ({ value: item.id, label: item.name }))];
  const groups = [...admin.managers.map((manager) => ({ manager, members: dispatchers.filter((item) => item.managerId === manager.id) })), { manager: null, members: dispatchers.filter((item) => !admin.managers.some((manager) => manager.id === item.managerId)) }].filter(
    (group) => group.manager || group.members.length,
  );

  return (
    <div className="stack">
      {groups.map(({ manager, members }) => (
        <section key={manager?.id ?? 'none'} className="card stack-sm team-card">
          <div className="row between wrap">
            <div className="row">
              <Avatar name={manager?.name ?? '—'} tone={manager ? 'accent' : 'blue'} />
              <div>
                <strong>{manager ? manager.name : t('Komandasız dispetçerlər')}</strong>
                <small className="muted block">
                  {manager ? `${manager.login} · ${t('Müdir')}` : t('Müdirə bağlanmayıb: heç bir müdir onları görmür')}
                </small>
              </div>
            </div>
            <div className="row wrap">
              {Object.entries(DESKS).map(([key, desk]) => (
                <span key={key} className="pill">
                  <Icon name={desk.icon} size={12} /> {t(desk.label)}: <strong className="num">{members.filter((item) => item.desk === key).length}</strong>
                </span>
              ))}
            </div>
          </div>
          <ul className="team-members">
            {members.map((member) => (
              <li key={member.id}>
                <span className="grow">
                  <strong>{member.name}</strong>
                  <small className="muted block">
                    <span className="num">{member.login}</span> · {t(STAFF_STATUS[member.status].label)} · {t(PRESENCE[member.presence]?.label ?? '')}
                  </small>
                </span>
                <span className="pill desk-readonly" title={t('Masanı müdir seçir')}>
                  <Icon name={DESKS[member.desk]?.icon ?? 'headset'} size={12} /> {t(DESKS[member.desk]?.tab ?? '—')}
                  {member.pendingDesk && member.pendingDesk !== member.desk && ` → ${t(DESKS[member.pendingDesk].tab)}`}
                </span>
                <Select value={member.managerId ?? null} onChange={(managerId) => admin.updateStaff(member.id, { managerId })} options={managerOptions} label={t('{name}: müdir', { name: member.name })} compact align="end" />
              </li>
            ))}
            {members.length === 0 && <li className="muted small">{t('Bu komandada hələ dispetçer yoxdur.')}</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Tarixi qısa göstərmək üçün (audit və resurslarda da istifadə olunur).
export const stamp = (iso) => `${formatDate(iso)} ${formatTime(iso)}`;
