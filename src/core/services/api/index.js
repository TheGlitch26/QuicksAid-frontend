// UI və context-lər yalnız bu "api" obyektini tanıyır.
// Rejim .env-dəki VITE_API_MODE ilə seçilir: "mock" (default) və ya "http".
import { getConfig } from '../../config';
import { httpApi } from './httpApi';
import { mockApi } from './mockApi';

export const api = new Proxy(
  {},
  {
    get: (_, method) => (getConfig().apiMode === 'http' ? httpApi : mockApi)[method],
  },
);

export { ApiError, setAuthToken, setUnauthorizedHandler } from './client';
