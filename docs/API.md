# API REST — Référence complète

> Adresse les critères : **Project Communication** · **System Integration**

Base en local : `localhost:3000`
Préfixe : tous les endpoints sont préfixés par `/api/v1`.

---

## Conventions

### Format des réponses

**Succès :** la charge utile est renvoyée directement, nommée par ressource — par
exemple `{ "user": { ... } }`, `{ "job": { ... } }`, `{ "jobs": [ ... ], "total": 42 }`.

**Erreur :** toutes les erreurs suivent la forme suivante :
```json
{ "error": "Unauthorized", "detail": "Invalid credentials." }
```
Pour les erreurs de validation, `detail` est un tableau de champs :
```json
{
  "error": "Validation failed",
  "detail": [{ "field": "email", "message": "Email invalide" }]
}
```

### Codes d'erreur

| Code HTTP | Sens |
|---|---|
| 400 | Champ invalide ou manquant (`Validation failed`) |
| 401 | Token absent / invalide / expiré |
| 403 | Token valide mais rôle insuffisant |
| 404 | Ressource inexistante |
| 409 | Conflit (ex. email déjà pris) |
| 429 | Trop de requêtes (rate limit) |
| 500 | Erreur serveur (à signaler) |

### Authentification

La plupart des endpoints exigent un header :
```
Authorization: Bearer <jwt_token>
```
Le token est obtenu via `POST /auth/login`. Durée de vie : **15 minutes**.

---

## 1. Auth

### `POST /api/v1/auth/register`
Créer un compte.

**Body :**
```json
{
  "email": "user@example.com",
  "username": "user42",
  "password": "MonPass1!"
}
```

**Règles mot de passe :** 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial.
La confirmation du mot de passe est vérifiée côté client.

**Réponses :**
- `201 Created` → `{ "message": "Account created.", "user": { "id": "uuid", "email": "...", "username": "...", "role": "USER", "is_active": true, "created_at": "..." } }`
- `400` → champs invalides
- `409` → email ou username déjà pris

---

### `POST /api/v1/auth/login`
Connexion.

**Body :**
```json
{ "email": "user@example.com", "password": "MonPass1!" }
```

**Réponses :**
- `200 OK` → `{ "access_token": "eyJ...", "token_type": "Bearer" }`
- `401` → identifiants invalides
- `429` → trop de tentatives

---

### `GET /api/v1/auth/me`
Récupérer le profil de l'utilisateur courant.

**Headers :** `Authorization: Bearer <token>`

