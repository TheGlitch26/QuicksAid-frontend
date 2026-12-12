import { useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Empty, Field, LoadError, Splash, Toggle } from '../../components/UI';
import { useApiAction } from '../../../core/hooks/useApiAction';
import { useReasons } from '../../../core/hooks/useReasons';
import { api } from '../../../core/services/api';
import { t } from '../../../core/i18n';

// Çağırış növləri: müdir (həkim) hansı növün qırmızı olacağını bilir. Burada:
// - yeni növ əlavə edir (məs. "Baş ağrısı", "Suda boğulma");
// - hər növə "Qırmızı" və ya "Sadə" seçir: qırmızı növ dispetçerdə qırmızı bayraqla gəlir, təsdiq gözləyir və səs siqnalı verir;
// - lazım olmayan növü söndürür (köhnə çağırışlarda adı qalır, zəng vərəqəsində görünmür);
// - növün vətəndaş tətbiqinin SOS ekranında görünüb-görünməyəcəyini seçir.
// Dəyişiklik dərhal bütün dispetçer masalarına gedir və jurnala yazılır.
const FILTERS = [
  { key: 'all', label: 'Hamısı' },
  { key: 'red', label: 'Qırmızı' },
  { key: 'plain', label: 'Sadə' },
  { key: 'citizen', label: 'Vətəndaş tətbiqində' },
  { key: 'off', label: 'Deaktiv' },
];
const passes = (item, filter) => {
  if (filter === 'all') return true;
  if (filter === 'off') return item.active === false;
  if (item.active === false) return false;
  if (filter === 'citizen') return Boolean(item.citizen);
  return filter === 'red' ? item.redFlag : !item.redFlag;
};

// Qırmızı / Sadə seçimi (dərəcə yalnız bu ikisidir, bal yoxdur).
function KindSwitch({ redFlag, onChange, label }) {
  return (
    <div className="seg kind-seg" role="radiogroup" aria-label={t(label)}>
      <button type="button" role="radio" aria-checked={redFlag} className={redFlag ? 'is-on is-red' : ''} onClick={() => onChange(true)}>
        <span className="st-dot st-red" /> {t('Qırmızı')}
      </button>
      <button type="button" role="radio" aria-checked={!redFlag} className={!redFlag ? 'is-on' : ''} onClick={() => onChange(false)}>
        {t('Sadə')}
      </button>
    </div>
  );
}

function AddReason({ onAdded }) {
  const run = useApiAction();
  const [label, setLabel] = useState('');
  const [redFlag, setRedFlag] = useState(false);
  const [citizen, setCitizen] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const setKind = setRedFlag;
  const submit = async (event) => {
    event.preventDefault();
    if (label.trim().length < 2) {
      setError('Növün adını yazın.');
      return;
    }
    setError(null);
    setBusy(true);
    const reason = await run(() => api.createReason({ label, redFlag, citizen }), t('Yeni növ əlavə edildi: {name}', { name: label.trim() }));
    setBusy(false);
    if (!reason) return;
    onAdded(reason);
    setLabel('');
    setKind(false);
    setCitizen(true);
  };

  return (
    <form className="card reason-add" onSubmit={submit} noValidate>
      <h3>
        <Icon name="plus" size={16} /> {t('Yeni çağırış növü')}
      </h3>
      <div className="reason-add-grid">
        <Field label="Adı" error={error}>
          <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder={t('Məsələn, Suda boğulma')} maxLength={60} />
        </Field>
        <Field label="Növ" group>
          <KindSwitch redFlag={redFlag} onChange={setKind} label="Yeni növ: qırmızı və ya sadə" />
        </Field>
        <Field label="Vətəndaş tətbiqində" group>
          <span className="row reason-citizen">
            <Toggle on={citizen} onChange={setCitizen} label="Yeni növ: vətəndaş tətbiqində göstər" />
            <small className="muted">{t(citizen ? 'Göstərilir' : 'Göstərilmir')}</small>
          </span>
        </Field>
        <Button type="submit" icon="plus" disabled={busy}>
          {busy ? t('Göndərilir…') : t('Əlavə et')}
        </Button>
      </div>
      <small className="muted">{t('Qırmızı növ dispetçerdə qırmızı bayraqla gəlir: növbənin ən üstündə yanıb-sönür və dispetçer təsdiqləyənə qədər səs siqnalı verir.')}</small>
    </form>
  );
}

