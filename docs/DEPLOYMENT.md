# Déploiement & DevOps

> Adresse le critère : **Deployment & DevOps**

---

## 1. Vue d'ensemble

Le projet est entièrement conteneurisé. Une seule commande lance toute la stack :

```bash
docker compose up -d
```

Cela démarre 3 services orchestrés :
1. **postgres** — base de données PostgreSQL 16
2. **backend** — API Node.js + Express
3. **frontend** — build React servi par Nginx

Le `Dockerfile` du backend applique les migrations Prisma et lance un
seed idempotent (admin + 20 offres) au démarrage du container — donc
`docker compose up -d` suffit pour avoir une stack peuplée et prête à
servir.

---

## 2. Prérequis

| Outil | Version minimale | Comment vérifier |
|---|---|---|
| Docker | 24+ | `docker --version` |
| Docker Compose | v2+ | `docker compose version` |
| Node.js (pour dev local) | 20+ | `node --version` |
| Git | 2.40+ | `git --version` |

---

## 3. Démarrage rapide (production locale)

### 3.1 Cloner et configurer

```bash
git clone <url-du-repo> jobryx
cd jobryx
```

### 3.2 Variables d'environnement

`docker-compose.yml` lit un `.env` à la racine du projet (pas dans
`backend/`). Créer-le depuis le template :

```bash
cp .env.example .env
```

Variables à renseigner :

```env
DB_PASSWORD=<mot de passe Postgres>
JWT_SECRET=<résultat de: openssl rand -hex 64>
JWT_EXPIRES_IN=15m
BCRYPT_ROUNDS=12
CORS_ORIGINS=http://localhost:5173
WELOVEDEVS_API_KEY=         # vide = ingestion live désactivée
WELOVEDEVS_OFFLINE=false    # true = utilise le snapshot local pour la démo
```

`DATABASE_URL` est déjà construit par `docker-compose.yml` à partir de
`DB_PASSWORD` — pas besoin de le mettre dans `.env`.

### 3.3 Lancer

```bash
docker compose up -d
```

Vérifier que tout tourne :

```bash
docker compose ps
# postgres   running (healthy)
# backend    running
# frontend   running

curl localhost:3000/health
# { "status": "ok" }
```

### 3.4 Initialiser la base — automatique

Les migrations et le seed sont lancés par l'entrypoint du container
backend (`backend/scripts/start.sh`) :

1. `npx prisma migrate deploy` — applique les migrations
2. `node dist/seed.js` — crée l'admin et insère 20 offres si la table
   `Offer` est vide (idempotent)
3. `node dist/index.js` — lance l'API

Compte créé par le seed :
- `admin@jobryx.dev` / `Admin@jobryx1!`

Pour rejouer manuellement (par ex. après un changement de schéma) :

```bash
docker compose exec backend npx prisma migrate deploy
docker compose exec backend node dist/seed.js
```

---

## 4. Développement local (sans Docker pour le back)

Pour itérer rapidement sur le backend :

```bash
cd backend
npm install
cp .env.example .env   # renseigner DATABASE_URL / DIRECT_URL (Postgres)
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev            # nodemon + ts-node, port 3000
```

Le frontend :

```bash
cd frontend
npm install
npm run dev            # Vite, port 5173
```

---

## 5. Architecture Docker

### 5.1 `docker-compose.yml` commenté

```yaml
services:
  postgres:
    image: postgres:16-alpine        # Image officielle minimale
    restart: unless-stopped          # Redémarrage auto sauf arrêt manuel
    environment:
      POSTGRES_DB: jobryx
      POSTGRES_USER: jobryx
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data   # Persistance hors container
    healthcheck:                         # Pour que backend attende Postgres
      test: ["CMD-SHELL", "pg_isready -U jobryx -d jobryx"]
      interval: 5s
      timeout: 5s
      retries: 10

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy     # Attend que Postgres soit prêt
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: postgresql://jobryx:${DB_PASSWORD}@postgres:5432/jobryx
      JWT_SECRET: ${JWT_SECRET}
      # ... autres variables
    ports:
      - "3000:3000"

volumes:
  pgdata:    # Volume nommé, survit aux redémarrages
```

### 5.2 Dockerfile backend (résumé)

`backend/Dockerfile` est en multi-stage. Premier stage : `npm ci` +
`prisma generate` + `tsc`. Deuxième stage : on copie `dist/`, les
clients Prisma générés, le dossier `prisma/`, le snapshot
`fixtures/`, et le script d'entrée `scripts/start.sh`. Seules les
dépendances de prod sont installées (`npm ci --omit=dev`).

