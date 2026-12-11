# Jobryx

> Projet réalisé à Epitech Nice, republié ici en une seule version, sans l'historique de travail.
>
> **Équipe :** Faël Baadi, Sohan, Rayane et Liam.
>
> **Rôle de Faël :** validation back-end, erreurs structurées, rate limiting.

![Aperçu](docs/apercu.webp)

> Le moteur de recherche d'emploi tech qui comprend ce qu'on cherche.

Jobryx agrège des offres d'emploi tech depuis plusieurs sources, les nettoie automatiquement, en extrait les compétences clés avec une IA légère, et les expose dans une plateforme web sécurisée avec recherche en langage naturel.

---

## Démarrage rapide

**Prérequis :** Docker + Docker Compose. Pour le dev avec rechargement à chaud, Node.js 20+.

### Tout lancer avec Docker (recommandé)

```bash
git clone https://github.com/EpitechBachelorPromo2028/B-YEP-200-NCE-2-1-jobaggregator-2.git jobryx && cd jobryx
cp .env.example .env          # puis renseigner DB_PASSWORD et JWT_SECRET
docker compose up -d --build  # postgres + backend + frontend
```

Les migrations Prisma sont appliquées automatiquement au démarrage du backend.

### Dev local (rechargement à chaud)

Lancer uniquement la base, puis le backend et le frontend séparément :

```bash
docker compose up -d postgres
```

Puis suivre [backend/README.md](backend/README.md) et [frontend/README.md](frontend/README.md)
pour l'installation des dépendances, les migrations et le seed.

### Services exposés

| Service | Adresse | Description |
|---|---|---|
| Frontend | localhost:5173 | Site web React |
| Backend API | localhost:3000 | API REST sécurisée |
| Postgres | localhost:5432 | Base de données |

**Compte admin de démo** — créé par le seed (`npm run db:seed`, cf. backend/README) :
`admin@jobryx.dev` / `Admin@jobryx1!`

---

## Documentation

| Document | Pour qui ? | Sujet |
|---|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Tout le monde | Cible, valeur, positionnement |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Tech | Schéma système, décisions, ADRs |
| [docs/API.md](docs/API.md) | Tech | Référence complète des endpoints REST |
| [docs/DATA.md](docs/DATA.md) | Tech | Pipeline d'ingestion, schéma, IA |
| [docs/AI.md](docs/AI.md) | Tech | IA & données : extraction de mots-clés, skills CV, scoring (Why/How/Trade-off) |
| [docs/FRONTEND.md](docs/FRONTEND.md) | Tech | Internals frontend : auth, client API, pattern d'erreurs |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | Tech | Benchmarks, métriques, méthodologie |
| [docs/SECURITY.md](docs/SECURITY.md) | Tech | Modèle de menaces, contre-mesures |
| [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | Tech | Audit WCAG 2.1 AA des parcours clés |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | DevOps | Docker, CI/CD, variables d'env |
| [docs/DEMO.md](docs/DEMO.md) | Tout le monde | Scénario de démo, plans B/C |
| [docs/OFFLINE.md](docs/OFFLINE.md) | DevOps | Mode démo hors-réseau |
| [docs/MARKET.md](docs/MARKET.md) | Tout le monde | Concurrence & positionnement |
| [docs/WIREFRAMES.md](docs/WIREFRAMES.md) | Tout le monde | Wireframes ASCII des vues clés |
| [docs/TEAM.md](docs/TEAM.md) | Tout le monde | Workflow, organisation, contributions |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Nouveaux devs | Comment ajouter une feature de bout en bout |

Une question rapide ? Voir [docs/FAQ.md](docs/FAQ.md).

---

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | React 19 · TypeScript · Vite · Tailwind CSS · React Router 7 |
| Backend | Node.js · Express 5 · TypeScript · Prisma ORM |
| Base de données | PostgreSQL 16 (dev, CI et prod) |
| IA / Data | Extraction de skills depuis le CV (dictionnaire TypeScript) · score de matching CV ↔ offre |
| Infra | Docker Compose · GitHub Actions (self-hosted runner) |

---

## Équipe

| Membre | Rôle | Responsabilités principales |
|---|---|---|
| Sohan | Frontend lead | UI/UX, design system, chatbot widget |
| Rayane | Backend & Sécurité | Auth JWT, RBAC, base de données, sécu |
| Fael | Backend Validation | Erreurs structurées, rate limiting, validators |
| Liam | Data & IA | Pipeline d'ingestion, extraction NLP, normalisation |

Détails du workflow → [docs/TEAM.md](docs/TEAM.md).

---

## Licence

Projet pédagogique Epitech — Web Tech B1.
