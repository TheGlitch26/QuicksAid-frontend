# React Native-ə keçid planı

Kod iki qata bölünüb ki, mobil tətbiqə keçəndə yalnız UI yenidən yazılsın.

## Olduğu kimi köçən hissə: `src/core/`

`core/` içində DOM, CSS və `import.meta` istifadə olunmur. Brauzerə toxunan yalnız servis faylları var (aşağıdakı cədvəl).
Context-lər, hook-lar, API qatı, triage, statistika və format funksiyaları React Native-də dəyişmədən işləyir.

| Fayl | Web-də | React Native-də |
| --- | --- | --- |
| `services/storage.js` | `localStorage` | `@react-native-async-storage/async-storage` (interfeys eynidir: `get/set/remove`, hamısı async) |
| `services/location.js` | `navigator.geolocation` | `expo-location` (`getCurrentLocation()` eyni formada obyekt qaytarmalıdır) |
| `services/recorder.js` | `MediaRecorder` | `expo-av` (`startRecording()` eyni `{ stop() → { seconds, url } }` obyektini qaytarmalıdır) |
| `services/network.js` | `navigator.onLine` + `online/offline` hadisələri | `@react-native-community/netinfo` (`isOnline()`, `subscribeNetwork(fn)` eyni qalır) |
| `services/alerts.js` | WebAudio səs + Notification API | `expo-av` (səs) + `expo-notifications` (yerli bildiriş); `playAlert`, `notify`, `requestNotificationPermission` adları eyni qalır |
| `i18n/` | dəyişmir | dəyişmir (`t()` saf JS-dir) |
| `config.js` | `main.jsx` Vite env-dən doldurur | `App.js` `expo-constants`-dan doldurur |
| `services/api/httpApi.js` | `fetch`, `WebSocket` | Eynidir — hər ikisi RN-də var |

## Yenidən yazılan hissə: `src/web/` → `src/native/`

| Web | React Native |
| --- | --- |
| `div`, `button`, `input` | `View`, `Pressable`, `TextInput` |
| CSS faylları | `StyleSheet.create`; rənglər birbaşa `core/theme/tokens.js`-dən |
| `web/App.jsx`-dəki `urlAdapter` | React Navigation (bottom tabs). Ekran adları eynidir: `home`, `chat`, `map`, `medications`, `profile` |
| `components/Icon.jsx` (SVG) | `react-native-svg` — eyni `path` məlumatı ilə |
| `components/GeoMap.jsx` (Leaflet / DemoMap) | `react-native-maps` — `items` və `lat/lng` eyni formadadır |
| `web/pwa.js`, `public/sw.js` (quraşdırma, push) | Lazım deyil — tətbiq mağazadan quraşdırılır; push üçün `expo-notifications` |
| `:root[data-text='large']` (zoom) | `PixelRatio`/`fontScale` və ya tokens-də şrift ölçüsünü artırmaq |
| `<a href="tel:103">` | `Linking.openURL('tel:103')` |
| `Modal` (aşağıdan açılan vərəq) | `@gorhom/bottom-sheet` və ya RN `Modal` |
| Bildiriş zəngi | Əlavə olaraq `expo-notifications` ilə push |
| Fayl seçmə | `expo-document-picker` |
| `<audio controls>` (səs mesajı) | `expo-av` ilə pleyer |
| `components/Select.jsx`, `TimePicker.jsx` | Aşağıdan açılan vərəqdə siyahı; saat üçün `@react-native-community/datetimepicker` |

## Tövsiyə olunan ardıcıllıq

1. Expo layihəsi yaradın, `src/core/`-u kopyalayın, `storage.js`, `location.js` və `recorder.js`-i dəyişin.
2. `App.js`-də provider-ləri `web/App.jsx`-dəki sıra ilə qurun (sıra vacibdir: Settings → Toast → Auth → Profile → Family → Medication → Notification → Sos → Admin).
3. Ekranları bu sıra ilə yazın: Auth (+ ChangePassword) → Home + SOS → Profile → Medications → Chat → Map → Dispatcher.
4. Dispetçer konsolu və admin paneli geniş ekran üçündür; mobil tətbiqdə onları yalnız web-də buraxmaq tövsiyə olunur.

## Kod yazarkən qorunmalı qaydalar

- `core/`-a heç vaxt DOM, CSS və ya brauzer API-si əlavə etməyin.
- UI komponentləri `fetch` çağırmır — yalnız context və hook-lardan istifadə edir.
- Rəng yalnız `tokens.js`-də təyin olunur.
- İstifadəçiyə görünən hər mətn `t('…')`-dan keçir; yeni mətni `i18n/en.js` və `ru.js`-ə də əlavə edin.
- Yeni ekran əlavə edəndə məntiqi (state, hesablamalar) hook və ya context-ə, görünüşü isə feature qovluğuna yazın.
