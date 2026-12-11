# Jobryx Frontend

Interface React + Vite pour l'agrégateur d'emplois Jobryx.

## Stack

- **React 19** + **TypeScript** strict
- **React Router 7** (routes lazy)
- **Tailwind CSS** (styles utilitaires uniquement, pas de CSS modules)
- **Vite** (dev server + build)
- **Lucide React** (icônes)

## Pages principales

| Route | Fichier | Rôle |
|---|---|---|
| `/` | `pages/Home.tsx` | Landing publique + dashboard offres |
| `/register` | `pages/Register.tsx` | Inscription (WCAG AA validé) |
| `/login` | `pages/Login.tsx` | Connexion |
| `/dashboard` | `pages/Dashboard.tsx` | Dashboard utilisateur + data feature |
| `/jobs/:id` | `pages/OfferDetail.tsx` | Détail offre + match score (AI feature) |
| `/profile` | `pages/Profile.tsx` | Gestion CV (upload, skills extraites) |
| `/admin` | `pages/Admin.tsx` | Modération + trigger ingestion WeLoveDevs |

Composants partagés dans `src/components/` (Navbar, Footer, Chatbot,
ProtectedRoute).

## Démarrage

```bash
npm install
npm run dev      # http://localhost:5173, hot reload
```

L'app a besoin du backend tournant sur `http://localhost:3000` (voir
`backend/README.md`). Pour démarrer la stack complète :

```bash
# Depuis la racine
docker compose up -d --build
```

## Configuration

Le frontend lit `VITE_API_URL` (par défaut `http://localhost:3000`).
Override possible via un fichier `.env.local` à côté de `package.json`.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Build production (output `dist/`) |
| `npm run lint` | ESLint |
| `npm run preview` | Servir le build (test prod local) |

## Tests d'accessibilité

```bash
# Avec la stack qui tourne :
npx lighthouse http://localhost:5173/register --only-categories=accessibility
npx lighthouse http://localhost:5173/ --only-categories=accessibility
npx lighthouse http://localhost:5173/jobs/<id> --only-categories=accessibility
```

Rapports archivés : `docs/lighthouse/`.

## Documentation associée

- `docs/ARCHITECTURE.md` — vue système, ADRs
- `docs/ACCESSIBILITY.md` — méthodologie + correctifs WCAG appliqués
- `docs/API.md` — endpoints backend consommés par le frontend
