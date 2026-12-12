import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import Select from '../../components/Select';
import { Button, Field, StatusPill, Tabs } from '../../components/UI';
import { PROVIDERS, RELATIONS, STATUS_LABELS, emergencyOf, serviceOf, servicesFor, specialtyLabel } from '../../../core/data/reference';
import { LevelBadge, StatePill } from '../../components/CallState';
import { DESK_ACTIVE } from '../../../core/data/callStatus';
import RefusalSheet from './RefusalSheet';
import AssignMap from './AssignMap';
import AddressEditor from './AddressEditor';
import GeoMap from '../../components/GeoMap';
import { usePhone } from '../../../core/context/PhoneContext';
import { distanceKm } from '../../../core/utils/geo';
import { useSos } from '../../../core/context/SosContext';
import { etaMinutes } from '../../../core/utils/geo';
import { stageMinutes } from '../../../core/utils/stats';
import { formatDuration, formatTime, minutesSince } from '../../../core/utils/format';
import { NEXT_STEP, rankAmbulances, unitPin } from './shared';
import CallMessage from '../../components/CallMessage';
import { t } from '../../../core/i18n';

const QUICK_REPLIES = ['Ekipaj yola düşdü, xətdə qalın.', 'Zəhmət olmasa giriş qapısını açıq saxlayın.', 'Vəziyyət dəyişibsə, dərhal yazın.'];
const PROVIDER_OPTIONS = PROVIDERS.map((item) => ({ value: item.id, label: item.label }));

const minutes = (value) => (value == null ? '—' : t('{n} dəq', { n: value }));
const distanceText = (item) => (item.km != null ? t('{km} km, təxminən {n} dəq', { km: item.km, n: etaMinutes(item.km) }) : '');

