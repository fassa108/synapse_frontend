# EduHub : frontend

Interface web d'EduHub, la plateforme de suivi pédagogique pour les organismes de formation. C'est une application Vue 3 d'une seule page, qui parle uniquement à l'API du backend Django (dépôt `backend`).

## Pile technique

- Vue 3 (Composition API, `<script setup>`), Vite 8
- Vue Router pour la navigation, Pinia pour la session
- Tailwind CSS 4 pour la mise en forme, Font Awesome pour les icônes
- Axios pour les appels à l'API
- Tiptap pour l'éditeur de texte riche, DOMPurify pour nettoyer le HTML affiché
- Chart.js pour les graphiques, pdf.js pour l'aperçu des PDF

## Démarrer en local

Il faut Node.js 22.18 ou plus récent, et le backend déjà lancé (voir le README du dépôt `backend`).

```bash
cp .env.example .env
npm install
npm run dev
```

L'application s'ouvre sur http://localhost:5173. Le backend accepte cette adresse par défaut (`CORS_ALLOWED_ORIGINS` dans son `.env`).

Pour une première connexion, on utilise le compte de l'administrateur SaaS défini dans le `.env` du backend. Depuis son espace, on crée un organisme avec son premier administrateur, qui reçoit par email un lien pour activer son compte. Un organisme peut aussi s'inscrire lui-même depuis la page publique `/inscription`, avec paiement par PayDunya. L'administrateur de l'organisme crée ensuite les formations, les promotions et les membres.

## Avec Docker

Le `docker-compose.yml` du dépôt `backend` construit cette application et la sert avec nginx sur http://localhost:5173 (service `frontend`). Un `docker compose up -d --build` lancé depuis `backend` démarre donc toute la plateforme, interface comprise.

L'image se construit en deux étapes : `npm ci` puis `npm run build` dans une image Node 22, puis le contenu de `dist/` copié dans une image nginx. La configuration [nginx.conf](nginx.conf) renvoie `index.html` pour toute route inconnue, pour que Vue Router affiche la bonne page, et met en cache longtemps les fichiers de `assets/`, dont le nom change à chaque build.

L'adresse de l'API est figée au moment du build. Par défaut c'est `http://localhost:8000/api/`. Pour en changer, définir `VITE_API_URL` avant de reconstruire :

```bash
VITE_API_URL=http://192.168.1.20:8000/api/ docker compose up -d --build frontend
```

Le conteneur ne recharge pas le code. Pour travailler sur l'interface, l'arrêter (`docker compose stop frontend`, depuis `backend`) et lancer `npm run dev`, qui prend le même port.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement, rechargement à chaud |
| `npm run build` | Version de production dans `dist/` |
| `npm run preview` | Sert `dist/` en local pour vérifier la version de production |

Il n'y a pas encore de tests automatisés côté frontend. Les règles métier sont testées côté backend. Avant de commiter, vérifier au moins que `npm run build` passe.

## Configuration

Une seule variable, dans `.env` :

| Variable | Rôle | Exemple |
|---|---|---|
| `VITE_API_URL` | Adresse de l'API, avec le `/` final | `http://localhost:8000/api/` |

Vite l'intègre au moment du build : après un changement, relancer `npm run dev` ou refaire `npm run build`.

## Organisation du code

```
src/
├── main.js          point d'entrée
├── App.vue
├── router/          routes et garde de navigation
├── stores/          session (Pinia)
├── services/        appels à l'API, un fichier par domaine
├── composables/     logique partagée entre composants
├── components/      composants, rangés par domaine ; ui/ pour les composants de base
├── pages/           une page par route, rangées par rôle
├── utils/           validation des formulaires et petites fonctions
└── assets/          images et feuille de style
```

Les pages sont rangées par espace : `admin-saas/`, `admin-organisme/`, `formateur/`, `apprenant/`, `auth/` (connexion, activation, inscription, invitation), et `shared/` pour les pages communes à plusieurs rôles (briefs, promotions, progression, rapports…).

### Session et rôles

`stores/auth.js` garde l'utilisateur, ses organismes et l'organisme courant, avec les jetons, dans le `localStorage`. Un compte membre de plusieurs organismes choisit celui dans lequel il travaille après la connexion (`/choisir-organisme`).

Dans `router/index.js`, chaque route déclare soit `meta.public` (accessible sans connexion), soit `meta.roles` (rôles autorisés). La garde de navigation renvoie vers la connexion ceux qui ne sont pas connectés, et vers leur tableau de bord ceux dont le rôle ne convient pas. Ce contrôle sert au confort de navigation : la vraie protection est côté backend, qui vérifie chaque requête.

### Appels à l'API

Tous les appels passent par `services/api.js`, qui :

- ajoute le jeton d'accès à chaque requête ;
- sur une erreur 401, rafraîchit le jeton une seule fois, puis rejoue les requêtes en attente. Si le rafraîchissement échoue, il déconnecte ;
- sur une erreur 403 accompagnée d'un code `organisme_suspendu`, `membre_suspendu` ou `abonnement_expire`, affiche la page de suspension.

`publicApi`, exporté par le même fichier, sert aux pages sans connexion : activation, invitation, inscription d'un organisme.

Un composant n'appelle jamais Axios directement. Il passe par une fonction de `services/`, par exemple `getMembres(tenantId)` dans `services/membres.js`.

### Formulaires

`composables/useFormulaire.js` gère la validation au fil de la saisie. Une erreur apparaît quand on quitte un champ, puis disparaît dès que le champ redevient correct. Les erreurs renvoyées par le backend s'affichent sous le champ concerné. Les règles elles-mêmes (email, téléphone, longueur d'un texte, mot de passe) sont dans `utils/validation.js` et reprennent celles du backend.

### Composants de base

`components/ui/` contient les briques réutilisées partout : boutons, champs, listes déroulantes, tableau avec pagination, bandeaux d'information, badges de statut, en-tête de page. Avant de créer un nouveau bouton ou un nouveau champ, regarder s'il n'existe pas déjà.

## Mise en production

```bash
npm ci
npm run build
```

Le dossier `dist/` contient des fichiers statiques à servir par n'importe quel serveur web. Deux points à ne pas oublier :

1. `VITE_API_URL` doit pointer vers l'API de production au moment du build, pas après.
2. Le routeur utilise des adresses sans `#`. Le serveur doit donc renvoyer `index.html` pour toute adresse qui ne correspond pas à un fichier. Sinon, un lien reçu par email (activation, invitation) ou un rafraîchissement de page donne une erreur 404. Avec nginx :

   ```nginx
   location / {
       try_files $uri $uri/ /index.html;
   }
   ```

Côté backend, l'adresse du frontend doit figurer dans `CORS_ALLOWED_ORIGINS` et dans `FRONTEND_URL`, sinon les appels sont refusés et les liens des emails pointent au mauvais endroit.

## Note sur les jetons

Les jetons de connexion sont stockés dans le `localStorage`. C'est un choix assumé : le texte riche est nettoyé deux fois (nh3 côté serveur, DOMPurify côté navigateur) et les réponses de l'IA sont échappées avant affichage, ce qui ferme la porte aux injections de script. L'alternative serait un cookie `HttpOnly` pour le jeton de rafraîchissement.