**Réponse :**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "user42",
    "role": "USER",
    "is_active": true,
    "created_at": "2026-05-01T10:00:00Z"
  }
}
```

---

## 2. Offres

### `GET /api/v1/jobs`
Liste paginée des offres.

**Headers :** `Authorization: Bearer <token>`

**Query parameters :**

| Paramètre | Type | Défaut | Description |
|---|---|---|---|
| `q` | string | — | Recherche textuelle (titre, entreprise) |
| `contract` | enum | — | `CDI` · `STAGE` · `ALTERNANCE` · `FREELANCE` |
| `page` | number | `1` | Numéro de page (à partir de 1) |
| `limit` | number | `20` | Taille de page (max 50) |

**Exemple :**
```
GET /api/v1/jobs?q=react&contract=STAGE&page=1&limit=10
```

**Réponse :**
```json
{
  "jobs": [
    {
      "id": "uuid",
      "title": "Stage Dev React",
      "company": "Acme",
      "description": "Nous cherchons un stagiaire React…",
      "location": "Paris",
      "work_mode": "Hybride",
      "contract": "STAGE",
      "salary": "1200€/mois",
      "tags": ["react", "typescript"],
      "score": 87,
      "is_active": true,
      "source": "welovedevs",
      "posted_at": "2026-05-01T08:00:00Z",
      "created_at": "2026-05-01T09:00:00Z"
    }
  ],
  "total": 42,
  "page": 1,
  "limit": 10
}
```

**Tri par CV :** quand l'utilisateur authentifié a uploadé un CV (cf. §8), chaque offre reçoit en plus un champ `match_score` (entier 0–100) et les offres sont triées par `match_score DESC`, avec `score` en départage. Sans CV, le comportement est identique à ci-dessus.

---

### `GET /api/v1/jobs/:id`
Détail d'une offre — renvoie l'objet complet (titre, entreprise, description, lieu,
type de contrat, date, salaire, tags, score).

**Réponses :**
- `200 OK` → `{ "job": { ... } }`
- `400` → id mal formé (UUID attendu)
- `404` → id inconnu

---

## 3. Chatbot

### `POST /api/v1/chat`
Recherche en langage naturel.

**Body :**
```json
{ "message": "stage React à Paris" }
```

**Contraintes :** message ≤ 500 caractères.

**Réponse :**
```json
{
  "reply": "Voici 3 offres récentes :",
  "offers": [
    { "id": "...", "title": "...", "company": "...", "tags": ["react"] }
  ]
}
```

Le message est analysé en interne (mot-clé, lieu, type de contrat) pour filtrer les
offres. Détails de l'algorithme d'extraction → [DATA.md §5](DATA.md#5-chatbot--extraction-dintention).

---

## 4. Admin (rôle ADMIN requis)

Tous les endpoints sous `/api/v1/admin/*` :
- Exigent un token JWT valide.
- Vérifient `role === "ADMIN"`.
- Retournent `403 FORBIDDEN` sinon.

### Utilisateurs

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/admin/users` | Liste des utilisateurs |
| `PATCH` | `/admin/users/:id` | Modifier (rôle, is_active) |
| `DELETE` | `/admin/users/:id` | Supprimer |

### Offres

| Méthode | Endpoint | Description |
|---|---|---|
| `GET` | `/admin/offers` | Liste complète (incluant inactives) |
| `POST` | `/admin/offers` | Créer une offre |
| `PATCH` | `/admin/offers/:id` | Modifier une offre (is_active, score, titre, description) |
| `DELETE` | `/admin/offers/:id` | Supprimer une offre |

### Collecte de données

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/admin/ingest` | Déclenche manuellement l'ingestion des offres WeLoveDevs |

**Réponse `POST /admin/ingest` :**
```json
{
  "message": "Ingestion completed.",
  "result": { "offersFetched": 120, "offersCreated": 18, "offersSkipped": 102, "durationMs": 4200 }
}
```

---

## 5. Limites de débit (rate limiting)

Valeurs effectives, vérifiables dans `backend/src/middleware/rateLimiter.ts`
et `backend/src/routes/cv.ts` :

| Endpoint | Limite | Clé |
|---|---|---|
| `POST /auth/register` et `POST /auth/login` | 10 / 15 min | IP |
| Toutes les routes `/api/*` (global) | 60 / min | IP |
| `POST /cv` (en plus du global) | 5 / heure | utilisateur (`sub` JWT) ou IP |

En `NODE_ENV=development` (et `test`), les rate limiters sont court-circuités
par un middleware no-op pour ne pas bloquer le développement et les suites
de tests.

---

## 6. Exemples avec curl

### Inscription + connexion + recherche

```bash
BASE=localhost:3000/api/v1

# 1. Inscription
curl -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","username":"test","password":"Test1234!"}'

# 2. Connexion → récupération du token
TOKEN=$(curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234!"}' \
  | jq -r '.access_token')

# 3. Recherche d'offres
curl $BASE/jobs?contract=STAGE \
  -H "Authorization: Bearer $TOKEN"

# 4. Chatbot
curl -X POST $BASE/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"message":"alternance react à Lyon"}'
```

---

## 7. CV

Tous les endpoints CV exigent un header `Authorization: Bearer <jwt>`.

### `POST /api/v1/cv`
Uploader (ou remplacer) le CV de l'utilisateur. Les compétences sont extraites à la volée via un dictionnaire de technologies local (aucune API externe).

**Body :** `multipart/form-data` avec un champ `file` (PDF / DOCX / TXT, ≤ 5 Mo).

**Réponses :**
- `201 Created` → `{ "filename": "cv.pdf", "skills": ["react", "typescript"], "uploaded_at": "2026-05-20T10:00:00Z" }`
- `400 Bad request` → fichier vide, type MIME non supporté, ou contenu illisible
- `413` → fichier > 5 Mo
- `429` → plus de 5 uploads dans l'heure (rate-limit par utilisateur)

---

### `GET /api/v1/cv`
Récupérer le CV de l'utilisateur courant.

**Réponses :**
- `200 OK` → `{ "filename": "cv.pdf", "skills": ["react", "typescript"], "uploaded_at": "2026-05-20T10:00:00Z" }`
- `404 NOT_FOUND` → aucun CV uploadé

---

### `DELETE /api/v1/cv`
Supprimer le CV de l'utilisateur courant. Idempotent — retourne toujours `204`.

**Réponses :**
- `204 No Content`

Détails du pipeline d'extraction → [DATA.md §10](DATA.md#10-cv-pipeline).

---

## 8. Versionning

L'API est versionnée par préfixe d'URL (`/api/v1/...`). Toute modification cassant la rétrocompatibilité ouvre une nouvelle version (`/api/v2/...`). Les anciennes versions sont maintenues 6 mois après dépréciation.
