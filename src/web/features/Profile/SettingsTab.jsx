import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { Button, Field, StatusPill, Toggle } from '../../components/UI';
import { COUNTDOWN_OPTIONS } from '../../../core/data/reference';
import { useSettings } from '../../../core/context/SettingsContext';
import { LANGUAGES, t } from '../../../core/i18n';
import { notificationPermission, requestNotificationPermission } from '../../../core/services/alerts';
import { canInstall, isInstalled, isIos, promptInstall, subscribeInstall } from '../../pwa';

const DEFAULT_COUNTDOWN = COUNTDOWN_OPTIONS[0];
const PERMISSION_TEXT = {
  granted: ['Açıqdır', 'green'],
  denied: ['Brauzerdə bloklanıb', 'red'],
  default: ['Hələ icazə verilməyib', 'amber'],
  unsupported: ['Bu brauzer dəstəkləmir', 'neutral'],
};

function ChoiceRow({ label, value, options, onChange }) {
  return (
    <Field label={label} group>
      <div className="chip-set">
        {options.map((option) => (
          <button type="button" key={option.value} className="chip" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
            {t(option.label)}
          </button>
        ))}
      </div>
    </Field>
  );
}

// Cihaz ayarları: SOS geri sayımı, görünüş (tema, şrift, dil), bildirişlər və tətbiqi quraşdırma.
export default function SettingsTab() {
  const { sosCountdown, setSosCountdown, theme, setTheme, textSize, setTextSize, lang, setLang } = useSettings();
  const [permission, setPermission] = useState(notificationPermission);
  const [installable, setInstallable] = useState(canInstall);
  const installed = isInstalled();

  useEffect(() => subscribeInstall(setInstallable), []);

  const [permissionLabel, permissionTone] = PERMISSION_TEXT[permission] ?? PERMISSION_TEXT.unsupported;

  return (
    <div className="settings-grid">
      {/* İki müstəqil sütun: qısa kartın altında boşluq qalmasın (kartlar öz sütununda bir-birinin ardınca gəlir). */}
      <div className="settings-col">
        <section className="card stack-sm">
          <h3>{t('SOS göndərmə')}</h3>
          <div className="list-row">
            <div className="grow">
              <strong>{t('Geri sayımla avtomatik göndər')}</strong>
              <small>{t('Söndürülübsə, çağırış yalnız “Göndər” düyməsinə basanda gedir.')}</small>
            </div>
            <Toggle on={sosCountdown > 0} onChange={(on) => setSosCountdown(on ? DEFAULT_COUNTDOWN : 0)} label="Geri sayımla avtomatik göndər" />
          </div>
          {sosCountdown > 0 && (
            <Field label="Geri sayım müddəti" hint="Bu müddət bitənə qədər çağırışı dayandıra bilərsiniz." group>
              <div className="chip-set">
                {COUNTDOWN_OPTIONS.map((seconds) => (
                  <button type="button" key={seconds} className="chip" aria-pressed={sosCountdown === seconds} onClick={() => setSosCountdown(seconds)}>
                    {t('{n} saniyə', { n: seconds })}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </section>
        <section className="card stack-sm">
          <h3>{t('Bildirişlər')}</h3>
          <div className="list-row">
            <div className="grow">
              <strong>{t('Sistem bildirişləri')}</strong>
              <small>{t('Tətbiq bağlı və ya arxa planda olanda çağırış statusu, ailə cavabları və dərman vaxtı barədə xəbər verir.')}</small>
            </div>
            <StatusPill tone={permissionTone}>{permissionLabel}</StatusPill>
          </div>
          {permission === 'default' && (
            <Button variant="accent" icon="bell" onClick={async () => setPermission(await requestNotificationPermission())}>
              {t('İcazə ver')}</Button>
          )}
          {permission === 'denied' && <p className="muted small">{t('İcazəni brauzerin sayt ayarlarından açmaq olar.')}</p>}
        </section>
      </div>
      <div className="settings-col">
        <section className="card stack-sm">
          <h3>{t('Görünüş')}</h3>
          <ChoiceRow label="Rəng rejimi" value={theme} onChange={setTheme} options={[{ value: 'system', label: 'Cihaz' }, { value: 'light', label: 'Açıq' }, { value: 'dark', label: 'Qaranlıq' }]} />
          <ChoiceRow label="Şrift ölçüsü" value={textSize} onChange={setTextSize} options={[{ value: 'normal', label: 'Normal' }, { value: 'large', label: 'Böyük' }]} />
          <ChoiceRow label="Dil" value={lang} onChange={setLang} options={LANGUAGES.map((item) => ({ value: item.code, label: { az: 'Azərbaycanca', en: 'English', ru: 'Русский' }[item.code] }))} />
        </section>
        <section className="card stack-sm">
          <h3>{t('Tətbiqi telefona quraşdır')}</h3>
          {installed ? (
            <p className="row">
              <Icon name="check" size={17} /> {t('Tətbiq artıq quraşdırılıb.')}
            </p>
          ) : installable ? (
            <>
              <p className="muted small">{t('RTTTYM ana ekranda ayrıca tətbiq kimi açılacaq. Ayrıca yükləmə lazım deyil.')}</p>
              <Button variant="accent" icon="download" onClick={promptInstall}>
                {t('Quraşdır')}</Button>
            </>
          ) : (
            <p className="muted small">
              {isIos()
                ? t('iPhone-da: Safari-də “Paylaş” düyməsinə basın, sonra “Ana ekrana əlavə et” seçin.')
                : t('Brauzer menyusundan “Ana ekrana əlavə et” və ya “Tətbiqi quraşdır” seçin.')}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
