const TOKEN_KEY = 'sodmas_token';
const USER_KEY = 'sodmas_user';
const SESSION_VERSION_KEY = 'sodmas_session_version';
const SESSION_VERSION = '2';

const LEGACY_KEYS = [
  'dentalhub_token',
  'dentalhub_user',
  'snab_dental_token',
  'snab_dental_user'
];

const getStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const removeSessionValues = (storage) => {
  [TOKEN_KEY, USER_KEY, ...LEGACY_KEYS].forEach((key) => storage.removeItem(key));
};

/**
 * A storage version intentionally invalidates sessions saved by older app
 * versions. Those sessions can belong to a different API/JWT secret after a
 * deployment or a development proxy change, and would otherwise cause an
 * unnecessary 401 during application startup.
 */
const prepareStorage = (storage) => {
  if (storage.getItem(SESSION_VERSION_KEY) !== SESSION_VERSION) {
    removeSessionValues(storage);
    storage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
  }
};

const isExpiredJwt = (token) => {
  try {
    const [, payload] = token.split('.');
    if (!payload) return true;

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoded = JSON.parse(window.atob(padded));

    // Tokens issued by this API always have an expiry. Treat malformed or
    // non-expiring values as invalid instead of sending them to the server.
    return !Number.isFinite(decoded.exp) || decoded.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

export const clearAuthSession = () => {
  const storage = getStorage();
  if (!storage) return;

  removeSessionValues(storage);
  storage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
};

export const getStoredAuthToken = () => {
  const storage = getStorage();
  if (!storage) return null;

  prepareStorage(storage);
  const token = storage.getItem(TOKEN_KEY);

  if (!token || isExpiredJwt(token)) {
    if (token) clearAuthSession();
    return null;
  }

  return token;
};

export const getStoredAuthSession = () => {
  const token = getStoredAuthToken();
  if (!token) return null;

  const storage = getStorage();
  if (!storage) return { token, user: null };

  try {
    const user = JSON.parse(storage.getItem(USER_KEY) || 'null');
    return { token, user: user && typeof user === 'object' ? user : null };
  } catch {
    storage.removeItem(USER_KEY);
    return { token, user: null };
  }
};

export const saveAuthSession = (token, user) => {
  const storage = getStorage();
  if (!storage) return;

  storage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));
  LEGACY_KEYS.forEach((key) => storage.removeItem(key));
};

export const saveAuthUser = (user) => {
  const storage = getStorage();
  if (!storage) return;

  storage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
  storage.setItem(USER_KEY, JSON.stringify(user));
};
