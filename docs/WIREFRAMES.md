# Wireframes — vues clés

Ce document décrit les vues principales de l'app, sous forme de
wireframes ASCII (low-fi, intent-only) + références aux captures
réelles de l'app livrée.

## 1. Landing / Dashboard public

```
┌───────────────────────────────────────────────────────────────┐
│  Jobryx          [Recherche…]      [Connexion] [Inscription] │
├───────────────────────────────────────────────────────────────┤
│                                                               │
│   ┌─────────────────────────────────────────────────────┐    │
│   │  Trouve ton prochain stage en 30 secondes.          │    │
│   │  Recherche en langage naturel, salaires affichés.   │    │
│   │  [Je cherche un stage React à Paris]   →            │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
│   Offres récentes :                                           │
│   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│   │ Stage React  │  │ DevOps Lyon  │  │ Data Engineer│       │
│   │ Doctolib     │  │ OvhCloud     │  │ Dataiku      │       │
│   │ Paris  1.4k€ │  │ Lyon  55-70k │  │ Remote 1.4k€ │       │
│   │ 🏷 React TS   │  │ 🏷 Docker K8s │  │ 🏷 Spark dbt  │       │
│   └──────────────┘  └──────────────┘  └──────────────┘       │
│                                                               │
│                            [Chatbot 💬]                       │
└───────────────────────────────────────────────────────────────┘
```

Capture livrée : `home-full.png`, `jobryx-landing.png` (racine du repo).

## 2. Page détail d'une offre

```
┌───────────────────────────────────────────────────────────────┐
│  ← Retour aux offres                                          │
├───────────────────────────────────────────────────────────────┤
│  Stage Data Engineer                                          │
│  Dataiku · Remote · STAGE · 1 400 €                           │
│                                                               │
│  [Match 87%]                                                  │
│  Compétences communes : Python, Airflow                       │
│                                                               │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  Description                                            │  │
│  │  Stage de 6 mois au sein de l'équipe Data de Dataiku.   │  │
│  │  Vous contribuerez à la construction de pipelines…      │  │
│  │  …                                                      │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                               │
│  Tags : Spark · dbt · Airflow                                 │
│                                                               │
│  Posté le 26 avril 2026                                       │
└───────────────────────────────────────────────────────────────┘
```

Capture livrée : `cv-skills-result.png`.

## 3. Inscription

```
┌───────────────────────────────────────────────────────────────┐
│                  Créer un compte Jobryx                       │
├───────────────────────────────────────────────────────────────┤
│                                                               │
│   Email                                                       │
│   ┌─────────────────────────────────────────┐                │
│   │                                         │                │
│   └─────────────────────────────────────────┘                │
│   Nom d'utilisateur                                           │
│   ┌─────────────────────────────────────────┐                │
│   │                                         │                │
│   └─────────────────────────────────────────┘                │
│   Mot de passe (8+ caractères, 1 maj, 1 chiffre, 1 spécial)   │
│   ┌─────────────────────────────────────────┐                │
│   │ ●●●●●●●●                                │                │
│   └─────────────────────────────────────────┘                │
│   Force : ████████░░ Bon                                      │
│                                                               │
│   Confirmation                                                │
│   ┌─────────────────────────────────────────┐                │
│   │                                         │                │
│   └─────────────────────────────────────────┘                │
│                                                               │
│         [Créer mon compte]                                    │
│                                                               │
│   Déjà inscrit ? [Se connecter]                               │
└───────────────────────────────────────────────────────────────┘
```

## 4. Profil utilisateur — CV

```
┌───────────────────────────────────────────────────────────────┐
│  Mon profil                                                   │
├───────────────────────────────────────────────────────────────┤
│  Email     : lea.dupont@epitech.eu                            │
│  Membre depuis : 26 mai 2026                                  │
│                                                               │
│  ───── Mon CV ──────────────────────────────────────────      │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐     │
│  │  📄 cv-lea-dupont.pdf                               │     │
│  │  Téléchargé le 26 mai 2026                          │     │
│  │  [Supprimer]                                        │     │
│  └─────────────────────────────────────────────────────┘     │
│                                                               │
│  Compétences détectées :                                      │
│  React · TypeScript · Node.js · PostgreSQL · Docker · Jest    │
│                                                               │
│  → Ces compétences déterminent le match score sur chaque      │
│    offre que vous consultez.                                  │
└───────────────────────────────────────────────────────────────┘
```

## 5. Admin — modération

```
┌───────────────────────────────────────────────────────────────┐
│  Admin · Utilisateurs · Offres · Ingestion                    │
├───────────────────────────────────────────────────────────────┤
│  Onglet : Utilisateurs                                        │
│                                                               │
│  ┌─────────┬─────────────┬──────┬───────┬──────────┐         │
│  │ Email   │ Username    │ Rôle │ Actif │ Actions  │         │
│  ├─────────┼─────────────┼──────┼───────┼──────────┤         │
│  │ admin@  │ admin       │ ADMIN│  ✓    │ [Edit]   │         │
│  │ lea@    │ lea_dupont  │ USER │  ✓    │ [Edit]   │         │
│  │ marc@   │ marc.dev    │ USER │  ✗    │ [Edit]   │         │
│  └─────────┴─────────────┴──────┴───────┴──────────┘         │
│                                                               │
│  ────────────────────────────────────────────────────────     │
│  Ingestion manuelle WeLoveDevs                                │
│  [⟳ Lancer l'ingestion]                                       │
│  Dernière exécution : 26 mai 2026, 14h32 — 22 offres ajoutées │
└───────────────────────────────────────────────────────────────┘
```

## Note méthodologique

Ces wireframes sont en ASCII volontairement : low-fi, dépourvus
d'esthétique, ils servent à figer l'intention (zones, hiérarchie,
points d'action) plutôt que le rendu visuel — qui peut être consulté
directement dans l'application livrée ou dans les captures versionnées
à la racine du repo (`home-full.png`, `jobryx-landing.png`,
`cv-skills-result.png`).
