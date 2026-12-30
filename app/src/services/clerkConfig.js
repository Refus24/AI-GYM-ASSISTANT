// Clerk (clerk.com) runs sign-up, login and password reset when a publishable key is set in app/.env.
// Without the key the app uses its own login. The publishable key is public by design: it only says
// which login page to show. The secret key (sk_...) is never needed and must never be put here.
export const CLERK_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || '';

// The shortest password each login accepts (Clerk: its dashboard; own login: server/api/settings.py).
export const MIN_PASSWORD = CLERK_KEY ? 15 : 8;
