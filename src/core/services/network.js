// İnternet bağlantısı. Web-də navigator.onLine; React Native-də @react-native-community/netinfo ilə əvəz olunacaq.
export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function subscribeOnline(callback) {
  if (typeof window === 'undefined') return () => {};
  const update = () => callback(isOnline());
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
  };
}
