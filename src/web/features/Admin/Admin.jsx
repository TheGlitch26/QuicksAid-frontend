import { useState } from 'react';
import Icon from '../../components/Icon';
import { Avatar, LoadError, Splash, Stat, Tabs } from '../../components/UI';
import TopActions from '../../components/TopActions';
import { useAuth } from '../../../core/context/AuthContext';
import { useAdmin } from '../../../core/context/AdminContext';
import { t } from '../../../core/i18n';
import StaffTab from './StaffTab';
import ResourcesTab from './ResourcesTab';
import AuditTab from './AuditTab';
import SettingsTab from './SettingsTab';
import './Admin.css';

// Admin paneli: dispetçer hesablarını, resursları və sistem ayarlarını idarə edir.
export default function Admin() {
  const { user, logout } = useAuth();
  const admin = useAdmin();
  const [tab, setTab] = useState('staff');

  const tabs = [
    { key: 'staff', label: 'İşçilər', icon: 'users' },
    { key: 'resources', label: 'Resurslar', icon: 'ambulance' },
    { key: 'audit', label: 'Audit jurnalı', icon: 'history' },
    { key: 'settings', label: 'Ayarlar', icon: 'settings' },
  ];

  const dispatchers = admin.staff.filter((item) => item.role === 'dispatcher');

  return (
    <div className="admin">
      <header className="dispatch-bar admin-bar">
        <div className="row dispatch-brand">
          <span className="brand-mark">+</span>
          <strong>{t('RTTTYM Admin')}</strong>
        </div>
        <div className="dispatch-tabs">
          <Tabs items={tabs} value={tab} onChange={setTab} label="Bölmələr" />
        </div>
        <div className="row dispatch-actions">
          <TopActions />
          <div className="dispatch-user">
            <Avatar name={user.name} size="sm" />
            <span>
              <strong>{user.name}</strong>
              <small>{t('Admin')}</small>
            </span>
          </div>
          <button className="icon-btn" onClick={logout} aria-label={t('Çıxış')}>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </header>

      <main className="admin-main" id="main">
        {admin.loading ? (
          <Splash inline label="Məlumat yüklənir…" />
        ) : admin.loadError ? (
          <LoadError inline message={admin.loadError} onRetry={admin.reload} />
        ) : (
          <>
            <div className="dispatch-kpis">
              <Stat label="Aktiv dispetçer" value={dispatchers.filter((item) => item.status === 'active').length} tone="green" icon="users" />
              <Stat label="İlk giriş gözləyən" value={dispatchers.filter((item) => item.status === 'invited').length} tone="amber" icon="clock" />
              <Stat label="Bloklanmış hesab" value={dispatchers.filter((item) => item.status === 'blocked').length} tone="red" icon="lock" />
              <Stat label="Xətdə olan ekipaj" value={admin.ambulances.filter((item) => item.status === 'available').length} tone="blue" icon="ambulance" />
            </div>
            {tab === 'staff' && <StaffTab />}
            {tab === 'resources' && <ResourcesTab />}
            {tab === 'audit' && <AuditTab />}
            {tab === 'settings' && <SettingsTab />}
          </>
        )}
      </main>
    </div>
  );
}
