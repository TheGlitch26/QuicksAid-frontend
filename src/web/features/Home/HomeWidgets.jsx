import { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import GeoMap from '../../components/GeoMap';
import { Avatar } from '../../components/UI';
import { USER_POSITION, serviceOf } from '../../../core/data/reference';
import { callStatusLabel, stateInfo } from '../../../core/data/callStatus';
import { StateSteps } from '../../components/CallState';
import { useSos } from '../../../core/context/SosContext';
import { useFamily } from '../../../core/context/FamilyContext';
import { useNavigation } from '../../../core/navigation/NavigationContext';
import { getCurrentLocation } from '../../../core/services/location';
import { formatEta, formatTime } from '../../../core/utils/format';
import { t } from '../../../core/i18n';

// Aktiv çağırış zamanı SOS-un yerinə görünən panel: böyük ETA və izləmə ekranına keçid.
export function ActiveBanner({ call }) {
  const { navigate } = useNavigation();
  const service = serviceOf(call);

  return (
    <button className="card active-banner" onClick={() => navigate('track')} style={{ '--state': `var(--${stateInfo(call).tone})` }}>
      <span className="active-banner-pulse" aria-hidden="true">
        <Icon name={service.icon} size={22} />
      </span>
      <span className="grow">
        <small>{t('Çağırış aktivdir')}</small>
        <strong>
          {t(service.label)} {call.ambulanceId}: {callStatusLabel(call)}
        </strong>
        <StateSteps call={call} compact />
        <span className="active-banner-link">
          {t('Xəritədə izlə')} <Icon name="chevron" size={14} />
        </span>
      </span>
      {['pending', 'accepted', 'on-way'].includes(call.status) && (
        <span className="eta-big">
          <span className="num">{formatEta(call.eta)}</span>
          <small>{t('təxmini çatma')}</small>
        </span>
      )}
    </button>
  );
}

// Kiçik xəritə və son məlum məkan. SOS göndəriləndə ekipaja bu məkan gedir.
export function LocationCard() {
  const { hospitals } = useSos();
  const { navigate } = useNavigation();
  const [place, setPlace] = useState(null);
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    const result = await getCurrentLocation();
    setPlace({ ...result, at: new Date().toISOString() });
    setChecking(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const nearby = [...hospitals].sort((a, b) => a.distance - b.distance).slice(0, 3);

  return (
    <section className="card location-card">
      <button className="mini-map" onClick={() => navigate('map')} aria-label={t('Xəritəni aç')}>
        <GeoMap
          label="Son məlum məkan"
          className="mini"
          points={[
            { id: 'me', ...USER_POSITION, tone: 'user', label: t('Siz buradasınız') },
            ...nearby.map((item) => ({ id: item.id, lat: item.lat, lng: item.lng, x: item.x, y: item.y, tone: item.type, icon: 'cross', label: item.name })),
          ]}
        />
      </button>
      <div className="location-info">
        <span className="location-icon">
          <Icon name="location" size={18} />
        </span>
        <div className="grow">
          <small>{t('Son məlum məkan')}</small>
          <strong>{place ? t(place.label) : t('Məkan təyin olunur…')}</strong>
          {place && (
            <small className="muted">
              {place.error === 'denied' ? t('Məkan icazəsi verilməyib, demo koordinat göstərilir.') : t('Yeniləndi: {time}', { time: formatTime(place.at) })}
            </small>
          )}
        </div>
        <button className="icon-btn" onClick={refresh} disabled={checking} aria-label={t('Məkanı yenilə')}>
          <Icon name="refresh" size={17} />
        </button>
      </div>
    </section>
  );
}

const MEMBER_STATE = {
  replied: { tone: 'green', label: null },
  notified: { tone: 'amber', label: 'Xəbərdar edildi' },
  accepted: { tone: 'green', label: 'Bağlıdır' },
  pending: { tone: 'muted', label: 'Dəvət gözləyir' },
};

// Ailə üzvləri ayrıca kiçik kartlarda. Aktiv çağırışda onların cavabı da burada görünür.
export function FamilyStrip({ call }) {
  const { members } = useFamily();
  const { navigate } = useNavigation();
  // Başqası üçün çağırışda ailəyə bildiriş getmir.
  const urgent = call && !call.forOther ? serviceOf(call).urgent : false;

  const stateOf = (member) => {
    const reply = call?.familyReplies.find((item) => item.memberId === member.id);
    if (reply) return { ...MEMBER_STATE.replied, label: reply.reply };
    if (urgent && member.status === 'accepted') return MEMBER_STATE.notified;
    return MEMBER_STATE[member.status] ?? MEMBER_STATE.pending;
  };

  return (
    <section className="stack-sm">
      <div className="row between">
        <h3>{t('Ailə üzvləri')}</h3>
        <button className="btn-link small" onClick={() => navigate('profile')}>
          {t('İdarə et')}
        </button>
      </div>
      <ul className="family-strip">
        {members.map((member) => {
          const state = stateOf(member);
          return (
            <li key={member.id} className="card family-card">
              <Avatar name={member.name} size="sm" />
              <strong>{member.name.split(' ')[0]}</strong>
              <small className="muted">{t(member.relation)}</small>
              <span className={`member-status tone-${state.tone}`}>
                <i /> {t(state.label)}
              </span>
            </li>
          );
        })}
        <li>
          <button className="card family-card family-add" onClick={() => navigate('profile')}>
            <span className="family-add-icon">
              <Icon name="plus" size={18} />
            </span>
            <strong>{t('Əlavə et')}</strong>
          </button>
        </li>
      </ul>
    </section>
  );
}

// Yaxınımın (mən onun təcili əlaqəsiyəm) aktiv çağırışı: ana səhifənin yuxarısında, statusun rəngi ilə.
export function FamilyAlerts() {
  const { links } = useFamily();
  const { navigate } = useNavigation();
  const active = links.filter((link) => link.call && link.call.status !== 'closed');
  if (!active.length) return null;
  return active.map((link) => (
    <button key={link.id} className="card family-alert" style={{ '--state': `var(--${stateInfo(link.call).tone})` }} onClick={() => navigate('profile', { tab: 'family' })}>
      <Avatar name={link.name} size="sm" />
      <span className="grow">
        <small>{t('{name} ({relation}) SOS göndərib', { name: link.name, relation: t(link.relation) })}</small>
        <strong>{callStatusLabel(link.call)}</strong>
        <StateSteps call={link.call} compact />
        {link.call.hospital && <span className="muted small">{t('Xəstəxana: {hospital}', { hospital: link.call.hospital })}</span>}
      </span>
      <Icon name="chevron" size={16} />
    </button>
  ));
}
