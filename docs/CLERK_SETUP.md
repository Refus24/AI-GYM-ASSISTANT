# Login with Clerk

Clerk (clerk.com) handles sign-up, login, Google login, email codes, password reset and profile pictures.
Our server never sees a password. Workouts and meals stay on our own server, one row per user.

## How it is set up

| Where | What |
|---|---|
| Clerk | An application **AI Gym Assistant**, separate from other projects. Email + password, Google. |
| `app/.env` | The publishable key (`pk_...`). It is public by design. The secret key (`sk_...`) is not used anywhere. |
| `server/.env` | `OWNER_EMAILS`: whose login is the owner |

Rules set in Clerk: passwords need 15 characters and are checked against leaked passwords; ten wrong tries lock the
login for an hour; a login on a new device needs a code from the email.

Without a key in `app/.env` the project uses its own simple login, so it always runs.

## The owner

The owner is a normal user with one extra card on the Profile page: number of users, new and active this week.
Everybody's workouts stay private, also from the owner.

1. The person logs in. Clerk signs a short-lived token (60 seconds) with the confirmed email in it.
2. `server/api/db.py`, `is_owner()` checks the signature and compares the email with `OWNER_EMAILS`.
3. Only then `/api/owner/summary` answers. Changing something in the browser does not help: the server decides.

## The path of a login

```
app ──email + password, or Google──► Clerk ──signed token──► app
app ──request + token──► our server (server/api/clerk.py) checks the signature, then loads that user's workouts
```

| File | Job |
|---|---|
| `app/src/clerk/emailLogin.js` | login, sign-up, codes, reset |
| `app/src/clerk/googleLogin.js` | "Continue with Google" |
| `app/src/clerk/ClerkBridge.js` | gives the rest of the app one simple object |
| `app/src/hooks/useAccount.js` | loads and saves the user's data |
| `server/api/clerk.py` | checks the token |

## Go live (after buying the domain)

Development keys show "Development mode" and allow 100 users. For the real launch:

1. dashboard.clerk.com > AI Gym Assistant > **Create production instance**, enter your domain, add the DNS records it shows.
2. Google login needs your own Google credentials there; Clerk's page lists the steps.
3. **Sessions > Customize session token**, add (the owner card needs it):
   `{"email": "{{user.primary_email_address}}", "email_verified": "{{user.email_verified}}"}`
4. **Native applications**: allow the redirect `aigymassistant://sso-callback`.
5. Put the new `pk_live_...` key on Render and in the Expo settings, then deploy and build again.

Accounts from the development version do not move to the live version.

## Troubleshooting

- The login page stays on the start screen for 8 seconds: Clerk is not reachable; you can go on without an account.
- No email code: look in spam, then in the Clerk dashboard under **Users**.
- No owner card: `OWNER_EMAILS` must be exactly the email you log in with. Restart the server after a change.
