# One image with everything: the web app and the Python server with the AI model.
FROM node:22-slim AS web
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY app/ ./
ARG EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=
ENV EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=$EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY
RUN npx expo export --platform web

FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY server/ server/
COPY data/catalogue/ data/catalogue/
COPY data/model/ data/model/
COPY --from=web /app/dist app/dist
RUN useradd --system --uid 10001 gym && mkdir /data
ARG EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=
ENV APP_ENV=production GYM_DB=/data/gym.db PYTHONUNBUFFERED=1 CLERK_PUBLISHABLE_KEY=$EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY
EXPOSE 8000
HEALTHCHECK --interval=30s CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/api/health' % os.environ.get('PORT','8000'), timeout=5)"
# the disk is mounted owned by root: hand it to the unprivileged user, then run as that user
CMD ["sh", "-c", "chown -R gym /data && exec setpriv --reuid=gym --regid=nogroup --clear-groups python -m server.api"]
