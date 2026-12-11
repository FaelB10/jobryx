# Frontend — internals

Cette page explique les pièces qu'un nouveau dev touche en permanence
côté frontend : l'auth, le client API, et le pattern d'erreurs sur
les formulaires. Le reste (pages, composants, stack) est dans
[`frontend/README.md`](../frontend/README.md).

## 1. Arborescence

```
frontend/src/
├── main.tsx              # point d'entrée Vite
├── App.tsx               # définition des routes (React Router 7)
├── pages/                # une page par route
├── components/           # bouts réutilisables
│   ├── Navbar.tsx
│   ├── Footer.tsx
│   ├── Chatbot.tsx
│   └── ProtectedRoute.tsx
├── hooks/
│   └── useAuth.tsx       # state d'auth global
├── services/
│   └── api.ts            # client REST + ApiError
└── types/
    ├── auth.ts
    └── cv.ts
```

Pas de redux, pas de zustand, pas de react-query. Pour l'instant le
seul state global est l'auth ; le reste vit dans le composant qui en
a besoin.

## 2. Auth — `hooks/useAuth.tsx`

### Comment c'est branché

Au démarrage, `main.tsx` met l'app entière dans un `<AuthProvider>`
(via `App.tsx`). À l'initialisation, le provider :

1. Lit le JWT dans `localStorage` (clé `token`).
2. S'il existe, appelle `GET /auth/me` pour récupérer l'utilisateur.
3. Si l'appel échoue (token expiré ou invalide), supprime le token et
   passe en non-connecté.

### Comment l'utiliser dans un composant

```tsx
import { useAuth } from '../hooks/useAuth'

function MyPage() {
  const { user, isAuthenticated, login, logout, loading } = useAuth()

  if (loading) return <p>Chargement…</p>
  if (!isAuthenticated) return <p>Pas connecté</p>
  return <p>Bonjour {user!.username}</p>
}
```

`useAuth()` jette une erreur si appelé en dehors d'un `<AuthProvider>`.

### Login / Register / Logout

```tsx
await login({ email, password })       // pose le token, recharge l'utilisateur
await register({ email, username, password })  // ne connecte PAS, redirige vers /login
logout()                                // efface le token, vide user
```

### Routes protégées

`<ProtectedRoute>` (dans `components/`) lit `useAuth()` :
- si `loading` → null (évite un flash)
- si `!isAuthenticated` → redirige vers `/login`
- sinon → rend les enfants

Pour les routes admin-only, passer `requireAdmin` : la route renvoie
au dashboard si l'utilisateur n'est pas `ADMIN`.

```tsx
<Route
  path="/admin"
  element={
    <ProtectedRoute requireAdmin>
      <Admin />
    </ProtectedRoute>
  }
/>
```

## 3. Client API — `services/api.ts`

### Le principe

Toutes les pages passent par `apiClient` pour parler au backend.
Aucune `fetch()` directe ailleurs. Ça donne un seul endroit pour :

- préfixer toutes les URLs par `/api/v1`
- injecter le header `Authorization: Bearer <token>` quand il faut
- normaliser les erreurs en `ApiError`

### Exemple d'appel

```tsx
import { apiClient, type Offer, ApiError } from '../services/api'

try {
  const { jobs, total } = await apiClient.getJobs({ contract: 'STAGE' })
} catch (err) {
  if (err instanceof ApiError && err.status === 401) {
    // token expiré
  } else {
    // afficher err.message
  }
}
```

### `ApiError` — la classe centrale

```ts
class ApiError extends Error {
  status: number              // HTTP status code
  fieldErrors: FieldError[]   // [{ field, message }] sur les 400 de validation
}
```

Le client crée une `ApiError` automatiquement quand la réponse n'est
pas 2xx. Si le backend renvoie un tableau `detail` (cas typique des
400 de validation express-validator), il est extrait dans
`fieldErrors`. Sinon `fieldErrors` est vide et `message` contient le
texte renvoyé par le backend.

