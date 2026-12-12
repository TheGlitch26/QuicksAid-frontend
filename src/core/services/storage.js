// Asinxron key-value saxlama. Web-də localStorage, React Native-də AsyncStorage ilə eyni interfeys.
// Yalnız bu fayl dəyişəcək; qalan kod (hooks, context) olduğu kimi qalır.
const memory = new Map();

const hasLocalStorage = () => {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
};

export const storage = {
  async get(key, fallback = null) {
    try {
      const raw = hasLocalStorage() ? window.localStorage.getItem(key) : memory.get(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  async set(key, value) {
    const raw = JSON.stringify(value);
    memory.set(key, raw);
    try {
      if (hasLocalStorage()) window.localStorage.setItem(key, raw);
    } catch {
      // Storage dolubsa və ya bağlıdırsa, yaddaşda qalır.
    }
  },
  async remove(key) {
    memory.delete(key);
    try {
      if (hasLocalStorage()) window.localStorage.removeItem(key);
    } catch {
      // səssiz keç
    }
  },
};
