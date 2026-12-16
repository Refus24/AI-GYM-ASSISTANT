# Clerk login (sign-up, login, password reset): 10-minute setup

Clerk is free for a project this size (check clerk.com/pricing). It is **optional**: with no key the app
uses its own login. With a key, people sign up with an email and password, confirm with a code sent by
email, and can reset a forgotten password. The app's data (workouts, meals) is still saved by our server,
one row per Clerk user.

## 1. Make the Clerk app (once, you do this)

1. Go to https://dashboard.clerk.com and sign up (free).
2. **Create application**, name it `AI Gym Assistant`.
3. Under sign-in options keep **Email** and turn **Password** on. Email verification code stays on.
4. Open **API keys** and copy the **Publishable key** (starts with `pk_test_`). Never copy the secret key anywhere.

## 2. Give the key to the project

1. Copy `app/.env.example` to `app/.env`.
2. Paste the key after `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=`. Save. (`.env` files are never committed.)

## 3. Run it

| What | How |
|---|---|
| On this PC in the browser | VS Code: Terminal > Run Task > **1. Run the app**, open http://localhost:8081 |
| Public link for the professor | Terminal > Run Task > **1c. Share a public link**. It rebuilds the web app with the key, then prints `PUBLIC LINK: https://...` |
| On a phone | Task **1b. Run on my phone (QR code)** and scan with Expo Go |

The professor opens the public link in any browser, clicks **Sign up**, gets the code by email, and
has his own account and data. Nothing to install.

## How it works

```
browser / Expo app ──Clerk sign-up, login, reset (clerk.com)──► short-lived signed token
        │
        └── each request: Authorization: Bearer <token> ──► our server (server/api/clerk.py)
                                                             checks the signature with Clerk's public key,
                                                             finds or creates that user's row in the database
                                                             and loads / saves his workouts; the AI coach answers
```

The server never sees the password. Passwords, email codes and resets are Clerk's job.

## Troubleshooting

- Login page says "loading" forever: the key is wrong or has spaces; check `app/.env`, then run the task again.
- "Invalid token" in the server window: the server and the app use different Clerk apps; both read `app/.env`.
- Code email missing: look in spam; in the Clerk dashboard under **Users** you can see the attempt.