```
CMD ["./scripts/start.sh"]
```

`start.sh` lance `prisma migrate deploy`, puis le seed, puis
`node dist/index.js` via `exec` (PID 1, signaux propagés
correctement).

**Pourquoi multi-stage ?** L'image finale ne contient que le code
compilé et les dépendances de production. Pas de TypeScript ni de
devDependencies, ce qui réduit la taille et la surface d'attaque.

---

## 6. CI / CD (GitHub Actions)

### 6.1 Vue d'ensemble

À chaque push sur une PR :
1. **Lint** front + back
2. **Build** front + back (vérifie qu'il n'y a pas d'erreur de compilation)
3. **Tests** unitaires et d'intégration
4. Si tout passe → la PR peut être mergée

Sur `main`, en plus :
5. Build des images Docker
6. Push vers le registry (futur)

### 6.2 Self-hosted runners

Le sujet impose des **self-hosted runners** (pas `ubuntu-latest`) :

```yaml
# .github/workflows/ci.yml
jobs:
  test:
    runs-on: self-hosted   # IMPORTANT — exigence du sujet
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - name: Install
        run: npm ci
      - name: Lint
        run: npm run lint
      - name: Build
        run: npm run build
      - name: Test
        run: npm test
```

**Pourquoi self-hosted ?**
- Le sujet l'exige (cf. spec Epitech).
- Maîtrise totale de l'environnement.
- Pas de quota minutes GitHub Actions.

### 6.3 Stratégie de tests CI

Le job `backend` de la CI **lance un service container Postgres
éphémère** (`postgres:16-alpine`) et applique les migrations Prisma
avant `npm test`. Voir `.github/workflows/ci.yml`. Les tests
applicatifs eux-mêmes mockent Prisma quand le test n'a pas besoin
d'aller en base (ex. validation pure).

Pourquoi un Postgres en service container malgré tout :

- parité avec la prod (mêmes arrays natifs, mêmes enums) ;
- les migrations doivent compiler — si une migration casse, la CI
  l'attrape directement.

Un job E2E (Playwright) supplémentaire lance la stack complète via
`docker compose` et joue le scénario `signup → browse → detail`.

---

## 7. Variables d'environnement

### 7.1 Tableau complet

| Variable | Service | Obligatoire | Valeur par défaut | Description |
|---|---|---|---|---|
| `NODE_ENV` | backend | non | `production` | `development` désactive le rate limiter |
| `PORT` | backend | non | `3000` | Port HTTP |
| `JWT_SECRET` | backend | **oui** | — | Clé de signature JWT (64 bytes) |
| `JWT_EXPIRES_IN` | backend | non | `15m` | Durée de vie du token |
| `BCRYPT_ROUNDS` | backend | non | `12` | Coût bcrypt |
| `DATABASE_URL` | backend | **oui** | — | Connexion Postgres ou SQLite |
| `DB_PASSWORD` | postgres | **oui** | — | Mot de passe Postgres |
| `CORS_ORIGINS` | backend | **oui** | — | Whitelist d'origines |
| `WELOVEDEVS_API_KEY` | backend | non | — | Clé d'API WeLoveDevs (sinon ingestion live désactivée) |
| `WELOVEDEVS_OFFLINE` | backend | non | `false` | Si `true`, lit `backend/fixtures/welovedevs-snapshot.json` au lieu d'appeler l'API |

### 7.2 Fichier `.env.example`

Fourni dans `backend/.env.example`. **Jamais** committer le vrai `.env`.

---

## 8. Déploiement en production

### 8.1 Option A — Serveur dédié (VPS)

Sur n'importe quel VPS qui peut exécuter Docker (Hetzner, OVH, AWS
Lightsail, Scaleway…) :

```bash
# 1. SSH sur le serveur
ssh root@<ip>

# 2. Installer Docker selon la doc officielle pour la distribution

# 3. Cloner et configurer
git clone <url-du-repo> jobryx
cd jobryx
cp .env.example .env   # éditer avec les vraies valeurs

# 4. Lancer
docker compose up -d

# 5. Reverse proxy (Caddy ou Nginx) en façade pour HTTPS — cf. §9
```

Les coûts d'hébergement dépendent du provider et du dimensionnement
souhaité ; on ne donne pas de tarif précis ici parce qu'ils bougent
trop vite et qu'on n'a pas mesuré la charge réelle.

