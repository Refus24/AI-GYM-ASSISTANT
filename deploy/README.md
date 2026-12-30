# Putting the app online

## Who does what

```
 user (phone or browser)  ──►  your cloud server (Render)          ──►  Clerk's cloud
 shows the app                 web app + Python API + AI model          login, email codes,
                               + database on its own disk               Google login, photos
```

Three parts: the **user**, the **server** and a second **cloud service** for the login. Your PC is not part of it.
One server of your own is enough. Do not start two copies of it: the database is a file on that server's disk.

## Step 1: the server on Render

You need a GitHub account (you have one) and a Render account with a card.

1. Commit and push the project to GitHub.
2. On render.com: **New > Blueprint**, pick the repository. `render.yaml` is read automatically.
3. Render asks for these values:

| Name | What to fill in |
|---|---|
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | the same value as in `app/.env` (`pk_...`; public, not a secret) |
| `OWNER_EMAILS` | the email you log in with: this account sees the owner card |
| `CONTROLLER_NAME` | your full name: the privacy page must say who is responsible for the data |
| `CONTACT_EMAIL` | the email shown on the public privacy page |
| `ANDROID_APP_URL` | leave empty until step 3 |

   The server is set to Frankfurt (`region` in `render.yaml`), so the data stays in the EU. Render cannot change
   the region of an existing server.
4. Deploy, then open `https://<name>.onrender.com`. That address already works for everybody.

Cost (read on render.com/pricing, 23 December 2026): 7 USD a month for 512 MB of memory plus 0.25 USD for the 1 GB
disk. The server used at most 221 MB on a Windows PC. The free plan is not suitable: it has no disk, so every restart
would delete all accounts' workouts, and it sleeps after 15 minutes.

## Step 2: your domain

1. Buy a domain anywhere.
2. Render: **Settings > Custom Domains**, add it and copy the shown DNS records to the place where you bought it.
   HTTPS is set up by Render.
3. Clerk: the current keys are **development** keys, made for testing and limited to 100 users. When you have the
   domain, follow "Go live" in [`docs/CLERK_SETUP.md`](../docs/CLERK_SETUP.md).

Do steps 1 and 2 before step 3: the Android file has the server's address built in.

## Step 3: the download for your friends

`https://your-domain/download` is the page to share. iPhone users add the app to their home screen from there
(Apple does not allow downloading an app from a website). For Android, build the file once, in the `app` folder:

    npx eas-cli login
    npx eas-cli env:create --environment preview --visibility plaintext --name EXPO_PUBLIC_API_URL --value https://your-domain
    npx eas-cli env:create --environment preview --visibility plaintext --name EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY --value pk_...
    npx eas-cli build --platform android --profile friends

The first build asks to create an Expo project and a signing key: say yes, and let Expo keep the key. Expo builds in
its own cloud (free plan: 15 Android builds a month) and prints a link to the `.apk`. Put the file somewhere permanent,
for example as an attachment to a GitHub release, and set its https link as `ANDROID_APP_URL` on Render.

Friends have to install a new file for each new Android version. For that version raise `versionCode` in `app/app.json`.
The website and the iPhone version update by themselves.

## Backups

    python tools/backup_db.py /data/gym.db backup-folder

Run it regularly and keep a copy somewhere else. Render also makes snapshots of the disk; check them once.

## Other settings

| Name | Meaning |
|---|---|
| `APP_ENV` | `production` in the image: strict checks, no training data in the logs |
| `GYM_DB` | the database file (`/data/gym.db`, on the disk that survives restarts) |
| `ALLOWED_ORIGINS` | other websites allowed to call the API (normally empty) |
| `FORWARDED_ALLOW_IPS` | which proxy to believe about the visitor's address |
| `GROQ_API_KEY` | optional and off by default |

## Your own server instead of Render

Any Linux server with Docker, 1 GB of memory and a domain that points to it:

    DOMAIN=gym.example.com docker compose -f deploy/docker-compose.yml up -d --build

You keep that server updated yourself. Give the settings of step 1 in the same line (`CLERK_KEY=... OWNER_EMAILS=...`).

## Later: the app stores

Google Play costs 25 USD once, Apple 99 USD a year; check both prices again. Also needed: store texts and screenshots,
Google Play's test period for new personal accounts, and for Apple a "Sign in with Apple" button because the app has
Google login. The privacy page, account deletion and app identifiers are ready.

## Good to know

- SQLite and one server are fine for hundreds of users. For many thousands, move to PostgreSQL.
- On Render the visitor's address comes from a header that can be faked, so the limits per address are weaker there.
- The privacy and terms pages describe what the app does. They are not legal advice; have them checked before you
  charge money or advertise.
