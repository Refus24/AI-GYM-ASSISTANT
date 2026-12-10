// Storage + backend client for the AI Gym Assistant app.
// The app works offline (saves on the phone). When the Python backend is running it also
// keeps accounts and saved data there, and asks the trained model for weight advice.
import { Platform, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

// Where is the Python backend? Found automatically, nothing to type:
//  - in the browser: the backend that served the page, or port 8000 next to Expo's dev server
//  - on a phone with Expo Go: the PC that sent the app to the phone (its Wi-Fi IP), port 8000
//  - Android emulator: 10.0.2.2
function autoApi() {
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

async function call(path, { method = 'GET', body, token, timeout = 5000 } = {}) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
  getState: (token) => call('/api/state', { token }),
  putState: (token, state) => call('/api/state', { method: 'PUT', token, body: state }),
  recommend: (b) => call('/api/recommend', { method: 'POST', body: b, timeout: 9000 }),
};

// Offline accounts, used only when the backend cannot be reached. Demo-grade hash, not for real passwords.
const hash = (s) => {
  let hashValue = 2166136261;
  for (let round = 0; round < 50; round += 1)
    for (let i = 0; i < s.length; i += 1) {
      hashValue ^= s.charCodeAt(i) + round;
      hashValue = Math.imul(hashValue, 16777619) >>> 0;
    }
  return hashValue.toString(16);
};
export const localAuth = {
  register: async (email, password, name) => {
    const users = (await store.get('gym_users')) || {};
    if (users[email])
      return { error: 'This email already has an account on this device. Log in instead.' };
    users[email] = { name, pw: hash(email + password) };
    await store.set('gym_users', users);
    return { email, name };
  },
  login: async (email, password) => {
    const users = (await store.get('gym_users')) || {};
    const user = users[email];
    if (!user || user.pw !== hash(email + password)) return { error: 'Wrong email or password.' };
    return { email, name: user.name };
  },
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
