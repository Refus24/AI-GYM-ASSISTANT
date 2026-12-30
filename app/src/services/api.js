// Storage + backend client for the AI Gym Assistant app.
// The app works offline (saves on the phone). When the Python backend is running it also
// keeps accounts and saved data there, and asks the trained model for weight advice.
import { Platform, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

export const store = {
  get: async (key) => {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  },
  set: async (key, value) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  },
  del: async (key) => {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

// The signed-in session holds the login token. On a phone it goes into the system's encrypted
// keychain; a browser has no such place, so there it uses normal storage (the server's
// Content-Security-Policy keeps outside scripts away from it).
const SESSION = 'gym_session';
const keychain = Platform.OS !== 'web';
let authToken = null; // of the signed-in user, sent with requests that work with or without one
// With Clerk the token is 'clerk' and a fresh short-lived token is asked from Clerk for each request.
let tokenProvider = async () => null;
export const setTokenProvider = (fn) => {
  tokenProvider = fn;
};
export const sessionStore = {
  get: async () => {
    if (!keychain) return store.get(SESSION);
    try {
      const value = await SecureStore.getItemAsync(SESSION);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  },
  set: async (session) => {
    authToken = session.token;
    if (session.token === 'clerk') return; // Clerk keeps its own login
    if (!keychain) return store.set(SESSION, session);
    try {
      await SecureStore.setItemAsync(SESSION, JSON.stringify(session));
    } catch {
      /* the user stays signed in until the app closes */
    }
  },
  del: async () => {
    authToken = null;
    await store.del(SESSION); // also the copy an older version kept in normal storage
    if (keychain) await SecureStore.deleteItemAsync(SESSION).catch(() => {});
  },
};

// Where is the Python backend? A released phone app is built with its https address:
//    EXPO_PUBLIC_API_URL=https://your-domain
// Otherwise it is found automatically, nothing to type:
//  - in the browser: the backend that served the page, or port 8000 next to Expo's dev server
//  - on a phone with Expo Go: the PC that sent the app to the phone (its Wi-Fi IP), port 8000
//  - Android emulator: 10.0.2.2
function autoApi() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  try {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.location &&
      window.location.hostname
    ) {
      // Expo's dev server (8081) runs next to the backend on 8000; a built app is served by the backend itself.
      const dev = ['8081', '19006'].includes(window.location.port);
      return dev ? `http://${window.location.hostname}:8000` : window.location.origin;
    }
    // Expo Go: the address of the PC that sent the app (e.g. 192.168.1.20:8090) is also the backend's PC.
    const hostUri = Constants.expoConfig && Constants.expoConfig.hostUri;
    if (hostUri) {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:8000`;
    }
    const url =
      (NativeModules && NativeModules.SourceCode && NativeModules.SourceCode.scriptURL) || '';
    const match = url.match(/^https?:\/\/([^/:]+)/);
    if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1')
      return `http://${match[1]}:8000`;
  } catch {
    /* fall through */
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
}
export const DEFAULT_API = autoApi();
let base = DEFAULT_API;
export const setApiBase = (user) => {
  base = (user || DEFAULT_API).replace(/\/+$/, '');
};
export const getApiBase = () => base;

async function call(
  path,
  { method = 'GET', body, token, timeout = 5000, loginOptional = false } = {},
) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const bearer = token === 'clerk' ? await tokenProvider() : token;
    // Clerk did not answer: treat it like being offline, not like being logged out
    if (token && !bearer && !loginOptional) return { ok: false, offline: true, data: {} };
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, offline: true, data: {} };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const api = {
  health: () => call('/api/health', { timeout: 2500 }),
  register: (b) => call('/api/register', { method: 'POST', body: b }),
  login: (b) => call('/api/login', { method: 'POST', body: b }),
  getState: (token) => call('/api/state', { token, timeout: 15000 }), // a cloud server may need to wake up
  putState: (token, state) => call('/api/state', { method: 'PUT', token, body: state }),
  logout: (token) => call('/api/logout', { method: 'POST', body: {}, token }),
  deleteAccount: (token, password) =>
    call('/api/account', { method: 'DELETE', body: { password }, token }),
  giveConsent: (token) =>
    call('/api/consent', { method: 'POST', body: { health_data: true, age_16: true }, token }),
  withdrawConsent: (token) => call('/api/consent', { method: 'DELETE', token }),
  exportData: (token) => call('/api/export', { token, timeout: 15000 }),
  ownerSummary: (token) => call('/api/owner/summary', { token }),
  recommend: (b) =>
    call('/api/recommend', {
      method: 'POST',
      body: b,
      token: authToken,
      timeout: 9000,
      loginOptional: true,
    }),
};

// Daily targets: Mifflin-St Jeor BMR x 1.5 activity, goal adjustment, protein 1.8 g/kg, fat 28 % of energy.
export function estimateTargets(profile) {
  const weight = parseFloat(profile.weight);
  const height = parseFloat(profile.height);
  const age = parseFloat(profile.age);
  if (!(weight > 0 && height > 0 && age > 0))
    return { kcal: 2400, protein: 160, carbs: 280, fat: 70 };
  const bmr = 10 * weight + 6.25 * height - 5 * age + (profile.sex === 'Female' ? -161 : 5);
  let kcal = Math.round(bmr * 1.5);
  if (profile.goal === 'Lose fat') kcal -= 400;
  if (profile.goal === 'Build muscle') kcal += 250;
  const protein = Math.round(weight * 1.8);
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat };
}
