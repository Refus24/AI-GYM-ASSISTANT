# Putting it online

The server, the AI model and the web app are one Docker image (`Dockerfile` in the project root).
Nothing outside is needed: the AI is this project's own model in `data/model/`.

## Option A: Render (easiest, no server to look after)

1. Push the project to GitHub.
2. On render.com choose **New > Blueprint** and pick the repository (`render.yaml` is read).
3. Choose **Manual deploy**. The address is `https://<name>.onrender.com`, with HTTPS.
4. Optional: add your own domain under **Settings > Custom domains**.

Price (checked December 2026, confirm on render.com/pricing): Starter service 7 USD a month plus
1 GB disk at 0.25 USD a month.

## Option B: your own small server (VPS)

Any Linux server with Docker and 2 GB of memory, and a domain that points to it.

    git clone <your repository> gym && cd gym
    DOMAIN=gym.example.com docker compose -f deploy/docker-compose.yml up -d --build

Only ports 80 and 443 need to be open. You keep the server updated yourself.

## Settings (environment variables)

| Name | Meaning |
|---|---|
| `APP_ENV` | `production` in the image: strict CORS, HSTS, no training data in the logs |
| `GYM_DB` | the database file (`/data/gym.db`, on the disk that survives restarts) |
| `ALLOWED_ORIGINS` | other websites allowed to call the API (normally empty) |
| `FORWARDED_ALLOW_IPS` | which proxy to believe about the visitor's address |
| `GROQ_API_KEY` | optional and off by default; leave it out to use only your own model |

## Backups

    python tools/backup_db.py /data/gym.db backup-folder

Run it daily and copy the file somewhere else.

## Phone app

Build it with the server's address, so it talks to your server over HTTPS:

    EXPO_PUBLIC_API_URL=https://gym.example.com npx eas build --platform android

The stores need a developer account (Google Play 25 USD once, Apple 99 USD a year), an app
identifier in `app/app.json` and a privacy policy page.

## Before real users: still open

- No password reset and no email confirmation (both need an email service).
- No privacy policy or terms page. You store email addresses and body data, so GDPR applies.
- One server process with SQLite: fine for hundreds of users. For many thousands, move to
  PostgreSQL and keep the rate limits in Redis.
- On Render the visitor address comes from a header that can be faked, so the per-address limits
  are weaker there; the per-email and total limits still hold.
- The model was trained on 7 people and is right about half the time (see docs/MODEL_CARD.md).
  Say in the app that its advice is a suggestion, not coaching or medical advice.
