# Image de l'application web : build Vite, puis fichiers statiques servis par nginx.

# ─── Étape 1 : build ─────────────────────────────────────────────────────────
FROM node:22-alpine AS build

WORKDIR /app

# Dépendances d'abord : la couche reste en cache tant que le lockfile ne change pas
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Adresse de l'API vue par le navigateur, figée dans le bundle au moment du build
ARG VITE_API_URL=http://localhost:8000/api/
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build


# ─── Étape 2 : service des fichiers ──────────────────────────────────────────
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
