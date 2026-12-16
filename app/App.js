/**
 * AI Gym Assistant (React Native / Expo)
 *
 * This file only connects the parts together:
 *   src/hooks/       state and actions: account, workout plan, meals, server, page swiping
 *   src/screens/     one file per page
 *   src/components/  reusable UI
 *   src/domain/      training plan and statistics logic (plain functions)
 *   src/services/    backend client and storage on the device
 */
import React, { useState } from 'react';
import { Platform, StatusBar, View, useWindowDimensions } from 'react-native';
import { FoodSheet } from './src/components/nutrition/FoodSheet';
import { Pager } from './src/components/Pager';
import { TabBar } from './src/components/TabBar';
import { Toast } from './src/components/Toast';
import { SplitSheet } from './src/components/workout/SplitSheet';
import { DAY_NAMES, PROFILE_PAGE } from './src/constants';
import { useAccount } from './src/hooks/useAccount';
import { useMeals } from './src/hooks/useMeals';
import { usePager } from './src/hooks/usePager';
import { useServer } from './src/hooks/useServer';
import { useToast } from './src/hooks/useToast';
import { useWorkoutPlan } from './src/hooks/useWorkoutPlan';
import { AuthScreen } from './src/screens/AuthScreen';
import { Nutrition } from './src/screens/NutritionScreen';
import { Onboarding } from './src/screens/OnboardingScreen';
import { Profile } from './src/screens/ProfileScreen';
import { Progress } from './src/screens/ProgressScreen';
import { Splash } from './src/screens/SplashScreen';
import { Workout } from './src/screens/WorkoutScreen';
import { estimateTargets } from './src/services/api';
import { styles } from './src/styles';
import { CLERK_KEY } from './src/services/clerkConfig';
import { colors } from './src/theme';
import { WEB_WIDTH, webColumn } from './src/utils/webPage';

// Clerk's code is only loaded when a key is set, so the app also runs (and is tested) without it.
const ClerkRoot = CLERK_KEY ? require('./src/clerk/ClerkRoot').ClerkRoot : null;
const ClerkBridge = CLERK_KEY ? require('./src/clerk/ClerkBridge').ClerkBridge : null;

export default function App() {
  return ClerkRoot ? (
    <ClerkRoot>
      <Main />
    </ClerkRoot>
  ) : (
    <Main />
  );
}

function Main() {
  const { width: windowWidth } = useWindowDimensions();
  const width = Platform.OS === 'web' ? Math.min(windowWidth, WEB_WIDTH) : windowWidth;

  const { toast, say } = useToast();
  const plan = useWorkoutPlan(say);
  const food = useMeals(say);
  const server = useServer(say);
  const [clerk, setClerk] = useState(null);
  const account = useAccount({ server, plan, food, say, clerk, clerkOn: !!ClerkBridge });
  const pager = usePager(width);

  const [splash, setSplash] = useState(true);
  const [pageHeight, setPageHeight] = useState(0);
  const [splitSheet, setSplitSheet] = useState(false);
  const [foodSlot, setFoodSlot] = useState(null);

  const { profile, weeks, todayIdx, streak } = plan;
  const ready = !!weeks && !!profile;
  const signingIn = !ready && !splash && !account.booting;
  const active = (i) => !splash && ready && pager.page === i;
  const goal = estimateTargets(profile || {});
  const header = {
    letter: ready ? profile.name.charAt(0).toUpperCase() || 'R' : 'R',
    onAvatar: () => pager.goTo(PROFILE_PAGE),
  };

  const startApp = (newProfile) => {
    plan.start(newProfile);
    pager.reset();
  };
  const signOut = async () => {
    await account.signOut();
    setSplitSheet(false);
    pager.reset();
  };
  const addFood = (type, item) => {
    food.add(type, item);
    setFoodSlot(null);
  };

  return (
    <View
      style={[styles.root, webColumn]}
      onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}
    >
      {ClerkBridge && <ClerkBridge onAdapter={setClerk} />}
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />

      {ready && pageHeight > 0 && (
        <Pager pager={pager} width={width} height={pageHeight}>
          <Workout
            {...header}
            active={active(0)}
            day={plan.today}
            dayName={DAY_NAMES[todayIdx]}
            weekNo={weeks[weeks.length - 1].n}
            weeks={weeks}
            todayIdx={todayIdx}
            profile={profile}
            streak={streak}
            seconds={plan.seconds}
            running={plan.running}
            toggleTimer={plan.toggleTimer}
            onResetTimer={plan.resetTimer}
            setEx={plan.setExercise}
            onAi={plan.setAdvice}
            onTitle={() => setSplitSheet(true)}
            onFinish={plan.finish}
            onNext={plan.nextDay}
            onGoDay={plan.goToDay}
          />
          <Progress
            {...header}
            active={active(1)}
            weeks={weeks}
            todayIdx={todayIdx}
            streak={streak}
          />
          <Nutrition
            {...header}
            active={active(2)}
            dayName={DAY_NAMES[todayIdx]}
            meals={food.todaysMeals}
            goal={goal}
            onOpen={setFoodSlot}
            onRemove={food.remove}
          />
          <Profile
            active={active(3)}
            profile={profile}
            onChange={plan.changeProfile}
            weeks={weeks}
            todayIdx={todayIdx}
            streak={streak}
            seconds={plan.seconds}
            running={plan.running}
            toggleTimer={plan.toggleTimer}
            onLogout={signOut}
            onDeleteAccount={account.deleteAccount}
            nut={{ kcal: food.meals.reduce((sum, m) => sum + m.kcal, 0) }}
            goal={goal}
            account={account.session || {}}
            sync={account.sync}
            serverUp={server.serverUp}
            apiUrl={server.apiUrl}
            onApiUrl={server.saveApiUrl}
          />
        </Pager>
      )}
      {ready && <TabBar pager={pager} width={width} />}

      {signingIn && !account.session && (
        <AuthScreen
          onAuth={account.signIn}
          onGuest={account.guest}
          serverUp={server.serverUp}
          clerk={clerk}
        />
      )}
      {signingIn && !!account.session && (
        <Onboarding
          onDone={startApp}
          name={account.session.name !== 'Guest' ? account.session.name : ''}
        />
      )}
      {ready && <FoodSheet slot={foodSlot} onClose={() => setFoodSlot(null)} onPick={addFood} />}
      {ready && (
        <SplitSheet
          visible={splitSheet}
          onClose={() => setSplitSheet(false)}
          weeks={weeks}
          todayIdx={todayIdx}
          onPick={plan.chooseSplit}
        />
      )}
      <Toast toast={toast} />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}
