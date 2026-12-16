function parseBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

export const APP_ENV = (import.meta.env.VITE_APP_ENV || 'development').trim().toLowerCase();
export const DEMO_MODE = parseBool(import.meta.env.VITE_DEMO_MODE, APP_ENV !== 'production');
export const isDemoMode = DEMO_MODE;