export default function ReasonsSection() {
  const { reasons, loading, error, reload, upsert } = useReasons({ includeInactive: true });
  const run = useApiAction();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // { id, label }

  if (error) return <LoadError message={error} onRetry={reload} />;
  if (loading) return <Splash label="Yüklənir…" inline />;

  const needle = query.trim().toLowerCase();
  const rows = reasons.filter((item) => passes(item, filter) && (!needle || t(item.label).toLowerCase().includes(needle) || item.label.toLowerCase().includes(needle)));
  const count = (key) => reasons.filter((item) => passes(item, key)).length;

  const save = async (item, patch, message) => {
    const next = await run(() => api.updateReason(item.id, patch), message);
    if (next) upsert(next);
    return next;
  };
  const setKind = (item, redFlag) => {
    if (redFlag === item.redFlag) return;
    save(item, { redFlag }, t(redFlag ? '{name}: qırmızı oldu' : '{name}: sadə oldu', { name: t(item.label) }));
  };
  const saveName = async () => {
    const item = reasons.find((entry) => entry.id === editing.id);
    if (editing.label.trim() === item.label) {
      setEditing(null);
      return;
    }
    if (await save(item, { label: editing.label }, t('Ad dəyişdirildi.'))) setEditing(null);
  };

  return (
    <div className="page-stack reasons">
      <AddReason onAdded={upsert} />

      <section className="card overview">
        <div className="overview-tools">
          <label className="search-box grow">
            <Icon name="search" size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Növ axtar: boğulma, doğuş…')} aria-label={t('Növ axtar')} />
          </label>
          <div className="state-chips" role="group" aria-label={t('Növ filtri')}>
            {FILTERS.map((item) => (
              <button key={item.key} type="button" className={`state-chip ${filter === item.key ? 'is-on' : ''}`} aria-pressed={filter === item.key} onClick={() => setFilter(item.key)}>
                {item.key === 'red' && <span className="st-dot st-red" />} {t(item.label)} <strong className="num">{count(item.key)}</strong>
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table reasons-table">
            <thead>
              <tr>
                <th>{t('Çağırış növü')}</th>
                <th>{t('Qırmızı / Sadə')}</th>
                <th>{t('Zəng vərəqəsində')}</th>
                <th>{t('Vətəndaş tətbiqində')}</th>
                <th>{t('Son dəyişiklik')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id} className={`${item.active === false ? 'is-off' : ''} ${item.redFlag ? 'is-red' : ''}`}>
                  <td>
                    {editing?.id === item.id ? (
                      <span className="row reason-edit">
                        <input value={editing.label} onChange={(event) => setEditing({ ...editing, label: event.target.value })} maxLength={60} aria-label={t('Növün adı')} autoFocus onKeyDown={(event) => event.key === 'Enter' && saveName()} />
                        <Button size="sm" onClick={saveName}>
                          {t('Saxla')}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                          {t('Ləğv et')}
                        </Button>
                      </span>
                    ) : (
                      <span className="row reason-name">
                        <Icon name={item.icon || 'aid'} size={16} />
                        <strong>{t(item.label)}</strong>
                        {!item.builtIn && (
                          <>
                            <small className="tag tag-new">{t('Müdir əlavə edib')}</small>
                            <button type="button" className="icon-btn sm" onClick={() => setEditing({ id: item.id, label: item.label })} aria-label={t('Adı dəyiş')} title={t('Adı dəyiş')}>
                              <Icon name="edit" size={14} />
                            </button>
                          </>
                        )}
                      </span>
                    )}
                  </td>
                  <td>
                    <KindSwitch redFlag={item.redFlag} onChange={(red) => setKind(item, red)} label={t('{name}: qırmızı və ya sadə', { name: t(item.label) })} />
                  </td>
                  <td>
                    {item.id === 'other' ? (
                      <small className="muted">{t('Həmişə aktiv')}</small>
                    ) : (
                      <span className="row">
                        <Toggle on={item.active !== false} onChange={(on) => save(item, { active: on }, t(on ? '{name}: aktiv edildi' : '{name}: deaktiv edildi', { name: t(item.label) }))} label={t('{name}: zəng vərəqəsində göstər', { name: t(item.label) })} />
                        <small className="muted">{t(item.active !== false ? 'Aktiv' : 'Deaktiv')}</small>
                      </span>
                    )}
                  </td>
                  <td>
                    {item.id === 'other' ? (
                      <small className="muted">{t('Həmişə göstərilir')}</small>
                    ) : (
                      <span className="row">
                        <Toggle on={Boolean(item.citizen)} onChange={(on) => save(item, { citizen: on }, t(on ? '{name}: vətəndaş tətbiqinə əlavə edildi' : '{name}: vətəndaş tətbiqindən çıxarıldı', { name: t(item.label) }))} label={t('{name}: vətəndaş tətbiqində göstər', { name: t(item.label) })} />
                        <small className="muted">{t(item.citizen ? 'Göstərilir' : 'Göstərilmir')}</small>
                      </span>
                    )}
                  </td>
                  <td>
                    <small className="muted">{item.updatedBy ? `${item.updatedBy}` : t('Sabit siyahı')}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty icon="search" title={t('Heç nə tapılmadı')} body="Filtri və ya axtarışı dəyişin." />}
        </div>
        <p className="muted small reasons-note">
          <Icon name="shield" size={13} /> {t('Dərəcəni dispetçerə sistem yalnız təklif edir; son qərarı dispetçer verir. Qeyddə təhlükə sözü olan çağırış («huşsuz», «nəfəs almır»…) növündən asılı olmayaraq qırmızı gəlir.')}
        </p>
      </section>
    </div>
  );
}