### Méthodes exposées

Tout est groupé sur l'objet `apiClient`. Voir le fichier pour la
liste complète — il y a une méthode par endpoint backend
(`/auth/*`, `/jobs`, `/chat`, `/cv`, `/admin/*`).

### Ajouter une méthode

Pour câbler une nouvelle route backend, ajouter une entrée à
`apiClient`. Si la route a besoin d'auth, passer
`{ headers: authHeader() }`. Si elle envoie un fichier, utiliser
`requestForm()` à la place de `request()`. Voir `uploadCV` pour
l'exemple.

## 4. Gestion d'erreur sur les formulaires

Pattern utilisé dans `Register.tsx`, `Login.tsx`, `Profile.tsx`.

### State

Deux sortes d'erreurs cohabitent :

```ts
const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
const [globalError, setGlobalError] = useState('')
```

- `fieldErrors` : erreurs liées à un champ précis (`email`,
  `password`…). Affichées sous l'input correspondant.
- `globalError` : erreur transverse (« le serveur est down »).
  Affichée dans un banner en haut du formulaire.

### Submit

```tsx
const handleSubmit = async (e: FormEvent) => {
  e.preventDefault()
  setFieldErrors({})
  setGlobalError('')

  try {
    await apiClient.register({ email, username, password })
    navigate('/login')
  } catch (err) {
    if (err instanceof ApiError && err.fieldErrors.length > 0) {
      // Erreurs de validation : router par champ
      const map: Record<string, string[]> = {}
      for (const fe of err.fieldErrors) {
        if (!map[fe.field]) map[fe.field] = []
        map[fe.field].push(fe.message)
      }
      setFieldErrors(map)
    } else {
      // Erreur générique
      setGlobalError(err instanceof Error ? err.message : 'Échec')
    }
  }
}
```

### Affichage par champ

Chaque input a un `id` stable et un `<label htmlFor>` associé. Si
`fieldErrors[<champ>]` existe, on l'affiche en dessous + on met
`aria-invalid={true}`.

```tsx
<label htmlFor="reg-email">Email</label>
<input
  id="reg-email"
  type="email"
  aria-invalid={!!fieldErrors['email']}
  onChange={e => setEmail(e.target.value)}
/>
{fieldErrors['email']?.map((msg, i) => (
  <p key={i} role="alert">{msg}</p>
))}
```

## 5. Conventions visuelles

- **Tailwind CSS** uniquement (pas de CSS modules, pas de styled-components).
- Variables de couleur via les CSS custom properties (`--bg`, `--text`,
  `--accent`, etc.) définies dans `index.css`. Permet de changer de
  thème en un point.
- Icônes : `lucide-react`. Toujours les marquer `aria-hidden="true"`
  quand elles sont décoratives.
- Boutons primaires : `bg-[var(--accent)]` + `text-[var(--accent-fg)]`.

## 6. Accessibilité

Trois flows ont été audités à 100 sur l'axe accessibility par
Lighthouse : `/register`, `/`, `/jobs/:id`. Voir
[`docs/lighthouse/README.md`](lighthouse/README.md) pour les
rapports et [`docs/ACCESSIBILITY.md`](ACCESSIBILITY.md) pour la
méthodologie.

Le minimum pour toute nouvelle page :
- titre h1 unique
- inputs avec labels associés
- erreurs avec `role="alert"`
- icônes décoratives en `aria-hidden`
- pas de couleur seule pour signaler un état (toujours doubler par un
  texte ou une icône)

## 7. Tests E2E

Un test Playwright vit dans `frontend/tests/e2e/golden-path.spec.ts`
et rejoue le scénario `signup → login → dashboard → détail`. Il
tourne en CI sur un job dédié et en local avec :

```bash
docker compose up -d
cd frontend && npm run test:e2e
```

Si tu ajoutes une page critique pour la démo, étends ce test ou
crée-en un nouveau dans le même dossier.
