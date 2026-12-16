// Turns Clerk's hooks into one plain object ("adapter") that the login screen and the account hook use.
// Renders nothing. Every method returns { error } or {} (and { needsCode: true } after sign-up).
import { useEffect, useRef } from 'react';
import { useAuth, useSignIn, useSignUp, useUser } from '@clerk/expo';

const message = (error) =>
  (error && (error.longMessage || error.message)) || 'Something went wrong. Try again.';
const done = async (resource) => {
  const { error } = await resource.finalize({ navigate: () => {} });
  return error ? { error: message(error) } : {};
};

export function ClerkBridge({ onAdapter }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const latest = useRef({});
  useEffect(() => {
    latest.current = { signIn, signUp, user, getToken, signOut };
  });

  useEffect(() => {
    const now = () => latest.current;
    onAdapter({
      loaded: isLoaded,
      signedIn: !!isSignedIn,
      email: (user && user.primaryEmailAddress && user.primaryEmailAddress.emailAddress) || '',
      name: (user && user.firstName) || '',
      getToken: () => now().getToken(),
      signOut: () => now().signOut(),
      deleteUser: () => now().user.delete(),

      async signIn(email, password) {
        const si = now().signIn;
        const { error } = await si.password({ emailAddress: email, password });
        if (error) return { error: message(error) };
        if (si.status === 'complete') return done(si);
        return { error: 'More steps are needed for this account.' };
      },
      async signUp(email, password) {
        const su = now().signUp;
        let res = await su.password({ emailAddress: email, password });
        if (res.error) return { error: message(res.error) };
        res = await su.verifications.sendEmailCode();
        if (res.error) return { error: message(res.error) };
        return { needsCode: true };
      },
      async verifySignUp(code) {
        const su = now().signUp;
        const { error } = await su.verifications.verifyEmailCode({ code });
        if (error) return { error: message(error) };
        if (su.status === 'complete') return done(su);
        return { error: 'The sign-up is not finished yet.' };
      },
      async sendReset(email) {
        const si = now().signIn;
        let res = await si.create({ identifier: email });
        if (res.error) return { error: message(res.error) };
        res = await si.resetPasswordEmailCode.sendCode();
        return res.error ? { error: message(res.error) } : {};
      },
      async resetPassword(code, password) {
        const si = now().signIn;
        let res = await si.resetPasswordEmailCode.verifyCode({ code });
        if (res.error) return { error: message(res.error) };
        res = await si.resetPasswordEmailCode.submitPassword({ password });
        if (res.error) return { error: message(res.error) };
        if (si.status === 'complete') return done(si);
        return { error: 'The password was changed. Please log in.' };
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what the screens read
  }, [isLoaded, isSignedIn, user && user.id]);

  return null;
}
