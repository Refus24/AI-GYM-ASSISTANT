// Sign in, sign out, and keeping the saved data up to date (on the device and on the server).
import { useEffect, useState } from 'react';
import { api, localAuth, store } from '../services/api';

export function useAccount({ server, plan, food }) {
  const [session, setSession] = useState(null); // { email, name, token|null }
  const [booting, setBooting] = useState(true);
  const [sync, setSync] = useState('local');

  // Load the newest saved state: the device's copy, or the server's if that one is newer.
  const loadState = async (sess) => {
    let saved = await store.get(`gym_state_${sess.email}`);
    if (sess.token) {
      const res = await api.getState(sess.token);
      const remote = res.ok && res.data.state;
      if (remote && (!saved || (remote.savedAt || 0) > (saved.savedAt || 0))) saved = remote;
    }
    if (saved && saved.profile && saved.weeks) {
      plan.load(saved);
      food.load(saved);
    }
  };

  const open = async (sess) => {
    await store.set('gym_session', sess);
    setSession(sess);
    await loadState(sess);
  };

  useEffect(() => {
    (async () => {
      await server.connect();
      const sess = await store.get('gym_session');
      if (sess) {
        setSession(sess);
        await loadState(sess);
      }
      setBooting(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once at start-up
  }, []);

  // mode: 'signup' or 'login'. Uses an account on the device when the server is unreachable.
  const signIn = async (mode, { email, password, name }) => {
    const cleanEmail = email.trim().toLowerCase();
    const res =
      mode === 'signup'
        ? await api.register({ email: cleanEmail, password, name })
        : await api.login({ email: cleanEmail, password });
    let sess;
    if (res.offline) {
      server.setServerUp(false);
      const local =
        mode === 'signup'
          ? await localAuth.register(cleanEmail, password, name)
          : await localAuth.login(cleanEmail, password);
      if (local.error) return { error: local.error };
      sess = { email: cleanEmail, name: local.name || name, token: null };
    } else if (!res.ok) {
      return { error: (res.data && res.data.error) || 'Something went wrong. Try again.' };
    } else {
      server.setServerUp(true);
      sess = { email: cleanEmail, name: res.data.name || name, token: res.data.token };
    }
    await open(sess);
    return {};
  };

  const guest = () => open({ email: 'guest', name: 'Guest', token: null });

  const signOut = async () => {
    await store.del('gym_session');
    setSession(null);
    plan.clear();
    food.clear();
  };

  // Save 0.7 s after the last change.
  const { profile, weeks, todayIdx, streak } = plan;
  const { meals, mealsDate } = food;
  useEffect(() => {
    if (!session || !profile || !weeks) return undefined;
    const timer = setTimeout(async () => {
      const snapshot = { profile, weeks, todayIdx, streak, meals, mealsDate, savedAt: Date.now() };
      await store.set(`gym_state_${session.email}`, snapshot);
      if (session.token) {
        const res = await api.putState(session.token, snapshot);
        setSync(res.ok ? 'synced' : 'offline');
      } else setSync('local');
    }, 700);
    return () => clearTimeout(timer);
  }, [session, profile, weeks, todayIdx, streak, meals, mealsDate]);

  return { session, booting, sync, signIn, guest, signOut };
}
