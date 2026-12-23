FROM node:26-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# a chave do site do captcha entra no build. Sem ela o site sairia com a de teste
ARG CAPTCHA_SITE_KEY
RUN test -n "$CAPTCHA_SITE_KEY" || { echo "Falta CAPTCHA_SITE_KEY (ver .env.example)"; exit 1; }
RUN npm run build -- --define "KANBULAR_CAPTCHA_SITE_KEY='$CAPTCHA_SITE_KEY'"

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist/kanbular/browser /srv