// mode: 'dispatcher' — tam idarə; 'manager' — baxış + başqa dispetçerə ötürmə (team: ötürülə bilən dispetçerlər).
export default function CasePanel({ call, busy, now, onBack, mode = 'dispatcher', team = [] }) {
  const { hospitals, ambulances, hospitalById, updateCall, sendCallMessage, acceptCall, transferCall, addCallNote } = useSos();
  const phone = usePhone();
  const [hospitalChoice, setHospitalChoice] = useState(null);
  const [transferTo, setTransferTo] = useState(null);
  const isManager = mode === 'manager';
  const [tab, setTab] = useState('detail');
  const [refusing, setRefusing] = useState(null); // 'refused' | 'doctor-refused' → imtina vərəqəsi
  const [noteText, setNoteText] = useState('');
  const [mapOpen, setMapOpen] = useState(false);
  // Xəritədə seçilib "Davam et" basılan ekipaj: hələ göndərilməyib, dispetçer hadisə səhifəsində təsdiqləyir.
  const [pickedUnit, setPickedUnit] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [editAddress, setEditAddress] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    setTab('detail');
    setText('');
    setRefusing(null);
    setNoteText('');
    setMapOpen(false);
    setPickedUnit(null);
    setManualOpen(false);
    setEditAddress(false);
    setHospitalChoice(null);
    setTransferTo(null);
  }, [call.id]);

  const ranked = useMemo(() => rankAmbulances(ambulances, call, busy), [ambulances, call, busy]);
  const suggestion = ranked.find((item) => !item.isBusy) ?? null;
  const service = serviceOf(call);
  const hospital = hospitalById(call.hospitalId);
  // Xəstəxananı vətəndaş seçmir: dispetçer həkimin icazə istəyində seçir (HospitalPhase).
  const hospitalChosen = ['hosp-selected', 'transporting'].includes(call.status) || call.outcome === 'hospitalized';
  const next = NEXT_STEP[call.status];
  const closed = call.status === 'closed';
  const pending = call.status === 'pending';
  // Ekipaj hadisə yerindədir (həkim tərəfindən qeyd olunur): imtina "Həkimə imtina" kimi yazılır.
  const onScene = ['arrived', 'hosp-request', 'hosp-selected', 'transporting'].includes(call.status);
  const setStatus = (status, extra = {}, message) => updateCall(call.id, { status, ...extra }, message ?? t('Status dəyişdi: {status}', { status: t(STATUS_LABELS[extra.outcome ?? status] ?? status) }));
  // Hospitalizasiya icazəsi: təcili qəbulu açıq olanlar əvvəl, sonra çağırışa yaxınlığa görə.
  const hospitalChoices = [...hospitals]
    .filter((item) => item.type === call.provider)
    .sort((a, b) => (a.emergency === 'closed') - (b.emergency === 'closed') || (distanceKm(a, call) ?? 0) - (distanceKm(b, call) ?? 0))
    .map((item) => ({
      value: item.id,
      label: item.short,
      hint: [t('Təcili qəbul: {status}', { status: t(emergencyOf(item).label) }), t('{n} boş yer', { n: item.freeBeds ?? '—' })].filter(Boolean).join(' · '),
      disabled: item.emergency === 'closed' || item.freeBeds === 0,
    }));
  // Vətəndaş tətbiqdə xəstəxana seçibsə, hospitalizasiya addımında o əvvəlcədən seçilir (qəbul açıqdırsa).
  const pickedHospital = hospitalChoice ?? hospitalChoices.find((item) => !item.disabled)?.value ?? null;
  const callbackNumber = call.callerPhone || call.phone;

  const nearestFree = (provider, serviceId) => rankAmbulances(ambulances, call, busy, provider, serviceId).find((item) => !item.isBusy);

  // Briqada tipi dəyişəndə xidmət ambulansa qayıdır, xəstəxana və ekipaj yenidən seçilir.
  const changeProvider = (provider) => {
    const nearestHospital = hospitals.find((item) => item.type === provider);
    updateCall(call.id, { provider, service: 'ambulance', hospitalId: nearestHospital?.id, ambulanceId: nearestFree(provider, 'ambulance')?.id }, 'Briqada tipi dəyişdirildi.');
  };

  const changeService = (serviceId) => {
    updateCall(call.id, { service: serviceId, ambulanceId: nearestFree(call.provider, serviceId)?.id }, 'Xidmət növü dəyişdirildi.');
  };

  const send = async (body) => {
    if (!body.trim()) return;
    const sent = await sendCallMessage(call.id, body.trim());
    if (sent) setText('');
  };

  const tabs = [
    { key: 'detail', label: 'Hadisə' },
    { key: 'timeline', label: 'Vaxt xətti', count: call.events.length },
    // Vətəndaşla yazışma yalnız tətbiqdən gələn çağırışda var; zəng çağırışında vətəndaşın tətbiqi olmaya bilər.
    ...(call.source !== 'phone' ? [{ key: 'messages', label: 'Yazışma', count: call.messages.length }] : []),
    { key: 'notes', label: 'Daxili qeydlər', count: call.notes?.length ?? 0 },
  ];

  const serviceOptions = servicesFor(call.provider).map((item) => ({ value: item.id, label: item.label, hint: item.urgent ? 'Təcili' : 'Təcili deyil' }));
  const unitOptions = ranked.map((item) => ({ value: item.id, label: item.id, hint: [item.type, distanceText(item), item.isBusy ? 'çağırışdadır' : ''].filter(Boolean).join(' · '), disabled: item.isBusy }));

  if (refusing) return <RefusalSheet call={call} type={refusing} onClose={() => setRefusing(null)} />;
  // Xəritə orta sahədə açılır: sol paneldəki zənglər, çağırışlar və gözləmə siyahısı görünməyə davam edir.
  if (mapOpen && !isManager)
    return (
      <AssignMap
        call={call}
        busy={busy}
        initialUnit={pickedUnit}
        onClose={() => setMapOpen(false)}
        onContinue={(unitId) => {
          setPickedUnit(unitId === call.ambulanceId && call.status === 'on-way' ? null : unitId);
          setMapOpen(false);
        }}
      />
    );
  const picked = pickedUnit ? ranked.find((item) => item.id === pickedUnit) ?? null : null;
  const confirmPicked = async () => {
    const enRoute = call.status === 'on-way';
    const patch = enRoute ? { ambulanceId: picked.id } : { ambulanceId: picked.id, status: 'on-way' };
    const saved = await updateCall(call.id, patch, t(enRoute ? '{unit} təyin edildi.' : '{unit} yola salındı.', { unit: picked.id }));
    if (saved) setPickedUnit(null);
  };
  const canWait = !closed && !isManager && ['pending', 'accepted'].includes(call.status);
  const toggleWait = () => updateCall(call.id, { waitCrew: !call.waitingCrew }, t(call.waitingCrew ? 'Gözləmə siyahısından çıxarıldı.' : 'Çağırış «Ekipaj gözləyir» siyahısına əlavə edildi.'));

  return (
    <article className="card case-panel">
      <button className="btn-link case-back" onClick={onBack}>
        <Icon name="back" size={15} /> {' '}{t('Növbəyə qayıt')}</button>

      <header className="case-head">
        <LevelBadge call={call} size="lg" />
        <div className="grow">
          <h2>{t(call.symptom)}</h2>
          <p className="muted">
            {call.name}
            {call.age != null && `, ${call.age} ${t('yaş')}`}. {t('Çağırış:')} {formatTime(call.createdAt)}
          </p>
          <p className="case-meta">
            <span className="pill">
              {t('Protokol')} <strong className="num">{call.protocol ?? call.id}</strong>
            </span>
            <span className={`pill ${call.source === 'phone' ? 'pill-blue' : 'pill-red'}`}>
              <Icon name={call.source === 'phone' ? 'phone' : 'smartphone'} size={12} /> {t(call.source === 'phone' ? 'Zəng' : 'Tətbiq')}
            </span>
            {call.dispatcherName && (
              <span className="pill">
                <Icon name="headset" size={12} /> {call.dispatcherName}
              </span>
            )}
            {call.forOther && (
              <span className="pill pill-other" title={t('Vətəndaş başqası üçün çağırıb')}>
                <Icon name="users" size={12} /> {t('Başqası üçün')}
                {call.forOther.relation && RELATIONS[call.forOther.relation] ? ` · ${t(RELATIONS[call.forOther.relation])}` : ''}
              </span>
            )}
            {call.waitingCrew && !closed && (
              <span className="pill pill-wait">
                <Icon name="clock" size={12} /> {t('Ekipaj gözləyir')}
              </span>
            )}
          </p>
        </div>
        {call.photo && <img className="case-photo" src={call.photo} alt={t('{name}: sənəd şəkli', { name: call.name })} title={t('Sənəd şəkli (reyestrdən)')} />}
        <StatePill call={call} desk={!isManager} />
      </header>

      {pending && !isManager && (
        <div className="accept-bar">
          <Icon name="clock" size={18} />
          <span className="grow">
            <strong>{t('Gözləmədə: heç bir dispetçer hələ qəbul etməyib')}</strong>
            <small>{t('Qəbul etdikdən sonra çağırış sizin adınıza keçir, vətəndaşa bildiriş gedir.')}</small>
          </span>
          <Button variant="accent" icon="check" onClick={() => acceptCall(call.id)}>
            {t('Qəbul et')}
          </Button>
        </div>
      )}

      {isManager && !closed && team.length > 0 && (
        <div className="transfer-bar">
          <Icon name="users" size={18} />
          <span className="grow">{t('Çağırışı başqa dispetçerə ötür')}</span>
          <Select
            value={transferTo}
            onChange={setTransferTo}
            options={team.filter((member) => member.id !== call.dispatcherId && member.status === 'active').map((member) => ({ value: member.id, label: member.name, hint: t(member.presenceLabel) }))}
            label="Dispetçer"
            placeholder={t('Dispetçer seçin')}
            compact
          />
          <Button size="sm" variant="secondary" disabled={!transferTo} onClick={() => transferCall(call.id, transferTo)}>
            {t('Ötür')}
          </Button>
        </div>
      )}

      <Tabs items={tabs} value={tab} onChange={setTab} label="Hadisə bölmələri" />

      {tab === 'detail' && (
        <div className="stack">
          {call.cancelled && (
            <div className="alert">
              <Icon name="x" size={18} />
              <div>
                <strong>{t('İstifadəçi çağırışı ləğv etdi')}</strong>
                <p>{t('Ekipaj yola çıxıbsa, geri çağırın.')}</p>
              </div>
            </div>
          )}

          <dl className="case-facts">
            <div>
              <dt>
                <Icon name={service.icon} size={14} /> {' '}{t('Xidmət')}</dt>
              <dd>
                {t(service.label)}
                {call.doctor && ` · ${specialtyLabel(call.doctor.specialty)}, ${call.doctor.patientType === 'child' ? t('uşaq üçün') : t('böyük üçün')}`}
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="location" size={14} /> {' '}{t('Ünvan')}</dt>
              <dd>
                {editAddress ? (
                  <AddressEditor call={call} onDone={() => setEditAddress(false)} />
                ) : (
                  <>
                    <span className="row wrap address-line">
                      <span className="grow">{call.location}</span>
                      {!isManager && !closed && (
                        <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditAddress(true)}>
                          {t('Dəyiş')}
                        </Button>
                      )}
                    </span>
                    {call.address?.landmark && <small className="muted block">{t('Oriyentir')}: {call.address.landmark}</small>}
                  </>
                )}
              </dd>
            </div>
            {(call.source === 'phone' || callbackNumber) && (
              <div>
                <dt>
                  <Icon name="phone" size={14} /> {t(call.source === 'phone' || call.forOther ? 'Çağıran' : 'Telefon')}
                </dt>
                <dd className="row wrap">
                  <span className="num">{callbackNumber}</span>
                  {call.callerName && <span className="muted">({call.callerName})</span>}
                  {call.callerExtra && <span className="muted num">· {call.callerExtra}</span>}
                  {!isManager && !closed && callbackNumber && (
                    <Button size="sm" variant="secondary" icon="phone" onClick={() => phone.dial(callbackNumber, call.id)} disabled={Boolean(phone.current)}>
                      {t('Geri zəng')}
                    </Button>
                  )}
                </dd>
              </div>
            )}
            {hospitalChosen && hospital ? (
              <div>
                <dt>
                  <Icon name="cross" size={14} /> {t('Xəstəxana')}
                </dt>
                <dd>{hospital.short}</dd>
              </div>
            ) : service.hospital === 'clinic' && hospital ? (
              <div>
                <dt>
                  <Icon name="cross" size={14} /> {t('Klinika')}
                </dt>
                <dd>{hospital.short}</dd>
              </div>
            ) : null}
            {call.note && (
              <div>
                <dt>
                  <Icon name="message" size={14} /> {' '}{t('İstifadəçinin qeydi')}</dt>
                <dd>{call.note}</dd>
              </div>
            )}
            {call.voice && (
              <div className="wide">
                <dt>
                  <Icon name="mic" size={14} /> {' '}{t('Səs qeydi (')}{formatDuration(call.voice.seconds)})
                </dt>
                <dd>{call.voice.url ? <audio controls src={call.voice.url} /> : <span className="muted">{t('Fayl backend qoşulanda burada dinləniləcək.')}</span>}</dd>
              </div>
            )}
          </dl>

          {call.forOther?.addressNote && (
            <p className="address-note">
              <Icon name="location" size={15} /> <strong>{t('Çağıranın ünvan qeydi:')}</strong> {call.forOther.addressNote}
            </p>
          )}

          <section className="medical-box">
            <h3>{t('Tibbi məlumat')}</h3>
            {call.medical ? (
              <dl>
                <div>
                  <dt>{t('Qan qrupu')}</dt>
                  <dd className="num">{call.medical.blood}</dd>
                </div>
                <div>
                  <dt>{t('Allergiyalar')}</dt>
                  <dd>{call.medical.allergies || t('Yoxdur')}</dd>
                </div>
                <div>
                  <dt>{t('Xroniki xəstəliklər')}</dt>
                  <dd>{call.medical.conditions || t('Yoxdur')}</dd>
                </div>
                <div>
                  <dt>{t('Daimi dərmanlar')}</dt>
                  <dd>{call.medical.permanentMedications || t('Yoxdur')}</dd>
                </div>
                {call.medical.records?.length > 0 && (
                  <div>
                    <dt>{t('Tibbi tarixçə')}</dt>
                    {call.medical.records.map((record) => (
                      <dd key={`${record.title}-${record.date}`}>
                        {record.title}, {record.date}
                      </dd>
                    ))}
                  </div>
                )}
                {call.medical.notes && (
                  <div className="wide">
                    <dt>{t('Əlavə qeydlər')}</dt>
                    <dd>{call.medical.notes}</dd>
                  </div>
                )}
              </dl>
            ) : call.forOther ? (
              <p className="muted">{t('Başqası üçün çağırış: zəng edənin tibbi məlumatı göndərilmir. Xəstə haqqında soruşun.')}</p>
            ) : (
              <p className="muted">{call.condition === 'Paylaşılmır' ? t('İstifadəçi tibbi məlumatını paylaşmır.') : call.condition}</p>
            )}
          </section>

          <div className="advice">
            <div className="row between wrap">
              <strong>{t('Triage təklifi')}</strong>
              <StatusPill tone="amber">{t('Məsləhətdir, diaqnoz deyil')}</StatusPill>
            </div>
            <p>{call.summary}</p>
          </div>

          {call.duplicate && (
            <div className="alert">
              <Icon name="alert-circle" size={18} />
              <div>
                <strong>{t('Təkrar çağırış ola bilər')}</strong>
                <p>{t('Yaxınlıqdan oxşar çağırış gəlib. Ekipaj göndərməzdən əvvəl yoxlayın.')}</p>
              </div>
            </div>
          )}

          <HospitalPhase call={call} isManager={isManager} hospital={hospital} hospitalChoices={hospitalChoices} pickedHospital={pickedHospital} onPick={setHospitalChoice} setStatus={setStatus} />

          {!closed && !isManager && ['pending', 'accepted', 'on-way'].includes(call.status) && (
            <section className="assign">
              <h3>{t('Təyinat')}</h3>
              {picked && (
                <div className="picked-box" role="status">
                  <Icon name="target" size={18} />
                  <span className="grow">
                    <small className="muted block">{t('Xəritədən seçildi')}</small>
                    <strong className="num">{picked.id}</strong>
                    {picked.km != null && <span className="muted"> · {distanceText(picked)}</span>}
                    {picked.isBusy && <small className="block tone-busy">{t('Ekipaj başqa çağırışdadır')}</small>}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setMapOpen(true)}>
                    {t('Dəyiş')}
                  </Button>
                  <Button size="sm" variant="ghost" icon="x" onClick={() => setPickedUnit(null)} aria-label={t('Ləğv et')} />
                  <Button variant="accent" icon="route" disabled={picked.isBusy} onClick={confirmPicked}>
                    {t(call.status === 'on-way' ? 'Təsdiqlə və dəyiş' : 'Təsdiqlə və göndər')}
                  </Button>
                </div>
              )}
              {suggestion && suggestion.id !== call.ambulanceId && (
                <div className="suggestion">
                  <Icon name={service.icon} size={18} />
                  <span className="grow">
                    {t('Ən yaxın boş ekipaj:')}{' '}<strong>{suggestion.id}</strong>
                    {suggestion.km != null && `, ${distanceText(suggestion)}`}
                  </span>
                  <Button size="sm" variant="accent" onClick={() => updateCall(call.id, { ambulanceId: suggestion.id }, t('{unit} təyin edildi.', { unit: suggestion.id }))}>
                    {t('Təyin et')}</Button>
                </div>
              )}
              {ranked.length === 0 && <p className="muted">{t('Bu xidmət növü üçün işlək ekipaj yoxdur.')}</p>}
              {canWait && (!suggestion || call.waitingCrew) && !(suggestion && call.ambulanceId === suggestion.id) && (
                <div className={`wait-box ${call.waitingCrew ? 'is-waiting' : ''}`} role="status">
                  <Icon name="clock" size={18} />
                  <span className="grow">
                    <strong>{t(call.waitingCrew ? 'Ekipaj gözləyir' : 'Uyğun boş ekipaj yoxdur')}</strong>
                    <small>
                      {t(
                        call.waitingCrew
                          ? suggestion
                            ? 'Ekipaj boşaldı: təyin edib yola salın.'
                            : 'Ekipaj boşalanda səs siqnalı olacaq və çağırış siyahıda yaşıl görünəcək.'
                          : 'Çağırışı «Ekipaj gözləyir» siyahısına atın: ekipaj boşalanda xəbər veriləcək.',
                      )}
                    </small>
                  </span>
                  <Button size="sm" variant={call.waitingCrew ? 'ghost' : 'accent'} icon={call.waitingCrew ? 'x' : 'clock'} onClick={toggleWait}>
                    {t(call.waitingCrew ? 'Siyahıdan çıxar' : 'Boşalanda göndər')}
                  </Button>
                </div>
              )}
              {call.x != null && (
                <div className="assign-map">
                  <GeoMap
                    label="Hadisə və yaxın ekipajlar"
                    className="mini"
                    points={[
                      { id: 'incident', lat: call.lat, lng: call.lng, x: call.x, y: call.y, tone: 'call', icon: 'location', label: t('Hadisə yeri') },
                      ...ranked.slice(0, 5).map((item) => unitPin(item, { selected: item.id === call.ambulanceId })),
                    ]}
                    route={ranked.find((item) => item.id === call.ambulanceId) ? [ranked.find((item) => item.id === call.ambulanceId), call] : null}
                  />
                  <Button className="assign-map-open" size="sm" variant="accent" icon="map" onClick={() => setMapOpen(true)}>
                    {t('Xəritədə seç')}
                  </Button>
                </div>
              )}
              <div className="assign-grid">
                <Field label="Briqada tipi" group>
                  <Select value={call.provider} onChange={changeProvider} options={PROVIDER_OPTIONS} label="Briqada tipi" />
                </Field>
                <Field label="Xidmət" group>
                  <Select value={service.id} onChange={changeService} options={serviceOptions} label="Xidmət" />
                </Field>
                <Field label="Ekipaj" group>
                  <Select
                    value={call.ambulanceId}
                    onChange={(ambulanceId) => updateCall(call.id, { ambulanceId }, t('{unit} təyin edildi.', { unit: ambulanceId }))}
                    options={unitOptions}
                    placeholder={t('Seçilməyib')}
                    label="Ekipaj"
                  />
                </Field>
              </div>
            </section>
          )}

          {!closed && !isManager && (
            <div className="case-actions">
              {next && !picked && (
                <Button icon={next.icon} disabled={next.status === 'on-way' && !call.ambulanceId} onClick={() => setStatus(next.status, {}, t('{unit} yola salındı.', { unit: call.ambulanceId }))}>
                  {t(next.label)}
                </Button>
              )}
              {/* İmtina vərəqəsini dispetçer doldurur: ekipaj çatmamış — xəstə imtina etdi, ekipaj yerində — həkimə imtina. */}
              <Button variant="ghost" icon="x" className="refuse-btn" onClick={() => setRefusing(onScene ? 'doctor-refused' : 'refused')}>
                {t(onScene ? 'Həkimə imtina' : 'Xəstə imtina etdi')}
              </Button>
              <Button variant="ghost" icon="list" className="manual-btn" aria-expanded={manualOpen} onClick={() => setManualOpen(!manualOpen)}>
                {t('Ehtiyat əməliyyatlar')}
              </Button>
            </div>
          )}
          {manualOpen && !closed && !isManager && <ManualActions call={call} onDone={() => setManualOpen(false)} />}

          {call.refusal && (
            <div className="refusal-info">
              <Icon name="x" size={16} />
              <span>
                <strong>{t(call.outcome === 'doctor-refused' ? 'Həkimə imtina' : 'Xəstə imtina etdi')}</strong>
                <small className="block">
                  {t('Ləğv edən: {name}', { name: call.refusal.byName })}
                  {call.refusal.byPhone && ` · ${call.refusal.byPhone}`}
                  {call.refusal.note && ` · ${call.refusal.note}`}
                </small>
              </span>
            </div>
          )}
        </div>
      )}

      {tab === 'timeline' && (
        <div className="stack">
          <dl className="stage-row">
            <div>
              <dt>{call.status === 'accepted' ? t('Gözləyir') : t('Cavab müddəti')}</dt>
              <dd className="num">{call.status === 'accepted' ? minutes(minutesSince(call.createdAt, now)) : minutes(stageMinutes(call, 'created', 'on-way'))}</dd>
            </div>
            <div>
              <dt>{t('Yolda')}</dt>
              <dd className="num">{minutes(stageMinutes(call, 'on-way', 'arrived'))}</dd>
            </div>
            <div>
              <dt>{t('Ümumi')}</dt>
              <dd className="num">{minutes(stageMinutes(call, 'created', call.cancelled ? 'cancelled' : 'closed'))}</dd>
            </div>
          </dl>
          <ol className="timeline">
            {call.events.map((item, index) => {
              const previous = call.events[index - 1];
              const gap = previous ? Math.round((new Date(item.at) - new Date(previous.at)) / 60000) : null;
              return (
                <li key={item.id} className={`type-${item.type}`}>
                  <time className="num">{formatTime(item.at)}</time>
                  <div>
                    <strong>{t(item.text, item.params)}</strong>
                    <small>
                      {item.actor}
                      {gap != null && gap > 0 ? `, ${t('əvvəlki addımdan {n} dəq sonra', { n: gap })}` : ''}
                    </small>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {tab === 'messages' && (
        <div className="stack-sm">
          {call.messages.length === 0 ? (
            <p className="muted">{t('Hələ yazışma yoxdur. İstifadəçiyə qısa təlimat göndərə bilərsiniz.')}</p>
          ) : (
            <ul className="case-thread">
              {call.messages.map((message) => (
                <li key={message.id} className={message.from === 'dispatcher' ? 'mine' : ''}>
                  <CallMessage message={message} />
                  <small>
                    {message.from === 'dispatcher' ? t('Siz') : call.name}, {formatTime(message.at)}
                  </small>
                </li>
              ))}
            </ul>
          )}
          {!closed && !isManager && (
            <>
              <div className="chip-set">
                {QUICK_REPLIES.map((reply) => (
                  <button key={reply} className="chip" onClick={() => send(reply)}>
                    {t(reply)}
                  </button>
                ))}
              </div>
              <form
                className="case-composer"
                onSubmit={(event) => {
                  event.preventDefault();
                  send(text);
                }}
              >
                <textarea
                  className="input"
                  rows={3}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      send(text);
                    }
                  }}
                  placeholder={t('İstifadəçiyə yazın')}
                  aria-label={t('İstifadəçiyə mesaj')}
                />
                <Button type="submit" variant="accent" icon="send" disabled={!text.trim()}>
                  {t('Göndər')}</Button>
              </form>
            </>
          )}
        </div>
      )}
      {tab === 'notes' && (
        <div className="stack-sm">
          <p className="muted small">{t('Daxili qeydlər yalnız dispetçer və müdir arasındadır, vətəndaş görmür. Çağırış ötürüləndə yeni dispetçer bunları görür.')}</p>
          {(call.notes ?? []).length === 0 ? (
            <p className="muted">{t('Hələ qeyd yoxdur.')}</p>
          ) : (
            <ul className="case-thread notes-thread">
              {call.notes.map((note) => (
                <li key={note.id} className={note.role === 'manager' ? 'is-manager' : ''}>
                  <span>{note.text}</span>
                  <small>
                    {note.by} ({t(note.role === 'manager' ? 'Müdir' : 'Dispetçer')}), {formatTime(note.at)}
                  </small>
                </li>
              ))}
            </ul>
          )}
          <form
            className="case-composer"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!noteText.trim()) return;
              const saved = await addCallNote(call.id, noteText);
              if (saved) setNoteText('');
            }}
          >
            <textarea className="input" rows={2} value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder={t('Qeyd yazın (məs. ailə ilə əlaqə saxlanıldı)')} aria-label={t('Daxili qeyd')} />
            <Button type="submit" variant="accent" icon="send" disabled={!noteText.trim()}>
              {t('Əlavə et')}
            </Button>
          </form>
        </div>
      )}

    </article>
  );
}

