import { useState } from 'react';
import Icon from '../../components/Icon';
import { Empty, SectionHeading } from '../../components/UI';
import { useAdmin } from '../../../core/context/AdminContext';
import { t } from '../../../core/i18n';
import { stamp } from './StaffTab';

// Admin əməliyyatlarının jurnalı: kim, nə vaxt, nəyi dəyişdi. Qeydlər silinmir və redaktə olunmur (bunu server təmin edir).
export default function AuditTab() {
  const { audit } = useAdmin();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = audit.filter((entry) => !needle || `${entry.actor} ${t(entry.action)} ${entry.target}`.toLowerCase().includes(needle));

  return (
    <section className="card stack-sm">
      <SectionHeading
        title={t('Audit jurnalı')}
        description="Admin tərəfindən edilən bütün dəyişikliklər. Qeydlər dəyişdirilə və silinə bilməz."
        action={
          <label className="search-box">
            <Icon name="search" size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Axtar')} aria-label={t('Jurnalda axtar')} />
          </label>
        }
      />
      {visible.length === 0 ? (
        <Empty icon="history" title={t('Qeyd tapılmadı')} />
      ) : (
        <ol className="audit-list">
          {visible.map((entry) => (
            <li key={entry.id}>
              <time className="num">{stamp(entry.at)}</time>
              <div className="grow">
                <strong>{t(entry.action)}</strong>
                <small className="muted">
                  {entry.target} · {entry.actor}
                </small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
