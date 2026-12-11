# Architecture — Vue système

> Adresse les critères : **System Design** · **System Integration** · **Code Quality**

---

## 1. Vue d'ensemble

### 1.1 Schéma système

```
┌────────────────────────────────────────────────────────────────┐
│                        UTILISATEUR                             │
│                  (navigateur · mobile · desktop)               │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTPS
                           ▼
┌────────────────────────────────────────────────────────────────┐
│                  FRONTEND  (React 19 + Vite)                   │
│  · Pages  · Composants  · Chatbot widget                       │
│  · React Router 7   · Hook useAuth   · Client API (services)   │
└──────────────────────────┬─────────────────────────────────────┘
                           │ fetch JSON · Bearer JWT
                           ▼
┌────────────────────────────────────────────────────────────────┐
│              BACKEND API  (Node.js + Express 5)                │
│  ┌────────────┐  ┌────────────┐  ┌──────────────────────┐      │
│  │ /auth      │  │ /jobs      │  │ /admin               │      │
│  │ /chat      │  │ /cv        │  │  (RBAC: ADMIN only)  │      │
│  └────────────┘  └────────────┘  └──────────────────────┘      │
│  · Helmet  · CORS strict  · Rate limit  · express-validator    │
└──────────────────────────┬─────────────────────────────────────┘
                           │ Prisma ORM
                           ▼
┌────────────────────────────────────────────────────────────────┐
│              POSTGRESQL 16  (volume Docker persistant)         │
│   Tables : users · offers · resumes                            │
└────────────────────────────────────────────────────────────────┘
                           ▲
                           │
┌────────────────────────────────────────────────────────────────┐
│      DATA PIPELINE  (déclenché via POST /admin/ingest)         │
│                                                                │
│  WeLoveDevs API ──► Normalisation ──► Postgres                 │
│  (1 req/s)         (HTML, salaires)                            │
└────────────────────────────────────────────────────────────────┘
```

### 1.2 Composants principaux

| Composant | Responsabilité | Stack |
|---|---|---|
| **Frontend** | Interface utilisateur, navigation, chatbot widget | React 19, TypeScript, Tailwind, Vite |
| **Backend API** | Logique métier, sécurité, persistance | Node.js, Express 5, Prisma |
| **Base de données** | Stockage relationnel des utilisateurs, offres, CV | PostgreSQL 16 (dev, CI et prod) |
| **Extraction CV** | Extraction des compétences d'un CV uploadé (feature IA active) | TypeScript local — dictionnaire, `utils/skills.ts` |
| **Score de matching** | Compare les compétences du CV aux tags d'une offre | TypeScript local, `utils/matching.ts` |
| **Extraction de mots-clés (dormant)** | Algorithme RAKE prêt à brancher si une source ne fournit pas de skills structurés | `utils/keywords.ts` — voir [AI.md](AI.md) |
| **Pipeline d'ingestion** | Collecte et normalisation des offres externes | Node.js (intégré au backend, déclenché manuellement) |

---

## 2. Décisions d'architecture (ADRs)

### ADR-001 — Mono-repo

**Décision :** un seul dépôt Git pour frontend, backend et data.