// İcra mərhələsi. Dispetçer üçün yolda / yerində / aparılır fərqi yoxdur: ekipaj göndərilən andan çağırış İcradadır,
// həkim işi bitirəndə çağırışı özü bağlayır. Dispetçerdən yalnız həkimin hospitalizasiya icazəsinə cavab gözlənilir.
function HospitalPhase({ call, isManager, hospital, hospitalChoices, pickedHospital, onPick, setStatus }) {
  if (isManager || !DESK_ACTIVE.includes(call.status) && call.status !== 'hosp-request') return null;
  if (call.status === 'hosp-request') {
    return (
      <section className="phase-box tone-st-orange" role="alert">
        <h3>
          <Icon name="cross" size={16} /> {t('Həkim ({unit}) xəstəni xəstəxanaya aparmaq üçün icazə istəyir', { unit: call.ambulanceId })}
        </h3>
        <Field label="Xəstəxana" group>
          <Select value={pickedHospital} onChange={onPick} options={hospitalChoices} label="Xəstəxana" />
        </Field>
        <div className="row wrap">
          <Button variant="accent" icon="check" disabled={!pickedHospital} onClick={() => setStatus('hosp-selected', { hospitalId: pickedHospital }, t('İcazə verildi: {hospital}', { hospital: hospitalChoices.find((item) => item.value === pickedHospital)?.label ?? '' }))}>
            {t('İcazə ver')}
          </Button>
          <Button variant="secondary" onClick={() => setStatus('arrived', {}, t('İcazə verilmədi. Həkim yerində yardım göstərəcək.'))}>
            {t('İcazə vermə: yerində yardım')}
          </Button>
        </div>
      </section>
    );
  }
  const toHospital = ['hosp-selected', 'transporting'].includes(call.status);
  return (
    <section className="phase-box tone-st-yellow">
      <h3>
        <Icon name="pulse" size={16} /> {t('İcrada: {unit}', { unit: call.ambulanceId ?? '—' })}
        {toHospital && hospital && <span className="muted"> · {t('Xəstəxana: {hospital}', { hospital: hospital.short })}</span>}
      </h3>
      <p className="muted small">
        {t(toHospital ? 'Həkim xəstəni xəstəxanaya təhvil verəndə çağırış özü bağlanacaq.' : 'Həkim işi bitirəndə çağırışı özü bağlayacaq. Hospitalizasiya lazım olsa, icazə istəyi burada görünəcək.')}
      </p>
    </section>
  );
}

