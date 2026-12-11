const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');
const TOKEN_KEY = 'skillbridge_token';

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function extractMessage(data, fallback) {
  const detail = data && data.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.detail || 'Invalid value')
      .filter(Boolean)
      .join(' ');
  }
  if (detail && typeof detail === 'object' && detail.message) return detail.message;
  if (data && typeof data.message === 'string') return data.message;
  return fallback;
}

async function request(path, { method = 'GET', body, form = false } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const options = { method, headers };
  if (form) {
    options.body = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${BASE}${path}`, options);
  } catch {
    throw new ApiError(
      'Cannot reach the SkillBridge API. Check that the backend is running and VITE_API_URL is correct.',
      0
    );
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else if (contentType.includes('text/')) {
    data = await response.text();
  }

  if (!response.ok) {
    if (response.status === 401 && getToken()) {
      clearToken();
      window.dispatchEvent(new Event('skillbridge:unauthorized'));
    }
    throw new ApiError(extractMessage(data, `Request failed (${response.status})`), response.status, data);
  }
  return data;
}

async function download(path, filename) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError('Cannot reach the SkillBridge API.', 0);
  }
  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* ignore */
    }
    throw new ApiError(extractMessage(data, 'Download failed.'), response.status, data);
  }
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename || 'skillbridge-export.txt';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData) => request(path, { method: 'POST', body: formData, form: true }),
  download,
  base: BASE,
};
