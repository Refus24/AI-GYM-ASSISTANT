// Sign in, sign out, and keeping the saved data up to date (on the device and on the server).
import { useEffect, useState } from 'react';
import { api, sessionStore, setTokenProvider, store } from '../services/api';

// `clerk` is the adapter from ClerkBridge when Clerk login is switched on, otherwise null.
export function useAccount({ server, plan, food, say, clerk = null, clerkOn = false }) {
  const [session, setSession] = useState(null); // { email, name, token|null }
  const [bootingLocal, setBooting] = useState(true);
  const booting = bootingLocal || (clerkOn && !(clerk && clerk.loaded)); // wait for Clerk to load
  const [sync, setSync] = useState('local');

  // Load the newest saved state: the device's copy, or the server's if that one is newer.
  const loadState = async (sess) => {
    let saved = await store.get(`gym_state_${sess.email}`);
    if (sess.token) {
      const res = await api.getState(sess.token);
      if (res.status === 401) return expired();
      const remote = res.ok && res.data.state;
      if (remote && (!saved || (remote.savedAt || 0) > (saved.savedAt || 0))) saved = remote;
    }
    if (saved && saved.profile && saved.weeks) {
      plan.load(saved);
      food.load(saved);
    }
  };

  const forget = async () => {
    await sessionStore.del();
    setSession(null);
    plan.clear();
    food.clear();
  };

  const expired = async () => {
    await forget();
    say('Your login has expired. Please log in again.');
  };

  const open = async (sess) => {
    await sessionStore.set(sess);
    setSession(sess);
    await loadState(sess);
  };

  useEffect(() => {
    (async () => {
      await server.connect();
      // a session saved by version 2.0 sits in normal storage
      const sess = (await sessionStore.get()) || (await store.get('gym_session'));
      if (sess) {
        await sessionStore.set(sess);
        setSession(sess);
        await loadState(sess);
      }
      setBooting(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once at start-up
  }, []);

  // Clerk logged the person in (or an earlier Clerk login was found): use it as the session.
  useEffect(() => {
    if (!clerk || !clerk.loaded) return;
    (async () => {
      if (clerk.signedIn && !(session && session.token === 'clerk')) {
        setTokenProvider(clerk.getToken);
        await open({ email: clerk.email || 'clerk', name: clerk.name, token: 'clerk' });
      } else if (!clerk.signedIn && session && session.token === 'clerk') {
        await forget();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to Clerk's login state only
  }, [clerk && clerk.loaded, clerk && clerk.signedIn]);

  // mode: 'signup' or 'login'.
  const signIn = async (mode, { email, password, name }) => {
    const cleanEmail = email.trim().toLowerCase();
    const res =
      mode === 'signup'
        ? await api.register({ email: cleanEmail, password, name })
        : await api.login({ email: cleanEmail, password });
    if (res.offline) {
      server.setServerUp(false);
      return { error: 'Cannot reach the server. Try again, or continue without an account.' };
    }
    if (!res.ok)
      return { error: (res.data && res.data.error) || 'Something went wrong. Try again.' };
    server.setServerUp(true);
    const sess = { email: cleanEmail, name: res.data.name || name, token: res.data.token };
    await open(sess);
    return {};
  };

  const guest = () => open({ email: 'guest', name: 'Guest', token: null });

  const signOut = async () => {
    if (session && session.token === 'clerk') await clerk.signOut();
    else if (session && session.token) await api.logout(session.token); // ends the token on the server
    await forget();
  };

  const deleteAccount = async (password) => {
    const res = await api.deleteAccount(session.token, password);
    if (res.offline) return { error: 'Cannot reach the server. Try again.' };
    if (!res.ok) return { error: (res.data && res.data.error) || 'Could not delete the account.' };
    await store.del(`gym_state_${session.email}`);
    if (session.token === 'clerk') await clerk.deleteUser().catch(() => {});
    await forget();
    say('Your account and its data were deleted.');
    return {};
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
        if (res.status === 401) expired();
        else setSync(res.ok ? 'synced' : 'offline');
      } else setSync('local');
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saves when the data changes
  }, [session, profile, weeks, todayIdx, streak, meals, mealsDate]);

  return { session, booting, sync, signIn, guest, signOut, deleteAccount };
}