// Ehtiyat əməliyyatlar: həkimin planşeti işləmirsə və o, ratsiya ilə xəbər veribsə. Hər əməliyyat jurnala yazılır.
function ManualActions({ call, onDone }) {
  const { updateCall } = useSos();
  const toHospital = ['hosp-selected', 'transporting'].includes(call.status);
  const [outcome, setOutcome] = useState(toHospital ? 'hospitalized' : 'done');
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const canRequest = ['on-way', 'arrived'].includes(call.status);
  const outcomes = [
    { value: 'done', label: t('Yerində yardım göstərildi') },
    ...(toHospital ? [{ value: 'hospitalized', label: t('Xəstəxanaya təhvil verildi') }] : []),
  ];
  const close = async (event) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError('Səbəbi yazın (məs. həkim ratsiya ilə bildirdi).');
      return;
    }
    const saved = await updateCall(call.id, { status: 'closed', outcome, manualReason: reason.trim() }, t('Çağırış əl ilə bağlandı.'));
    if (saved) onDone();
  };
  const request = async () => {
    const saved = await updateCall(call.id, { status: 'hosp-request' }, t('Həkimin icazə istəyi qeyd edildi.'));
    if (saved) onDone();
  };
  return (
    <section className="manual-box card-quiet" aria-label={t('Ehtiyat əməliyyatlar')}>
      <p className="muted small">{t('Həkimin planşeti işləmirsə və nəticəni ratsiya ilə bildiribsə istifadə edin. Hər addım jurnala yazılır.')}</p>
      {canRequest && (
        <Button size="sm" variant="secondary" icon="cross" onClick={request}>
          {t('Həkim icazə istədi (ratsiya ilə)')}
        </Button>
      )}
      <form className="manual-close" onSubmit={close} noValidate>
        <Field label="Nəticə" group>
          <Select value={outcome} onChange={setOutcome} options={outcomes} label="Nəticə" />
        </Field>
        <Field label="Səbəb *" error={error ? { text: error } : null}>
          <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('Məsələn, həkim ratsiya ilə bildirdi')} />
        </Field>
        <Button type="submit" variant="secondary" icon="check">
          {t('Əl ilə bağla')}
        </Button>
      </form>
    </section>
  );
}
