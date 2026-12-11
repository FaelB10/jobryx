# Concurrence & positionnement

Cette page compare Jobryx aux autres outils de recherche d'emploi tech.
Le but : expliquer pourquoi on a construit Jobryx alors qu'il existe
déjà beaucoup d'agrégateurs.

> Pas de chiffres de marché inventés ici. Quand on dit qu'un concurrent
> ne fait pas X, c'est observable en visitant son site public.

## 1. Les acteurs qu'on regarde

| Acteur | Type |
|---|---|
| **LinkedIn Jobs** | Réseau social pro avec offres généralistes |
| **Indeed** | Agrégateur généraliste massif |
| **Welcome to the Jungle** | Plateforme tech & startups, axée éditorial |
| **WeLoveDevs** | Plateforme tech, notre partenaire de données |
| **Hellowork** | Agrégateur généraliste FR |
| **APEC** | Site institutionnel cadres |
| **RemoteOK** | Niche remote / international |

## 2. Ce que les autres font et ce qu'on fait

| Capacité | LinkedIn | Indeed | WTTJ | WeLoveDevs | Jobryx |
|---|---|---|---|---|---|
| Spécialisé tech | non | non | partiel | oui | oui |
| Affichage du salaire systématique | non | non | non | partiel | oui (quand l'info existe) |
| Recherche en langage naturel | non | non | non | non | oui (chatbot) |
| Score de correspondance basé sur un CV uploadé | non visible côté candidat | non | non | non | oui |
| Anti-doublons (même offre vue plusieurs fois) | non | partiel | n.a. (source unique) | n.a. | oui (dédup à l'ingestion) |
| Tracking publicitaire / cookies tiers | oui | oui | oui | limité | non |

> Les cases « oui / non / partiel » sont basées sur ce qui est visible
> publiquement quand on utilise ces plateformes en tant que candidat
> non connecté.

## 3. Ce qui nous différencie

Trois choses qu'aucun acteur ne combine aujourd'hui :

1. **Recherche en langage naturel** : tu écris « stage React à Paris »
   dans le chatbot et tu reçois des offres. Pas de menus à cliquer.
2. **Score de correspondance par CV** : tu uploades ton CV, Jobryx
   compare automatiquement tes compétences à chaque offre.
3. **Données normalisées** : peu importe d'où vient l'offre, on stocke
   un type de contrat normalisé (`CDI`, `STAGE`, `ALTERNANCE`,
   `FREELANCE`), une localisation propre, un salaire dans un format
   commun.

## 4. Ce qui nous limite

- **Une seule source de données** pour le moment : WeLoveDevs. On
  n'agrège pas LinkedIn ou Indeed (leurs CGU l'interdisent). Le
  volume d'offres est donc limité à ce que WeLoveDevs publie.
- **Marque inconnue** : zéro trafic organique au lancement. Une
  vraie mise en production demanderait un effort SEO et acquisition
  qui n'est pas dans le périmètre du projet.
- **Dictionnaire de compétences fini** : si une techno n'est pas
  listée dans `backend/src/utils/skills.ts`, elle n'est pas
  extraite. C'est facile à étendre mais ça reste un travail manuel.

## 5. Pistes d'évolution

- **Ajouter France Travail (ex-Pôle Emploi)** : leur API est ouverte
  et gratuite. Ça augmenterait le volume.
- **Alertes email** : envoyer chaque jour les nouvelles offres dont
  le score CV ↔ offre dépasse un seuil.
- **Page par techno** : `/jobs/react`, `/jobs/go`, etc., pour le SEO.
- **Mode B2B** : exposer une API aux écoles pour intégrer Jobryx dans
  leur outil de suivi de stage.