### 8.2 Option B — Plateforme managée

Possibilités courantes : Vercel ou Netlify pour le build statique du
frontend, Railway ou Fly.io pour le backend, Railway / Neon /
Supabase pour Postgres. Le frontend se construit via :

```bash
cd frontend
npm run build
# → dossier dist/ à servir
```

---

## 9. Reverse proxy & HTTPS

En production, on met **Caddy** ou **Nginx** devant le backend pour :
- Terminaison TLS (HTTPS).
- Compression gzip.
- Rate limiting de bord.

Exemple Caddyfile :

```caddy
jobryx.example.com {
  reverse_proxy backend:3000
}

api.jobryx.example.com {
  reverse_proxy backend:3000
}
```

Caddy gère **automatiquement** Let's Encrypt → HTTPS gratuit.

### 9.1 Nginx embarqué (Docker)

Le container `frontend` sert le bundle React et joue aussi le rôle de proxy
vers le backend pour `/api/`. Config : `frontend/nginx.conf`.

Timeouts explicitement remontés à **300 s** sur `proxy_connect_timeout`,
`proxy_send_timeout` et `proxy_read_timeout`. L'ingestion WLD en mode
live paginate à ~1,1 s/page (rate-limit éditeur) et peut durer ~90 s sur
le catalogue complet ; le défaut nginx de 60 s coupait alors la réponse
et le client recevait un HTML 504, non parsable, qui remontait comme
« Erreur inconnue » dans l'UI admin.

---

## 10. Monitoring & santé

### 10.1 Healthcheck

Endpoint dédié (pas de préfixe `/api/v1`) :
```
GET /health
→ { "status": "ok" }
```

Implémenté dans `backend/src/app.ts`.

Le healthcheck Docker (Postgres) utilise `pg_isready` :
```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U jobryx -d jobryx"]
  interval: 5s
  timeout: 5s
  retries: 10
```

### 10.2 Logs

Logs accessibles via :
```bash
docker compose logs -f backend
docker compose logs -f postgres
```

En prod : centralisation prévue (Loki/Grafana, phase 2).

### 10.3 Sauvegardes

Backup quotidien du volume Postgres :
```bash
docker compose exec postgres pg_dump -U jobryx jobryx | gzip > backup_$(date +%F).sql.gz
```

Conservation : 30 jours. À automatiser via cron sur le serveur de prod.

---

## 11. Mises à jour

### 11.1 Workflow

```bash
# 1. Sur le serveur
cd jobryx
git pull origin main

# 2. Rebuild et redémarrer
docker compose up -d --build

# 3. Migrations si besoin
docker compose exec backend npm run db:migrate:prod
```

Le temps d'indisponibilité correspond au build des images Docker plus
le restart des containers ; il dépend de la taille des changements et
de la machine. Pour un déploiement zéro-downtime, prévoir un load
balancer et un déploiement bleu-vert.

### 11.2 Rollback

Si une mise à jour casse la prod :
```bash
git checkout <previous-commit>
docker compose up -d --build
```

Les migrations DB doivent être pensées **rétro-compatibles** (ajout de colonne nullable, jamais de drop direct).

---

## 12. Troubleshooting

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Connection refused` sur Postgres | Container pas encore healthy | Attendre 10 s, retenter |
| `JWT_SECRET is required` | Variable manquante | Vérifier `.env` |
| `Rate limited` en dev | `NODE_ENV != development` | Mettre `NODE_ENV=development` |
| Front blanc en local | API down | `docker compose ps`, vérifier le backend |
| `EACCES` sur le volume | Permissions Docker | `chown -R 1000:1000 ./pgdata` |
| `Prisma client out of sync` | Schéma modifié sans regenerate | `npm run db:generate` |

---

## 13. Checklist avant mise en production

- [ ] `JWT_SECRET` régénéré (pas la valeur par défaut)
- [ ] `DB_PASSWORD` régénéré
- [ ] `.env` **non commité** (vérifier `git status`)
- [ ] HTTPS configuré (Caddy/Nginx + Let's Encrypt)
- [ ] `CORS_ORIGINS` restreint aux vrais domaines de prod
- [ ] Backup Postgres automatique configuré
- [ ] Healthcheck supervisé (UptimeRobot ou équivalent)
- [ ] Logs surveillés
- [ ] Documentation déploiement à jour
