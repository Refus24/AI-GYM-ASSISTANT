// "Continue with Google". A browser leaves for Google and comes back to /sso-callback;
// a phone opens Google in a small browser window on top of the app.
import { Platform } from 'react-native';
import { message } from './emailLogin';

const CALLBACK = '/sso-callback';
const onWeb = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location;

export const returningFromGoogle = () => onWeb && window.location.pathname === CALLBACK;

export async function googleLogin({ signIn, startSSOFlow }) {
  try {
    if (!onWeb) {
      await startSSOFlow({ strategy: 'oauth_google' });
      return {};
    }
    const home = window.location.origin;
    const { error } = await signIn.sso({
      strategy: 'oauth_google',
      redirectUrl: `${home}/`,
      redirectCallbackUrl: home + CALLBACK,
    });
    return error ? { error: message(error) } : {};
  } catch (error) {
    return { error: message(error) };
  }
}

// Finish the login after Google sent the browser back. Returns {} or { error }.
export async function finishGoogleLogin(clerk) {
  const goHome = async () => window.history.replaceState(null, '', '/');
  try {
    await clerk.handleRedirectCallback(
      { signInFallbackRedirectUrl: '/', signUpFallbackRedirectUrl: '/' },
      goHome,
    );
    return {};
  } catch (error) {
    return { error: message(error) };
  } finally {
    await goHome();
  }
}
