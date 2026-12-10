/**
 * AI Gym Assistant (React Native / Expo)
 *
 * App shell: account, saved state, page navigation and the timer. The pages live in
 * src/screens/, reusable UI in src/components/, plan and statistics logic in src/domain/,
 * and the backend client and offline storage in src/services/api.js.
 * Swipe between Workout, Progress, Nutrition and Profile.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, ScrollView, StatusBar, Text, View, useWindowDimensions } from 'react-native';
import { ND } from './src/components/animation';
import { FoodSheet } from './src/components/nutrition/FoodSheet';
import { Toast } from './src/components/Toast';
import { SplitSheet } from './src/components/workout/SplitSheet';
import { DAY_NAMES, PAGES, PROFILE_PAGE, START_DAY, START_STREAK } from './src/constants';
import { PLAN_BY_DAYS, makeSession, nthOf, seedWeeks, titleOf } from './src/domain/plan';
import { daySets } from './src/domain/stats';
import { AuthScreen } from './src/screens/AuthScreen';
import { Nutrition } from './src/screens/NutritionScreen';
import { Onboarding } from './src/screens/OnboardingScreen';
import { Profile } from './src/screens/ProfileScreen';
import { Progress } from './src/screens/ProgressScreen';
import { Splash } from './src/screens/SplashScreen';
import { Workout } from './src/screens/WorkoutScreen';
import { DEFAULT_API, api, estimateTargets, getApiBase, localAuth, setApiBase, store } from './src/services/api';
import { s } from './src/styles';
import { C, TOP } from './src/theme';
import { todayKey } from './src/utils/format';

/* ---------- app shell ---------- */

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const bg = 'radial-gradient(60% 40% at 20% 20%, rgba(132,204,22,0.10), transparent), #05070c';
  document.documentElement.style.background = '#05070c';
  document.body.style.background = bg;
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
}

