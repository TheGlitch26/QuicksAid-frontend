import { useRef, useState } from 'react';
import Icon from './Icon';
import { Avatar } from './UI';
import { t } from '../../core/i18n';

// Şəkli brauzerdə kiçildir (256 px, JPEG) ki, serverə böyük fayl getməsin.
function shrink(file, size = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const side = Math.min(image.width, image.height);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Profil şəkli: istifadəçi öz şəklini qoya və ya silə bilər. Silinəndə sənəd şəkli (varsa) göstərilir.
export default function PhotoPicker({ name, photo, fallback, onChange }) {
  const fileRef = useRef(null);
  const [error, setError] = useState(null);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t('Yalnız şəkil faylı seçin.'));
      return;
    }
    try {
      setError(null);
      onChange(await shrink(file));
    } catch {
      setError(t('Şəkli oxumaq alınmadı. Başqa fayl seçin.'));
    }
  };

  return (
    <div className="photo-picker">
      <Avatar name={name} size="xl" src={photo || fallback} />
      <div className="stack-sm">
        <div className="row wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
            <Icon name="image" size={15} /> {t(photo ? 'Şəkli dəyiş' : 'Şəkil yüklə')}
          </button>
          {photo && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
              <Icon name="trash" size={15} /> {t('Sil')}
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
        {error && (
          <small className="field-error" role="alert">
            <Icon name="alert-circle" size={13} /> {error}
          </small>
        )}
      </div>
    </div>
  );
}
