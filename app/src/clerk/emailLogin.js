// Login, sign-up and password reset with an email address, on top of Clerk.
// Every function returns {} (done), { needsCode: true } (ask for the code from the email) or { error }.
// `now()` gives Clerk's current { signIn, signUp } objects.

export const message = (error) =>
  (error && (error.longMessage || error.message)) || 'Something went wrong. Try again.';

const failed = (error) => ({ error: message(error) });

// Turn a completed attempt into a logged-in session.
async function finish(attempt) {
  const { error } = await attempt.finalize({ navigate: () => {} });
  return error ? failed(error) : {};
}

// After a correct password Clerk may still want a code, for example on a new device.
async function continueSignIn(signIn) {
  if (signIn.status === 'complete') return finish(signIn);
  const wantsCode = ['needs_client_trust', 'needs_second_factor'].includes(signIn.status);
  const byEmail = (signIn.supportedSecondFactors || []).some((f) => f.strategy === 'email_code');
  if (!wantsCode || !byEmail) return { error: 'This account needs a login step the app lacks.' };
  const { error } = await signIn.mfa.sendEmailCode();
  return error ? failed(error) : { needsCode: true };
}

export function emailLogin(now) {
  return {
    async signIn(email, password) {
      const { error } = await now().signIn.password({ emailAddress: email, password });
      return error ? failed(error) : continueSignIn(now().signIn);
    },
    async verifySignIn(code) {
      const { error } = await now().signIn.mfa.verifyEmailCode({ code });
      return error ? failed(error) : continueSignIn(now().signIn);
    },

    async signUp(email, password) {
      const created = await now().signUp.password({ emailAddress: email, password });
      if (created.error) return failed(created.error);
      const sent = await now().signUp.verifications.sendEmailCode();
      return sent.error ? failed(sent.error) : { needsCode: true };
    },
    async verifySignUp(code) {
      const { signUp } = now();
      const { error } = await signUp.verifications.verifyEmailCode({ code });
      if (error) return failed(error);
      return signUp.status === 'complete'
        ? finish(signUp)
        : { error: 'The sign-up is not finished yet.' };
    },

    async sendReset(email) {
      const found = await now().signIn.create({ identifier: email });
      if (found.error) return failed(found.error);
      const sent = await now().signIn.resetPasswordEmailCode.sendCode();
      return sent.error ? failed(sent.error) : { needsCode: true };
    },
    async resetPassword(code, password) {
      const reset = now().signIn.resetPasswordEmailCode;
      const checked = await reset.verifyCode({ code });
      if (checked.error) return failed(checked.error);
      const changed = await reset.submitPassword({ password });
      return changed.error ? failed(changed.error) : continueSignIn(now().signIn);
    },
  };
}
