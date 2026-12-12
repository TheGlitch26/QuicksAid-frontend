// Məkan xidməti. Web-də navigator.geolocation, React Native-də expo-location ilə əvəz olunacaq.
// Hər halda Promise qaytarır ki, UI eyni qalsın.
export const DEMO_LOCATION = { label: 'Bakı, Nərimanov · demo koordinat', source: 'fallback', error: null };

export function getCurrentLocation({ timeout = 2500 } = {}) {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ ...DEMO_LOCATION, error: 'unsupported' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          label: `GPS ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
          source: 'gps',
          error: null,
          latitude: coords.latitude,
          longitude: coords.longitude,
        }),
      () => resolve({ ...DEMO_LOCATION, error: 'denied' }),
      { timeout, maximumAge: 60000 },
    );
  });
}
