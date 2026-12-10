// Storage + backend client for the AI Gym Assistant app.
// The app works offline (saves on the phone). When the Python backend is running it also
// keeps accounts and saved data there, and asks the trained model for weight advice.
import { Platform, NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const store = {
  get: async (k) => { try { const v = await AsyncStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  set: async (k, v) => { try { await AsyncStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  del: async (k) => { try { await AsyncStorage.removeItem(k); } catch { /* ignore */ } },
};

// Where is the Python backend? Found automatically, nothing to type:
//  - in the browser: the backend that served the page, or port 8000 next to Expo's dev server
//  - on a phone with Expo Go: the PC that sent the app to the phone (its Wi-Fi IP), port 8000
//  - Android emulator: 10.0.2.2
function autoApi() {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location && window.location.hostname) {
      // Expo's dev server (8081) runs next to the backend on 8000; a built app is served by the backend itself.
      const dev = ['8081', '19006'].includes(window.location.port);
      return dev ? `http://${window.location.hostname}:8000` : window.location.origin;
    }
    const url = (NativeModules && NativeModules.SourceCode && NativeModules.SourceCode.scriptURL) || '';
    const m = url.match(/^https?:\/\/([^/:]+)/);
    if (m && m[1] && m[1] !== 'localhost' && m[1] !== '127.0.0.1') return `http://${m[1]}:8000`;
  } catch { /* fall through */ }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
}
export const DEFAULT_API = autoApi();
let base = DEFAULT_API;
export const setApiBase = (u) => { base = (u || DEFAULT_API).replace(/\/+$/, ''); };
export const getApiBase = () => base;

async function call(path, { method = 'GET', body, token, timeout = 5000 } = {}) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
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
  let h = 2166136261;
  for (let r = 0; r < 50; r += 1) for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16);
};
export const localAuth = {
  register: async (email, password, name) => {
    const users = (await store.get('gym_users')) || {};
    if (users[email]) return { error: 'This email already has an account on this device. Log in instead.' };
    users[email] = { name, pw: hash(email + password) };
    await store.set('gym_users', users);
    return { email, name };
  },
  login: async (email, password) => {
    const users = (await store.get('gym_users')) || {};
    const u = users[email];
    if (!u || u.pw !== hash(email + password)) return { error: 'Wrong email or password.' };
    return { email, name: u.name };
  },
};

// Daily targets: Mifflin-St Jeor BMR x 1.5 activity, goal adjustment, protein 1.8 g/kg, fat 28 % of energy.
export function estimateTargets(p) {
  const w = parseFloat(p.weight); const h = parseFloat(p.height); const a = parseFloat(p.age);
  if (!(w > 0 && h > 0 && a > 0)) return { kcal: 2400, protein: 160, carbs: 280, fat: 70 };
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.sex === 'Female' ? -161 : 5);
  let kcal = Math.round(bmr * 1.5);
  if (p.goal === 'Lose fat') kcal -= 400;
  if (p.goal === 'Build muscle') kcal += 250;
  const protein = Math.round(w * 1.8);
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat };
}
