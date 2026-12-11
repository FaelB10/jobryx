# Jobryx — Backend

Express 5 + TypeScript + Prisma + PostgreSQL + JWT auth.

## Premier lancement (dev local)

PostgreSQL est requis. Le plus simple : lancer le conteneur Postgres du `docker-compose` à la racine du projet (`docker compose up -d postgres`).

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le .env à partir de l'exemple
cp .env.example .env
```

Editer `.env` et remplir :
- `JWT_SECRET` — générer avec `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- `DATABASE_URL` / `DIRECT_URL` — chaîne de connexion Postgres (local ou Supabase)

```env
NODE_ENV=development
PORT=3000
JWT_SECRET=<secret_64_bytes>
JWT_EXPIRES_IN=15m
BCRYPT_ROUNDS=12
CORS_ORIGINS=http://localhost:5173
DATABASE_URL=postgresql://jobryx:password@localhost:5432/jobryx
DIRECT_URL=postgresql://jobryx:password@localhost:5432/jobryx
```

```bash
# 3. Générer le client Prisma
npm run db:generate

# 4. Appliquer les migrations
npm run db:migrate

# 5. Peupler la DB (admin + 20 offres)
npm run db:seed

# 6. Lancer le serveur de dev
npm run dev
```

Le backend écoute sur **http://localhost:3000**.

## Comptes par défaut (après seed)

| Rôle  | Email               | Mot de passe    |
|-------|---------------------|-----------------|
| ADMIN | admin@jobryx.dev    | Admin@jobryx1!  |

## Scripts disponibles

| Commande                  | Description                                          |
|---------------------------|------------------------------------------------------|
| `npm run dev`             | Serveur dev avec rechargement automatique            |
| `npm run build`           | Compilation TypeScript                               |
| `npm start`               | Lance le build compilé (`dist/index.js`)             |
| `npm run lint`            | Analyse statique ESLint                              |
| `npm test`                | Lance la suite Jest                                  |
| `npm run test:watch`      | Jest en mode watch                                   |
| `npm run db:generate`     | Génère le client Prisma                              |
| `npm run db:migrate`      | Crée et applique les migrations (dev)                |
| `npm run db:migrate:prod` | Applique les migrations sans en créer (prod / CI)    |
| `npm run db:push`         | Pousse le schéma sans migration (prototype seulement) |
| `npm run db:studio`       | Ouvre Prisma Studio                                  |
| `npm run db:seed`         | Insère l'admin et 20 offres d'exemple                |

## Routes API

```
GET    /health                       Liveness check (pas de préfixe /api/v1)

POST   /api/v1/auth/register         Créer un compte
POST   /api/v1/auth/login            Connexion → { access_token }
GET    /api/v1/auth/me               Profil (auth requis)

GET    /api/v1/jobs                  Liste des offres (auth requis)
GET    /api/v1/jobs/:id              Détail d'une offre (auth requis)

POST   /api/v1/chat                  Recherche en langage naturel (auth requis)

POST   /api/v1/cv                    Upload du CV (auth requis, multipart)
GET    /api/v1/cv                    Récupère le CV courant
DELETE /api/v1/cv                    Supprime le CV courant

GET    /api/v1/admin/users           Liste utilisateurs (admin)
PATCH  /api/v1/admin/users/:id       Modifier rôle/is_active (admin)
DELETE /api/v1/admin/users/:id       Supprimer utilisateur (admin)

GET    /api/v1/admin/offers          Toutes les offres (admin)
POST   /api/v1/admin/offers          Créer une offre (admin)
PATCH  /api/v1/admin/offers/:id      Modifier une offre (admin)
DELETE /api/v1/admin/offers/:id      Supprimer une offre (admin)

POST   /api/v1/admin/ingest          Déclenche l'ingestion WeLoveDevs (admin)
```

Référence complète avec exemples curl → [../docs/API.md](../docs/API.md).

## Règles de mot de passe

8 caractères minimum, avec au moins : 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial.  
Exemple valide : `MonPass1!`

## Ajouter un test

Les tests vivent dans `backend/tests/`. Trois patterns coexistent —
choisis celui qui correspond à ce que tu testes.

### Pattern A — validation pure (pas de DB)

Pour une route qui renvoie 400 avant de toucher la DB. Voir
`tests/auth.test.ts`.

```ts
import request from 'supertest';
import app from '../src/app';

it('returns 400 for invalid email', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: 'not-an-email', username: 'x', password: 'P@ss12345' });
  expect(res.status).toBe(400);
});
```

### Pattern B — vrai Prisma (DB locale ou CI)

Pour une route qui lit/écrit en DB. Voir `tests/jobs.test.ts`.
Toujours nettoyer après dans `afterAll`.

```ts
import { prisma } from '../src/services/prisma';

beforeAll(async () => {
  await prisma.offer.createMany({
    data: [/* … */],
  });
});

afterAll(async () => {
  await prisma.offer.deleteMany({ where: { source: 'mon-test' } });
  await prisma.$disconnect();
});
```

Lance en local : `docker compose up -d postgres` puis `npm test`.

### Pattern C — Prisma mocké (unit test isolé)

Pour tester un service sans toucher la DB. Voir
`tests/ingestion.offline.test.ts` ou `tests/auditLog.test.ts`.

```ts
jest.mock('../src/services/prisma', () => ({
  prisma: {
    offer: {
      findFirst: jest.fn(async () => null),
      create:    jest.fn(async ({ data }) => data),
    },
  },
}));

// L'import du module testé DOIT venir après jest.mock.
import { runIngestion } from '../src/services/ingestion';
```

Si tu as besoin de pré-régler `process.env`, fais-le **avant** les
imports — Jest hisse les imports en haut du fichier mais pas le code
top-level que tu écris autour.

### Commandes utiles

```bash
npm test                                    # toute la suite
npx jest tests/<fichier>.test.ts            # un seul fichier
npx jest tests/<fichier>.test.ts -t "nom"   # un seul cas par regex
npm run test:watch                          # mode watch
```

## Production (Docker)

```bash
cp .env.example .env  # remplir DB_PASSWORD, JWT_SECRET, CORS_ORIGINS
docker compose up -d
```
