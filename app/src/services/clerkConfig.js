// Clerk (clerk.com) runs sign-up, login and password reset when a publishable key is set.
// Without the key the app uses its own login, so nothing breaks. The key is public by design.
export const CLERK_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
