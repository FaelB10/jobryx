# Contribuer à Jobryx

Cette page est pour quelqu'un qui vient de cloner le repo et veut
**ajouter une feature de bout en bout** sans avoir à demander de l'aide.

Si tu cherches juste à faire tourner le projet, va voir
[`README.md`](README.md) puis [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## 1. Préparation

```bash
git clone <repo> jobryx
cd jobryx
cp .env.example .env             # remplir DB_PASSWORD et JWT_SECRET
docker compose up -d --build     # postgres + backend (migrations + seed auto) + frontend
```

Le backend est sur `http://localhost:3000`, le frontend sur
`http://localhost:5173`. Admin pour la démo : `admin@jobryx.dev` /
`Admin@jobryx1!`.

Pour le dev avec hot-reload côté backend :

```bash
docker compose up -d postgres     # juste la base
cd backend && npm install && npm run dev
cd frontend && npm install && npm run dev
```

---

## 2. Conventions

### Branches

- `main` est protégée. On ne push pas directement dessus.
- `feat/<truc>` pour une feature, `fix/<truc>` pour un bug,
  `docs/<truc>` pour de la doc, `chore/<truc>` pour de l'outillage.

### Messages de commit

Format `<type>(<scope>): <message>`. Types acceptés :
`feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `chore`.
Scope optionnel (ex. `feat(chatbot): …`). Pas d'attribution de
co-auteur automatique (pas de trailer `Co-Authored-By: <IA>`).

### Code

- **TypeScript strict** côté backend ET frontend.
- ESLint passe : `npm run lint` doit être vert avant de pousser.
- Pas de `console.log` qui traîne. Pas de secret en dur.
- Suis les patterns existants du fichier que tu touches plutôt que
  d'inventer une nouvelle convention.

---

## 3. Ajouter une route backend (exemple complet)

Tu veux ajouter `GET /api/v1/jobs/:id/similar` qui renvoie 3 offres
similaires. Voici la procédure complète.

### 3.1 Écrire le handler

Dans `backend/src/routes/jobs.ts`, ajouter la route à la suite des
existantes :

```ts
router.get(
  '/:id/similar',
  [param('id').matches(UUID_RE).withMessage('Invalid offer id.')],
  handleValidation,
  async (req: Request, res: Response) => {
    const id = req.params['id'] as string;
    const offer = await prisma.offer.findUnique({ where: { id } });
    if (!offer) {
      res.status(404).json({ error: 'Not found', detail: 'Offer not found.' });
      return;
    }
    const similar = await prisma.offer.findMany({
      where: {
        id:        { not: id },
        is_active: true,
        contract:  offer.contract,
      },
      take: 3,
      orderBy: { posted_at: 'desc' },
    });
    res.status(200).json({ similar });
  }
);
```

Conventions à respecter :

- **Validation** systématique avec `express-validator` (`param`, `body`,
  `query`) suivie de `handleValidation`. Voir
  `backend/src/middleware/validate.ts`.
- **Codes HTTP** : 200/201 succès, 400 validation, 401 auth, 403 RBAC,
  404 introuvable, 409 conflit, 429 rate-limit, 500 serveur.
- **Format d'erreur** : `{ error: '<court>', detail: '<long>' }` (ou
  `detail: [{ field, message }]` pour les erreurs de champ).
- Si la route doit logger une action admin sensible, ajouter le
  middleware `auditLog('action.name')` après `handleValidation`
  (voir `backend/src/middleware/auditLog.ts`).

### 3.2 Écrire le test

Dans `backend/tests/`, créer ou compléter un test. Pour les routes
qui touchent la DB, suis le pattern de `tests/jobs.test.ts` (vrai
Prisma + cleanup). Pour de la pure validation, suis
`tests/auth.test.ts`. Pour mocker Prisma, suis
`tests/ingestion.offline.test.ts`.

```ts
// tests/jobs.similar.test.ts
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/services/prisma';

beforeAll(async () => { /* seed test offers with source='similar-test' */ });
afterAll(async () => {
  await prisma.offer.deleteMany({ where: { source: 'similar-test' } });
  await prisma.$disconnect();
});

it('returns up to 3 offers with the same contract', async () => {
  const res = await request(app).get(`/api/v1/jobs/${id}/similar`)
    .set('Authorization', `Bearer ${token}`);
  expect(res.status).toBe(200);
  expect(res.body.similar.length).toBeLessThanOrEqual(3);
});
```

Lancer un test isolé : `npx jest tests/jobs.similar.test.ts`.

### 3.3 Documenter

- Ajouter l'endpoint dans `docs/API.md` (sous la bonne section, avec
  exemple curl).
- Si la route consomme un nouvel input du frontend, exposer une
  méthode dans `frontend/src/services/api.ts` (voir §4).

---

## 4. Ajouter une page frontend (exemple complet)

Tu veux ajouter `/offers/:id/similar` qui affiche les offres
similaires retournées par la route ci-dessus.

### 4.1 Exposer l'appel API

Dans `frontend/src/services/api.ts`, ajouter au bloc `apiClient` :

```ts
getSimilarOffers: async (id: string): Promise<Offer[]> => {
  const data = await request<{ similar: Offer[] }>(
    `/jobs/${id}/similar`,
    { headers: authHeader() }
  );
  return data.similar;
},
```

Le client gère déjà la gestion d'erreur (`ApiError`) et le header
d'auth. Voir le commentaire en tête de `services/api.ts`.

### 4.2 Créer la page

Dans `frontend/src/pages/`, créer un fichier `SimilarOffers.tsx`.
Pattern minimum (voir `OfferDetail.tsx` pour un exemple complet) :

```tsx
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiClient, type Offer, ApiError } from '../services/api'

