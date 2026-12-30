// Turns Clerk's hooks into one plain object ("adapter") that the screens and the account hook use,
// so the rest of the app does not depend on Clerk. Renders nothing.
import { useEffect, useRef, useState } from 'react';
import { useAuth, useClerk, useSignIn, useSignUp, useUser } from '@clerk/expo';
import { useSSO } from '@clerk/expo/experimental';
import { emailLogin, message } from './emailLogin';
import { finishGoogleLogin, googleLogin, returningFromGoogle } from './googleLogin';

export function ClerkBridge({ onAdapter }) {
  const clerk = useClerk();
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const { startSSOFlow } = useSSO();
  const [returning, setReturning] = useState(returningFromGoogle);
  const [googleError, setGoogleError] = useState('');

  // Clerk replaces these objects while a login is going on: always use the newest ones.
  const latest = useRef({});
  useEffect(() => {
    latest.current = { signIn, signUp, startSSOFlow, user, getToken, signOut };
  });

  useEffect(() => {
    if (!isLoaded || !returning) return;
    finishGoogleLogin(clerk).then((result) => {
      setGoogleError(result.error || '');
      setReturning(false);
    });
  }, [clerk, isLoaded, returning]);

  const photo = user && user.hasImage ? user.imageUrl : '';
  useEffect(() => {
    const now = () => latest.current;
    const setPhoto = async (file) => {
      try {
        await now().user.setProfileImage({ file });
        return {};
      } catch (error) {
        return { error: message(error) };
      }
    };
    onAdapter({
      loaded: isLoaded && !returning,
      signedIn: !!isSignedIn,
      email: user?.primaryEmailAddress?.emailAddress || '',
      name: user?.firstName || '',
      photo,
      googleError,
      ...emailLogin(now),
      google: () => googleLogin(now()),
      getToken: () => now().getToken(),
      signOut: () => now().signOut(),
      deleteUser: () => now().user.delete(),
      setPhoto, // a picture as text ("data:image/jpeg;base64,...")
      removePhoto: () => setPhoto(null),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what the screens read
  }, [isLoaded, returning, isSignedIn, user?.id, photo, googleError]);

  return null;
}
