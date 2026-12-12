import { useState } from 'react';
import AddressSearch from '../../components/AddressSearch';
import { Button, Field } from '../../components/UI';
import { useSos } from '../../../core/context/SosContext';
import { t } from '../../../core/i18n';

// Ünvanı dəyişmək (hər iki dispetçer): məs. vətəndaş tətbiqdən başqası üçün çağırıb və ya yeri səhv göstərib.
// Küçə / yer axtarışla seçilir, bina, mənzil və oriyentir əl ilə yazılır. Seçilən yerə görə ekipajın məsafəsi yenidən hesablanır.
export default function AddressEditor({ call, onDone }) {
  const { updateCall } = useSos();
  const current = call.address ?? {};
  const [place, setPlace] = useState(null);
  const [form, setForm] = useState({ building: current.building ?? '', block: current.block ?? '', floor: current.floor ?? '', apt: current.apt ?? '', landmark: current.landmark ?? '' });
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const pick = (picked) => {
    setPlace(picked);
    setForm((value) => ({ ...value, building: picked.building || (picked.kind === 'street' ? value.building : '') }));
  };

  const save = async (event) => {
    event.preventDefault();
    let location;
    if (place) {
      location = { lat: place.lat, lng: place.lng, address: { districtId: place.districtId, street: place.street, ...form } };
    } else if (call.address) {
      location = { address: { ...form } };
    } else {
      // Tətbiqdən gələn çağırışda ünvan sərbəst mətndir: üstünə bina / mənzil əlavə olunur.
      location = { address: { districtId: null, street: call.location, ...form } };
    }
    setSaving(true);
    const saved = await updateCall(call.id, { location }, t('Ünvan dəyişdirildi.'));
    setSaving(false);
    if (saved) onDone();
  };

  return (
    <form className="address-editor" onSubmit={save}>
      <AddressSearch value={call.location} onPick={pick} label="Yeni ünvanı axtar" autoFocus />
      <div className="form-four">
        <Field label="Bina">
          <input value={form.building} onChange={set('building')} />
        </Field>
        <Field label="Korpus">
          <input value={form.block} onChange={set('block')} />
        </Field>
        <Field label="Mərtəbə">
          <input value={form.floor} onChange={set('floor')} inputMode="numeric" />
        </Field>
        <Field label="Mənzil">
          <input value={form.apt} onChange={set('apt')} />
        </Field>
      </div>
      <Field label="Oriyentir">
        <input value={form.landmark} onChange={set('landmark')} placeholder={t('Məsələn, apteklə üzbəüz')} />
      </Field>
      <div className="row">
        <Button type="submit" size="sm" variant="accent" icon="check" disabled={saving}>
          {t('Ünvanı yadda saxla')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t('Ləğv et')}
        </Button>
      </div>
    </form>
  );
}