export default function App() {
  const { width: winW } = useWindowDimensions();
  const width = Platform.OS === 'web' ? Math.min(winW, 460) : winW;   // phone-width column when opened in a browser
  const scrollX = useRef(new Animated.Value(0)).current;
  const pager = useRef(null);
  const pageRef = useRef(0);
  const [page, setPage] = useState(0);
  const [splash, setSplash] = useState(true);
  const [kb, setKb] = useState(false);
  const [H, setH] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(null);

  const [profile, setProfile] = useState(null);       // null until onboarding is done
  const [weeks, setWeeks] = useState(null);
  const [todayIdx, setTodayIdx] = useState(START_DAY);
  const [streak, setStreak] = useState(START_STREAK);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [boot, setBoot] = useState(true);
  const [session, setSession] = useState(null);       // { email, name, token|null }
  const [meals, setMeals] = useState([]);
  const [mealsDate, setMealsDate] = useState(todayKey());
  const [foodSlot, setFoodSlot] = useState(null);
  const [sync, setSync] = useState('local');
  const [serverUp, setServerUp] = useState(false);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API);

  const say = (msg) => setToast({ msg, key: Date.now() });

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  const goTo = useCallback((i) => {
    pageRef.current = i;
    setPage(i);
    if (pager.current) pager.current.scrollTo({ x: i * width, animated: true });
  }, [width]);

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: ND,
      listener: (e) => {
        const p = Math.round(e.nativeEvent.contentOffset.x / width);
        if (p !== pageRef.current && p >= 0 && p < PAGES.length) {
          pageRef.current = p;
          setPage(p);
        }
      },
    },
  );

  // account, saving, server
  const applyState = (st) => {
    setProfile(st.profile); setWeeks(st.weeks); setTodayIdx(st.todayIdx); setStreak(st.streak);
    const same = st.mealsDate === todayKey();
    setMeals(same ? (st.meals || []) : []); setMealsDate(todayKey());
    setSeconds(0); setRunning(false);
  };
  const loadState = async (sess) => {
    let st = await store.get(`gym_state_${sess.email}`);
    if (sess.token) {
      const r = await api.getState(sess.token);
      if (r.ok && r.data.state && (!st || (r.data.state.savedAt || 0) > (st.savedAt || 0))) st = r.data.state;
    }
    if (st && st.profile && st.weeks) applyState(st);
  };
  useEffect(() => {
    (async () => {
      const url = await store.get('gym_api');
      if (url) { setApiBase(url); setApiUrl(url); }
      let h = await api.health();
      if (!h.ok && url) { setApiBase(DEFAULT_API); setApiUrl(getApiBase()); h = await api.health(); if (h.ok) await store.del('gym_api'); }
      setServerUp(h.ok);
      const sess = await store.get('gym_session');
      if (sess) { setSession(sess); await loadState(sess); }
      setBoot(false);
    })();
  }, []);
  const handleAuth = async (mode, { email, password, name }) => {
    const em = email.trim().toLowerCase();
    let res = mode === 'signup' ? await api.register({ email: em, password, name }) : await api.login({ email: em, password });
    let sess;
    if (res.offline) {
      setServerUp(false);
      const r = mode === 'signup' ? await localAuth.register(em, password, name) : await localAuth.login(em, password);
      if (r.error) return { error: r.error };
      sess = { email: em, name: r.name || name, token: null };
    } else if (!res.ok) {
      return { error: (res.data && res.data.error) || 'Something went wrong. Try again.' };
    } else {
      setServerUp(true);
      sess = { email: em, name: res.data.name || name, token: res.data.token };
    }
    await store.set('gym_session', sess);
    setSession(sess);
    await loadState(sess);
    return {};
  };
  const guest = async () => {
    const sess = { email: 'guest', name: 'Guest', token: null };
    await store.set('gym_session', sess); setSession(sess); await loadState(sess);
  };
  // re-check the backend every 15 s, so starting it after the app still turns the status green
  useEffect(() => {
    const id = setInterval(async () => { const h = await api.health(); setServerUp(h.ok); }, 15000);
    return () => clearInterval(id);
  }, []);
  const saveApiUrl = async (u) => {
    setApiBase(u); const nu = getApiBase(); setApiUrl(nu);
    if (!u || nu === DEFAULT_API) await store.del('gym_api'); else await store.set('gym_api', nu);
    const h = await api.health(); setServerUp(h.ok);
    say(h.ok ? 'Server connected.' : 'Server not reachable. Start it with: python run.py backend');
  };
  useEffect(() => {
    if (!session || !profile || !weeks) return undefined;
    const t = setTimeout(async () => {
      const st = { profile, weeks, todayIdx, streak, meals, mealsDate, savedAt: Date.now() };
      await store.set(`gym_state_${session.email}`, st);
      if (session.token) { const r = await api.putState(session.token, st); setSync(r.ok ? 'synced' : 'offline'); } else setSync('local');
    }, 700);
    return () => clearTimeout(t);
  }, [session, profile, weeks, todayIdx, streak, meals, mealsDate]);

  const goal = estimateTargets(profile || {});
  const addFood = (type, f) => {
    const dk = todayKey();
    setMeals((m) => [...(mealsDate === dk ? m : []), { id: `${Date.now()}${Math.floor(Math.random() * 999)}`, type, ...f }]);
    setMealsDate(dk); setFoodSlot(null); say(`${f.name} added to ${type}`);
  };
  const removeFood = (id) => setMeals((m) => m.filter((x) => x.id !== id));
  const setAi = (i, ai) => updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? { ...e, ai } : e)) }));

  // app logic
  const startApp = (p) => {
    setProfile(p);
    setWeeks(seedWeeks(p));
    setTodayIdx(START_DAY);
    setStreak(START_STREAK);
    setSeconds(0);
    setRunning(false);
    setPage(0);
    pageRef.current = 0;
  };
  const logout = async () => { await store.del('gym_session'); setSession(null); setWeeks(null); setProfile(null); setMeals([]); setRunning(false); setSheet(false); };

  const lastIdx = weeks ? weeks.length - 1 : 0;
  const today = weeks ? weeks[lastIdx].days[todayIdx] : null;

  const updateToday = (fn) => setWeeks((ws) => ws.map((w, wi) => (wi === ws.length - 1
    ? { ...w, days: w.days.map((d, di) => (di === todayIdx ? fn(d) : d)) } : w)));
  const setEx = (i, ne) => updateToday((d) => ({ ...d, ex: d.ex.map((e, k) => (k === i ? ne : e)) }));

  const finish = () => {
    if (today.finished) { say('Today is already saved.'); return; }
    if (daySets(today).done === 0) { say('Check at least one set first.'); return; }
    updateToday((d) => ({ ...d, finished: true, secs: seconds }));
    setStreak(streak + 1);
    setRunning(false);
    say(`Workout saved · streak ${streak + 1} days`);
  };

  const nextDay = () => {
    const cur = weeks[lastIdx];
    const day = cur.days[todayIdx];
    let st = streak; let msg = null;
    let closed = { ...day, secs: day.finished ? day.secs : seconds };
    if (day.split === 'Rest') closed = { ...closed, finished: true };
    else if (!day.finished) { st = 0; msg = 'Training day skipped. Streak reset to 0.'; }
    let ws = weeks.map((w, wi) => (wi === lastIdx ? { ...w, days: w.days.map((d, di) => (di === todayIdx ? closed : d)) } : w));
    let ni = todayIdx + 1;
    if (ni > 6) {
      const sp = PLAN_BY_DAYS[profile.days];
      ws = ws.concat({ n: cur.n + 1, days: sp.map((split) => ({ split, ex: null, finished: false, secs: 0 })) });
      ni = 0;
    }
    const li = ws.length - 1;
    const nd = ws[li].days[ni];
    const ex = nd.split === 'Rest' ? [] : makeSession(nd.split, ws, profile, nthOf(ws[li].days.map((d) => d.split), ni));
    ws = ws.map((w, wi) => (wi === li ? { ...w, days: w.days.map((d, di) => (di === ni ? { ...d, ex } : d)) } : w));
    setWeeks(ws); setTodayIdx(ni); setStreak(st); setSeconds(0); setRunning(false);
    say(msg || `${DAY_NAMES[ni]} · ${titleOf(nd.split)}`);
  };

  const chooseSplit = (di, split) => {
    if (di < todayIdx) return;
    if (di === todayIdx && today.finished) { say('Today is already saved.'); return; }
    setWeeks((ws) => ws.map((w, wi) => (wi !== ws.length - 1 ? w : {
      ...w,
      days: w.days.map((d, i) => {
        if (i !== di) return d;
        if (i === todayIdx) return { ...d, split, finished: false, ex: split === 'Rest' ? [] : makeSession(split, ws, profile, nthOf(w.days.map((x, k) => (k === di ? split : x.split)), di)) };
        return { ...d, split, ex: null, finished: false };
      }),
    })));
  };

  const changeProfile = (patch) => {
    const np = { ...profile, ...patch };
    setProfile(np);
    if (patch.days || patch.level || patch.experience || patch.sex || patch.weight || patch.age) {
      const sp = PLAN_BY_DAYS[np.days];
      setWeeks((ws) => ws.map((w, wi) => (wi !== ws.length - 1 ? w : {
        ...w,
        days: w.days.map((d, i) => {
          if (i < todayIdx) return d;
          if (i === todayIdx) {
            if (d.finished || daySets(d).done > 0) return d;
            return { ...d, split: sp[i], ex: sp[i] === 'Rest' ? [] : makeSession(sp[i], ws, np, nthOf(sp, i)) };
          }
          return { split: sp[i], ex: null, finished: false, secs: 0 };
        }),
      })));
    }
  };

  // layout
  const barW = width - 24;
  const tabW = (barW - 16) / PAGES.length;
  const indicatorX = scrollX.interpolate({
    inputRange: [0, width * (PAGES.length - 1)], outputRange: [0, tabW * (PAGES.length - 1)], extrapolate: 'clamp',
  });
  const kbAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(kbAnim, { toValue: kb ? 1 : 0, duration: 180, useNativeDriver: ND }).start();
  }, [kb]);

  const ready = !!weeks && !!profile;
  const letter = ready ? (profile.name.charAt(0).toUpperCase() || 'R') : 'R';
  const openProfile = () => goTo(PROFILE_PAGE);
  const active = (i) => !splash && ready && page === i;
  const wk = ready ? weeks[lastIdx] : null;

  const screens = ready ? [
    <Workout
      key="workout" active={active(0)} day={today} dayName={DAY_NAMES[todayIdx]} weekNo={wk.n} profile={profile}
      seconds={seconds} running={running} toggleTimer={() => setRunning((r) => !r)} setEx={setEx} onResetTimer={() => { setRunning(false); setSeconds(0); }}
      onTitle={() => setSheet(true)} onFinish={finish} onNext={nextDay} letter={letter} onAvatar={openProfile} streak={streak} onAi={setAi}
      weeks={weeks} todayIdx={todayIdx}
    />,
    <Progress key="progress" active={active(1)} weeks={weeks} todayIdx={todayIdx} streak={streak} letter={letter} onAvatar={openProfile} />,
    <Nutrition key="nutrition" active={active(2)} dayName={DAY_NAMES[todayIdx]} letter={letter} onAvatar={openProfile} meals={mealsDate === todayKey() ? meals : []} goal={goal} onOpen={setFoodSlot} onRemove={removeFood} />,
    <Profile
      key="profile" active={active(3)} profile={profile} onChange={changeProfile} weeks={weeks} todayIdx={todayIdx} streak={streak}
      seconds={seconds} running={running} toggleTimer={() => setRunning((r) => !r)} onLogout={logout}
      nut={{ kcal: meals.reduce((a, m) => a + m.kcal, 0) }} goal={goal} account={session || {}} sync={sync} serverUp={serverUp} apiUrl={apiUrl} onApiUrl={saveApiUrl}
    />,
  ] : [];

  return (
    <View style={[s.root, Platform.OS === 'web' && { width: '100%', maxWidth: 460, alignSelf: 'center', marginLeft: 'auto', marginRight: 'auto', height: '100vh' }]} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {ready && H > 0 && (
        <Animated.ScrollView
          ref={pager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16} onScroll={onScroll} keyboardShouldPersistTaps="handled" decelerationRate="fast"
        >
          {screens.map((screen, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={PAGES[i]}
                style={{
                  width, height: H,
                  opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }),
                  transform: [{ scale: scrollX.interpolate({ inputRange: range, outputRange: [0.92, 1, 0.92], extrapolate: 'clamp' }) }],
                }}
              >
                <ScrollView
                  nestedScrollEnabled keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingTop: TOP, paddingHorizontal: 20, paddingBottom: 150 }}
                >
                  {screen}
                </ScrollView>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      )}

      {ready && (
        <Animated.View
          pointerEvents={kb ? 'none' : 'auto'}
          style={[s.tabs, {
            opacity: kbAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ translateY: kbAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }],
          }]}
        >
          <Animated.View style={[s.tabPill, { width: tabW, transform: [{ translateX: indicatorX }] }]} />
          {PAGES.map((label, i) => (
            <Pressable key={label} onPress={() => goTo(i)} style={[s.tab, { width: tabW }]}>
              <Text style={[s.tabTxt, page === i && s.tabTxtOn]}>{label}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}

      {!ready && !splash && !boot && !session && <AuthScreen onAuth={handleAuth} onGuest={guest} serverUp={serverUp} />}
      {!ready && !splash && !boot && !!session && <Onboarding onDone={startApp} name={session.name !== 'Guest' ? session.name : ''} />}
      {ready && <FoodSheet slot={foodSlot} onClose={() => setFoodSlot(null)} onPick={addFood} />}
      {ready && <SplitSheet visible={sheet} onClose={() => setSheet(false)} weeks={weeks} todayIdx={todayIdx} onPick={chooseSplit} />}
      <Toast toast={toast} />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}
