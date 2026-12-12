// HTTP klient. Token, 401 və xəta formatı bir yerdə idarə olunur.
import { getConfig } from '../../config';

let token = null;
let onUnauthorized = () => {};

export const setAuthToken = (value) => {
  token = value;
};
export const getAuthToken = () => token;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export class ApiError extends Error {
  constructor(message, status = 0, code = 'unknown') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`${getConfig().apiUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Serverə qoşulmaq mümkün olmadı. İnterneti yoxlayın.', 0, 'network');
  }

  if (response.status === 401) {
    onUnauthorized();
    throw new ApiError('Sessiya bitib. Yenidən daxil olun.', 401, 'unauthorized');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.message || 'Sorğu yerinə yetirilmədi.', response.status, data?.code);
  }
  return data;
}

export const http = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body) => request('PUT', path, body),
  del: (path) => request('DELETE', path),
};