**Pourquoi :**
- Équipe de 4, projet pédagogique court : pas le bandwidth pour gérer 3 dépôts séparés.
- Refactorings cross-couche (changer un contrat d'API) trivialisés.
- Une seule CI à configurer.

**Alternatives rejetées :**
- *Polyrepo* : trop de friction pour une équipe junior.
- *Submodules Git* : complexité opérationnelle excessive.

**Trade-off accepté :** scoping fin des permissions impossible (toute l'équipe a accès à tout).

---

### ADR-002 — Base de données unique PostgreSQL

**Décision :** PostgreSQL comme unique base de données — en développement, en CI et en production. L'instance de production est hébergée sur Supabase ; la CI lance un conteneur Postgres éphémère ; le dev local utilise le Postgres du `docker-compose`.

**Pourquoi :**
- **Parité dev/prod/CI** : tester sur le même moteur que la production élimine les bugs liés aux différences SQL (arrays natifs, enums, sensibilité à la casse).
- Le sujet impose une base relationnelle et la persistance après redémarrage de container : Postgres + volume Docker y répond.
- Un seul fichier `schema.prisma` : schéma, migrations et client générés d'une seule source.

**Alternatives rejetées :**
- *Double schéma SQLite (dev) / Postgres (prod)* : tenté initialement puis abandonné. Le code applicatif s'appuie sur les arrays natifs Postgres (`String[]`), incompatibles avec SQLite — le schéma SQLite ne compilait plus et faisait échouer la CI. Cette décision **supersede** l'ancien double schéma.
- *MongoDB* : contraintes d'intégrité relationnelle plus faibles, moins adapté au modèle users / offers / roles.

**Trade-off accepté :** lancer Postgres en local (`docker compose up -d postgres`) est requis avant `npm run dev`. Onboarding légèrement plus lourd qu'un fichier SQLite, compensé par la parité dev/prod et la fin de la dérive de schéma.

→ Détails dans [DATA.md §3](DATA.md#3-schéma-de-données).

---

### ADR-003 — Authentification par JWT court (15 min) sans refresh token

**Décision :** JWT signé HS256, expiration 15 minutes, pas de refresh token pour le MVP.

**Pourquoi :**
- Simplicité d'implémentation pour une équipe junior.
- Limite la fenêtre d'exploitation en cas de vol de session.
- Roadmap : refresh token rotation prévu en phase 2.

**Trade-off accepté :** l'utilisateur doit se reconnecter toutes les 15 minutes en utilisation longue. Documenté comme dette technique.

→ Détails dans [SECURITY.md](SECURITY.md).

---

### ADR-004 — Feature IA : pas d'API externe, tout en local

**Décision :** toute la « partie IA » du projet tourne en local, en
TypeScript pur, sans modèle pré-entraîné ni appel à un service
externe. Concrètement, deux briques sont **actives** aujourd'hui :

- **Extraction de skills depuis un CV** (`backend/src/utils/skills.ts`) —
  dictionnaire codé en dur, regex sur frontières de mots Unicode.
- **Score de matching CV ↔ offre** (`backend/src/utils/matching.ts`) —
  intersection d'ensembles, normalisée par une table d'alias.

Une troisième brique est **présente mais non branchée** :

- **Extraction de mots-clés style RAKE** (`backend/src/utils/keywords.ts`) —
  algorithme par fréquence et co-occurrence. Prêt à brancher si on
  ajoute une source d'offres qui ne renvoie pas de skills structurés
  (WeLoveDevs en fournit, donc on n'a pas eu besoin).

**Pourquoi 100 % local :**
- Contrainte du sujet : la feature IA évaluée ne doit pas dépendre
  d'une API de modèle externe.
- Empreinte disque : 0 Mo de modèle, bien en deçà des 500 Mo imposés.
- Déterminisme : pas d'hallucinations, comportement reproductible,
  testable unitairement.

**Alternatives rejetées :**
- *OpenAI / Mistral / Groq API* : interdit par le sujet pour la
  feature IA, et c'était notre première version (commits `eeae5ab`,
  `59ba545`). Retirée pour cause de dépendance externe et
  d'hallucinations sur CV courts.
- *Transformers Hugging Face locaux (BERT, CamemBERT)* : dépasse les
  500 Mo et complique le déploiement Docker.

**Trade-off accepté :** le dictionnaire de skills est maintenu à la
main quand de nouvelles technos apparaissent. C'est une ligne par
techno (`backend/src/utils/skills.ts`).

> Détail complet du fonctionnement de chaque brique et comment
> brancher RAKE si besoin → [AI.md](AI.md).

---

### ADR-005 — Architecture monolithique pour le backend

**Décision :** un seul service backend qui contient routes, validation, ORM, jobs d'ingestion.

**Pourquoi :**
- Trafic attendu < 1000 utilisateurs : pas besoin de microservices.
- Mono-déploiement : 1 commande Docker = tout est up.
- Refactoring vers microservices possible plus tard si besoin (extraction du pipeline d'ingestion en premier candidat).

**Trade-off accepté :** un crash du backend tombe l'API ET l'ingestion. Atténué par un healthcheck Docker qui redémarre automatiquement.

---

### ADR-006 — Pipeline CI GitHub Actions

**Décision :** intégration continue via GitHub Actions sur runner `self-hosted`,
déclenchée à chaque push et pull request vers `main`. Deux jobs : `backend`
(lint + build + tests) et `frontend` (lint + build).

**Pourquoi :**
- Le sujet impose GitHub Actions et un runner `self-hosted`.
- Trois familles de contrôles exigées : build, lint/qualité, tests automatisés.
- Les tests d'intégration tournent contre un **conteneur PostgreSQL éphémère**
  (service container) pour garantir la parité avec la production (cf. [[ADR-002]]).

**How :** `.github/workflows/ci.yml` — le job backend lève un service `postgres:16`,
applique les migrations Prisma, puis enchaîne `lint`, `build`, `test` (Jest, couvrant
≥ 2 routes API et les fonctions de normalisation / extraction). Le job frontend
exécute ESLint puis le build Vite.

**Alternatives rejetées :**
- *Runner GitHub-hosted (`ubuntu-latest`)* : interdit par le sujet (« will not be evaluated »).
- *Tests sur SQLite en CI* : abandonné — divergence de schéma avec la prod (cf. [[ADR-002]]).
- *Pipeline unique tout-en-un* : séparer backend et frontend donne un retour d'échec plus lisible.

**Trade-off accepté :** le runner self-hosted doit disposer de Docker pour les service
containers ; dépendance à la disponibilité de la machine de l'équipe.

---

### ADR-007 — Matching CV ↔ offres par dictionnaire de compétences

**Décision :** l'utilisateur peut uploader un CV (PDF / DOCX / TXT) ; ses compétences
en sont extraites et servent à classer les offres par affinité. L'extraction repose
sur un **dictionnaire de technologies déterministe** (`utils/skills.ts`), sans appel
réseau ni clé d'API.

**Pourquoi :**
- Même contrainte que l'[[ADR-004]] : pas de dépendance à une API de modèle externe.
- Déterministe → testable et reproductible (`tests/skills.test.ts`).
- Le fichier CV n'est **jamais stocké** : seules les compétences extraites et le nom
  de fichier sont persistés (table `Resume`). Surface RGPD minimale.

**How :** `POST /cv` parse le fichier (`cvExtractor.ts` — `pdf-parse`, `mammoth`),
extrait les compétences via le dictionnaire, puis fait un upsert dans `Resume`. Au
`GET /jobs`, chaque offre reçoit un `match_score` (recouvrement entre les compétences
du CV et les `tags` de l'offre) et la liste est triée par ce score.

**Alternatives rejetées :**
- *LLM (Groq) pour extraire les compétences* : implémenté au départ puis retiré —
  dépendance réseau, clé requise, résultats non déterministes. Le dictionnaire local
  le **supersede**.
- *Stocker le fichier CV brut* : surface RGPD inutile pour un MVP.

**Trade-off accepté :** le dictionnaire est maintenu à la main quand de nouvelles
technologies émergent. Acceptable — l'écosystème tech évolue lentement.

→ Détails dans [DATA.md §10](DATA.md#10-cv-pipeline).

---

## 3. Contraintes système

### 3.1 Performance

Cibles qu'on s'est fixées :

| Contrainte | Cible |
|---|---|
| Temps de réponse API (p95) | < 300 ms |
| Premier rendu page d'accueil (FCP) | < 1.5 s |
| Latence chatbot | < 500 ms |
| Ingestion d'1 offre (pipeline complet) | < 300 ms |

Les seules mesures actuellement archivées dans le repo sont les
rapports Lighthouse du frontend (`docs/lighthouse/*.report.json`).
Méthodologie pour mesurer le backend → [PERFORMANCE.md](PERFORMANCE.md).

### 3.2 Scalabilité

Le projet est dimensionné pour un MVP démo : volumes faibles, une
seule instance backend, une seule source de données. On n'a pas de
mesure de charge réelle.

Points de blocage qu'on anticiperait si on poussait en prod sérieuse :

- Backend monolithique : à découper en services si le débit devient
  important (extraire le pipeline d'ingestion en premier).
- Postgres instance unique : passage en lecture-replica si la table
  `Offer` devient grosse.
- Pipeline d'ingestion synchrone : à passer en queue async (BullMQ,
  RabbitMQ) si on lance plusieurs ingestions en parallèle.

### 3.3 Maintenabilité

| Mesure | Pratique |
|---|---|
| Lisibilité | Conventions de commit (`feat:`, `fix:`, `docs:`), TypeScript strict |
| Modularité | Séparation par couche (routes / services / middleware) |
| Testabilité | Tests d'intégration sans BDD via mocks Prisma |
| Documentation | Cette documentation + commentaires sur les zones non-triviales |
| Onboarding | < 10 minutes pour démarrer en local (`docker compose up`) |

---

## 4. Structure du dépôt

```
jobryx/
├── README.md                  # Point d'entrée
├── docker-compose.yml         # Orchestration (postgres + backend + frontend)
├── .env.example               # Modèle de variables d'environnement
├── docs/                      # ← Cette documentation
│   ├── PRODUCT.md
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATA.md
│   ├── PERFORMANCE.md
│   ├── SECURITY.md
│   ├── ACCESSIBILITY.md
│   ├── DEPLOYMENT.md
│   ├── TEAM.md
│   └── FAQ.md
├── frontend/
│   ├── README.md
│   ├── Dockerfile · nginx.conf
│   ├── src/
│   │   ├── main.tsx           # Point d'entrée React
│   │   ├── App.tsx            # Routes (React Router 7)
│   │   ├── pages/             # Home, Login, Register, Dashboard, Profile,
│   │   │                      #   OfferDetail, Admin
│   │   ├── components/        # Chatbot, Navbar, Footer, ProtectedRoute
│   │   ├── hooks/             # useAuth
│   │   ├── services/          # api (client REST)
│   │   └── types/             # auth, cv
│   └── package.json
└── backend/
    ├── README.md
    ├── Dockerfile
    ├── src/
    │   ├── app.ts             # Construction de l'app Express
    │   ├── index.ts           # Point d'entrée (listen)
    │   ├── config/            # env.ts — variables d'environnement
    │   ├── routes/            # auth, jobs, chat, cv, admin
    │   ├── middleware/        # auth, requireAdmin, rateLimiter, validate
    │   ├── services/          # prisma, welovedevs, ingestion, cvExtractor
    │   ├── utils/             # keywords (RAKE), skills, matching,
    │   │                      #   scoring, normalize
    │   └── seed.ts            # Compte admin + offres d'exemple
    ├── prisma/
    │   ├── schema.prisma      # Schéma unique PostgreSQL
    │   └── migrations/        # Migrations Prisma versionnées
    ├── tests/                 # Jest — routes API + fonctions data
    └── package.json
```

---

## 5. Flux de données critiques

### 5.1 Authentification

```
1. Front : POST /api/v1/auth/login { email, password }
2. Back  : vérification bcrypt → génération JWT (15 min)
3. Front : stockage du token, ajout en header Authorization
4. Back  : middleware auth() vérifie la signature à chaque requête
5. Front : redirection si 401 → page de login
```

### 5.2 Recherche par chatbot

```
1. Front : POST /api/v1/chat { message: "stage React à Paris" }
2. Back  : parser NLP → { keyword: "react", location: "Paris", contractType: "STAGE" }
3. Back  : query Prisma sur la table offers avec ces filtres
4. Back  : retourne max 5 offres + message de contexte
5. Front : affichage des cartes d'offres dans le widget chatbot
```

### 5.3 Ingestion d'offres

```
1. Un admin déclenche le pipeline via POST /api/v1/admin/ingest
2. Appel à l'API WeLoveDevs, throttlé à 1 req/s
   (ou lecture de backend/fixtures/welovedevs-snapshot.json
    si WELOVEDEVS_OFFLINE=true)
3. Pour chaque offre brute :
   a. Si déjà ingérée (title + company + source) → skip
   b. Sinon : normalisation (HTML, salaires, types de contrat),
      tags copiés depuis WeLoveDevs.skillsList, score = 0
4. Insertion en base avec source = "welovedevs"
5. Le bilan (offres récupérées / créées / sautées) est renvoyé dans la réponse HTTP
```

Détails → [DATA.md](DATA.md).

---

## 6. Décisions futures à documenter

Quand on les prendra, créer un nouvel ADR :

- Ingestion automatique périodique (cron / scheduler) — aujourd'hui déclenchée manuellement
- Table `Favorite` (mise en favori des offres) — non implémentée à ce stade
- Choix d'un service de queue (BullMQ, RabbitMQ, SQS ?)
- Stratégie de cache (Redis ? Cache HTTP côté CDN ?)
- Choix d'un provider OAuth (NextAuth ? Lucia ?)
- Migration vers un modèle IA fine-tuné (quel hébergeur ?)