export default function SimilarOffers() {
  const { id } = useParams<{ id: string }>()
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [error, setError]   = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    apiClient.getSimilarOffers(id)
      .then(setOffers)
      .catch((e: unknown) => {
        if (e instanceof ApiError) setError(e.message)
        else setError('Erreur inconnue')
      })
  }, [id])

  if (error) return <p role="alert">{error}</p>
  if (!offers) return <p>Chargement…</p>
  return <ul>{offers.map(o => <li key={o.id}>{o.title}</li>)}</ul>
}
```

### 4.3 Brancher la route

Dans `frontend/src/App.tsx`, ajouter une `<Route>`. Si la page doit
être réservée aux utilisateurs connectés, l'enrouler dans
`<ProtectedRoute>` (voir les routes existantes pour le pattern).

### 4.4 Accessibilité

Avant de pousser, vérifier les bases :
- les inputs ont un `<label htmlFor>` associé ;
- les erreurs ont `role="alert"` ;
- les icônes décoratives ont `aria-hidden="true"` ;
- la page passe Lighthouse à 100 sur l'axe accessibility
  (voir `docs/ACCESSIBILITY.md` et `docs/lighthouse/`).

---

## 5. Ajouter un test

Trois patterns coexistent dans `backend/tests/`. Choisis selon ce
que tu testes :

| Pattern | Quand l'utiliser | Exemple |
|---|---|---|
| **Validation pure** | La route renvoie 400 avant de toucher la DB | `tests/auth.test.ts` |
| **Vrai Prisma** | La route lit ou écrit en DB | `tests/jobs.test.ts` |
| **Prisma mocké** | Test d'unité sur un service, pas de DB nécessaire | `tests/ingestion.offline.test.ts` |

Le pattern Prisma mocké :

```ts
jest.mock('../src/services/prisma', () => ({
  prisma: {
    offer: {
      findFirst: jest.fn(async () => null),
      create:    jest.fn(async ({ data }) => data),
    },
  },
}));
```

Mets le `jest.mock` **avant** l'import du module testé. Si tu as
besoin d'env vars (`process.env`), set-les avant les imports aussi.

Commandes utiles :

```bash
cd backend
npm test                                    # toute la suite
npx jest tests/<fichier>.test.ts            # un seul fichier
npx jest tests/<fichier>.test.ts -t "nom"   # un seul cas
npm run test:watch                          # mode watch
```

---

## 6. Workflow PR

1. Branche depuis main : `git checkout -b feat/<truc>`.
2. Code + tests + doc, en commits propres (pas un mega-commit).
3. `npm run lint` et `npm test` verts en local avant push.
4. Push, ouvre la PR vers `main`.
5. **Au moins 1 review** (jamais merger sa propre PR).
6. CI verte obligatoire avant merge.
7. Squash si l'historique de la PR est sale.

Quand la PR touche :
- une route → mettre `docs/API.md` à jour
- le schéma DB → générer une migration Prisma et la commit
- une variable d'env → mettre `.env.example` et `docs/DEPLOYMENT.md` à jour
- un comportement de sécurité → mettre `docs/SECURITY.md` à jour
- l'archi → ajouter un ADR dans `docs/ARCHITECTURE.md`

---

## 7. Où trouver quoi

| Question | Doc |
|---|---|
| À quoi sert Jobryx ? | [`docs/PRODUCT.md`](docs/PRODUCT.md) |
| Comment c'est architecturé ? | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Toutes les routes API | [`docs/API.md`](docs/API.md) |
| Pipeline data + schéma DB | [`docs/DATA.md`](docs/DATA.md) |
| Comment marche l'IA | [`docs/AI.md`](docs/AI.md) |
| Internals frontend | [`docs/FRONTEND.md`](docs/FRONTEND.md) |
| Sécurité (auth, RBAC, audit log) | [`docs/SECURITY.md`](docs/SECURITY.md) |
| Comment lancer la démo | [`docs/DEMO.md`](docs/DEMO.md) |
| Mode hors-réseau | [`docs/OFFLINE.md`](docs/OFFLINE.md) |
| Accessibilité (audits) | [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) |
| Déploiement & CI | [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) |
