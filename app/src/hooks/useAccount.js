// Sign in, sign out, and keeping the saved data up to date (on the device and on the server).
//
// A session is { email, name, token }. The token is null for a guest, 'clerk' for a Clerk login
// (Clerk hands out a fresh real token for each request), or the token of the app's own login.
import { useEffect, useRef, useState } from 'react';
import { api, sessionStore, setTokenProvider, store } from '../services/api';
import { saveFile } from '../utils/saveFile';

const CLERK_WAIT_MS = 8000; // then the app opens without Clerk, for example with no internet
const LAST_CLERK = 'gym_last_clerk'; // who used this device last: only the name and email
const stateKey = (email) => `gym_state_${email}`;

// `clerk` is the adapter from ClerkBridge when Clerk login is switched on, otherwise null.
export function useAccount({ server, plan, food, say, clerk = null, clerkOn = false }) {
  const [session, setSession] = useState(null);
  const [owner, setOwner] = useState(false); // decided by the server
  const [bootingLocal, setBooting] = useState(true);
  const [waitingForClerk, setWaiting] = useState(clerkOn);
  const [loadFailed, setLoadFailed] = useState(false);
  const [needsConsent, setNeedsConsent] = useState(false); // the server has no consent yet
  const [sync, setSync] = useState('local');
  const booting = bootingLocal || waitingForClerk;

  const clerkNow = useRef(clerk);
  useEffect(() => {
    clerkNow.current = clerk;
  });

  // While the app itself logs out, the Clerk effect below must not clear things a second time:
  // it could come late and close the guest session that was just opened.
  const leaving = useRef(false);
  const leave =
    (action) =>
    async (...args) => {
      leaving.current = true;
      try {
        return await action(...args);
      } finally {
        leaving.current = false;
      }
    };

  // Load the newest saved state: the device's copy, or the server's if that one is newer.
  const loadState = async (sess) => {
    setLoadFailed(false);
    let saved = await store.get(stateKey(sess.email));
    if (sess.token) {
      const res = await api.getState(sess.token);
      if (res.status === 401 && sess.token !== 'clerk') return expired();
      setOwner(res.ok && res.data.owner === true);
      setNeedsConsent(res.ok && res.data.consent === null);
      const remote = res.ok && res.data.state;
      if (remote && (!saved || (remote.savedAt || 0) > (saved.savedAt || 0))) saved = remote;
      // Starting fresh now could overwrite workouts that are safe on the server.
      if (!res.ok && !saved) setLoadFailed(true);
    }
    if (saved && saved.profile && saved.weeks) {
      plan.load(saved);
      food.load(saved);
    }
  };

  const forget = async () => {
    await sessionStore.del();
    await store.del(LAST_CLERK);
    setSession(null);
    setOwner(false);
    setLoadFailed(false);
    setNeedsConsent(false);
    plan.clear();
    food.clear();
  };

  const expired = async () => {
    await forget();
    say('Your login has expired. Please log in again.');
  };

  const open = async (sess) => {
    await sessionStore.set(sess);
    if (sess.token === 'clerk') await store.set(LAST_CLERK, { email: sess.email, name: sess.name });
    setSession(sess);
    await loadState(sess);
  };

  // At start-up: reopen the session of the app's own login, or of a guest.
  useEffect(() => {
    (async () => {
      setTokenProvider(async () => {
        const adapter = clerkNow.current;
        return adapter && adapter.signedIn ? adapter.getToken() : null;
      });
      await server.connect();
      // a session saved by version 2.0 sits in normal storage
      const sess = (await sessionStore.get()) || (await store.get('gym_session'));
      if (sess) await open(sess);
      setBooting(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once at start-up
  }, []);

  // Clerk logged the person in or out (or found an earlier login): follow it.
  const clerkLoaded = !!clerk && clerk.loaded;
  const clerkSignedIn = clerkLoaded && clerk.signedIn;
  useEffect(() => {
    if (!clerkLoaded) return;
    (async () => {
      const isClerkSession = session?.token === 'clerk';
      if (clerkSignedIn && !isClerkSession)
        await open({ email: clerk.email || 'clerk', name: clerk.name, token: 'clerk' });
      else if (!clerkSignedIn && isClerkSession && !leaving.current) await forget();
      setWaiting(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to Clerk's login state only
  }, [clerkLoaded, clerkSignedIn]);

  // No answer from Clerk (a gym basement): open the last person's data that is on this device.
  useEffect(() => {
    if (!waitingForClerk) return undefined;
    const timer = setTimeout(async () => {
      const last = await store.get(LAST_CLERK);
      if (last) await open({ ...last, token: 'clerk' });
      setWaiting(false);
    }, CLERK_WAIT_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer, stopped when Clerk answers
  }, [waitingForClerk]);

  // The app's own login. mode: 'signup' or 'login'.
  const signIn = async (mode, { email, password, name }) => {
    const res =
      mode === 'signup'
        ? await api.register({ email, password, name })
        : await api.login({ email, password });
    if (res.offline) {
      server.setServerUp(false);
      return { error: 'Cannot reach the server. Try again, or continue without an account.' };
    }
    if (!res.ok) return { error: res.data?.error || 'Something went wrong. Try again.' };
    server.setServerUp(true);
    await open({ email, name: res.data.name || name, token: res.data.token });
    return {};
  };

  const guest = () => open({ email: 'guest', name: 'Guest', token: null });

  // Everything that is saved for a user.
  const { profile, weeks, todayIdx, streak } = plan;
  const { meals, mealsDate, customFoods } = food;
  const snapshot = () => ({
    profile,
    weeks,
    todayIdx,
    streak,
    meals,
    mealsDate,
    customFoods,
    savedAt: Date.now(),
  });

  // Save 0.7 s after the last change.
  useEffect(() => {
    if (!session || !profile || !weeks || needsConsent) return undefined;
    const timer = setTimeout(async () => {
      const state = snapshot();
      await store.set(stateKey(session.email), state);
      if (!session.token) return setSync('local');
      const res = await api.putState(session.token, state);
      if (res.status === 401 && session.token !== 'clerk') return expired();
      if (res.status === 403) setNeedsConsent(true); // taken back on another device
      return setSync(res.ok ? 'synced' : 'offline');
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saves when the data changes
  }, [session, profile, weeks, todayIdx, streak, meals, mealsDate, customFoods, needsConsent]);

  // Log out. Once the server has everything, nothing about the person stays on this device.
  const signOut = async () => {
    if (session?.token) {
      // without consent nothing may be sent, so there is nothing to wait for
      const saved =
        needsConsent || !profile || !weeks || (await api.putState(session.token, snapshot())).ok;
      if (saved) await store.del(stateKey(session.email));
      if (session.token === 'clerk') await clerk?.signOut();
      else await api.logout(session.token); // ends the token on the server
    }
    await forget();
  };

  const agree = async () => {
    const res = await api.giveConsent(session.token);
    if (!res.ok) return { error: 'Cannot reach the server. Try again.' };
    setNeedsConsent(false);
    return {};
  };

  // Take the consent back: the saved data disappears from the server and from this device.
  const withdraw = async () => {
    const res = await api.withdrawConsent(session.token);
    if (!res.ok) return { error: 'Cannot reach the server. Try again.' };
    await store.del(stateKey(session.email));
    if (session.token === 'clerk') await clerk?.signOut();
    else await api.logout(session.token);
    await forget();
    say('Your saved data was deleted.');
    return {};
  };

  // A copy of everything: from the server, or from this device for a guest.
  const download = async () => {
    let copy = { data: snapshot() };
    if (session.token) {
      const res = await api.exportData(session.token);
      if (!res.ok) return { error: 'Cannot reach the server. Try again.' };
      copy = { email: session.email, picture: clerk?.photo || null, ...res.data };
    }
    await saveFile('my-gym-data.json', JSON.stringify(copy, null, 2));
    return {};
  };

  const deleteAccount = async (password) => {
    const res = await api.deleteAccount(session.token, password);
    if (res.offline) return { error: 'Cannot reach the server. Try again.' };
    if (!res.ok) return { error: res.data?.error || 'Could not delete the account.' };
    await store.del(stateKey(session.email));
    let done = 'Your account and its data were deleted.';
    if (session.token === 'clerk') {
      try {
        await clerk.deleteUser();
      } catch {
        // Clerk wants a recent login before it deletes one
        done = 'Your data was deleted. To remove the login too, log in and delete once more.';
        await clerk.signOut().catch(() => {});
      }
    }
    await forget();
    say(done);
    return {};
  };

  return {
    session,
    owner,
    booting,
    sync,
    loadFailed,
    needsConsent,
    agree,
    withdraw: leave(withdraw),
    download,
    retryLoad: () => loadState(session),
    signIn,
    guest,
    signOut: leave(signOut),
    deleteAccount: leave(deleteAccount),
  };
}
