# IA & données — pour un développeur qui rejoint le projet

Cette page explique tout ce qu'on appelle « IA » dans Jobryx : où c'est
dans le code, à quoi ça sert, comment c'est branché à la base de
données, et comment le tester.

## TL;DR

L'app expose **deux choses qu'un utilisateur peut voir et utiliser** :

1. **Extraction des compétences depuis un CV** — l'utilisateur upload
   un PDF/DOCX, le backend en sort une liste de technologies.
2. **Score de correspondance offre ↔ CV** — chaque offre montre un
   pourcentage qui dit à quel point elle correspond aux compétences du
   CV.

Tout tourne **en local**, sans appel à un service externe (OpenAI,
Mistral, etc.). Aucun modèle à télécharger, aucun fine-tuning, aucune
clé d'API. Le « modèle » est en réalité un dictionnaire de noms de
technologies et une intersection d'ensembles. C'est volontairement
simple : c'est déterministe, donc débuggable.

## Où ça vit dans le code

| Fichier | Rôle | Où c'est branché |
|---|---|---|
| `backend/src/utils/skills.ts` | Reconnaît les technos dans un texte de CV | `routes/cv.ts` — à l'upload du CV |
| `backend/src/utils/matching.ts` | Calcule le score CV ↔ offre | `routes/jobs.ts` — à chaque GET /jobs si l'utilisateur a un CV |
| `backend/src/utils/keywords.ts` | Extraction de mots-clés style RAKE | `services/ingestion.ts` — **fallback** si WeLoveDevs ne renvoie pas de `skillsList` |
| `backend/src/utils/scoring.ts` | Score de pertinence (fraîcheur + salaire + tags) | `services/ingestion.ts` — calculé à l'ingestion pour remplir `Offer.score` |

## 1. Extraction des compétences depuis le CV

### Ce que ça fait

Tu uploades un CV (PDF, DOCX, ou TXT). Le backend extrait le texte du
fichier, puis cherche dans ce texte les noms de technologies qu'il
connaît. La liste obtenue est stockée dans `Resume.skills` (colonne
Postgres de type `String[]`).

### Comment c'est fait

Un fichier `skills.ts` contient un dictionnaire codé en dur :

```ts
const SKILL_ALIASES: Record<string, string[]> = {
  javascript: ['js'],
  typescript: ['ts'],
  react: ['react.js', 'reactjs'],
  // … environ une centaine d'entrées au total
};
```

Chaque entrée a un **nom canonique** (la valeur stockée en DB) et une
liste d'**alias** (les autres façons d'écrire la même techno).
Quand on scanne le CV, on cherche chaque nom + chaque alias avec une
regex qui respecte les frontières de mots Unicode, pour éviter par
exemple que « java » matche dans « javascript ».

### Pourquoi un dictionnaire et pas un modèle d'IA

- **Pas de surprise** : si le CV mentionne « React », on extrait
  « react ». Aucun risque qu'un modèle invente « Vue.js » qui n'est
  pas dans le CV.
- **Aucune dépendance externe** : pas d'API à appeler, pas de modèle
  à embarquer dans Docker, pas de clé à protéger.
- **Facile à étendre** : pour ajouter une techno, c'est une ligne
  dans `SKILL_ALIASES` et un test.

### Limites assumées

- Si le CV mentionne une techno **qui n'est pas dans le dictionnaire**,
  elle ne sera pas extraite. Il faut ajouter l'entrée à la main.
- Pas de désambiguïsation : « C » matche le langage C, on n'essaie
  pas de comprendre le contexte.

### Pour le tester

```bash
cd backend
npx jest tests/skills.test.ts
```

## 2. Score de correspondance offre ↔ CV

### Ce que ça fait

Quand un utilisateur a un CV uploadé, chaque offre listée dans le
dashboard reçoit un champ `match_score` entre 0 et 100. Plus il est
haut, plus l'offre demande des skills présentes dans le CV.

### Comment c'est fait

`matching.ts` fait une intersection d'ensembles :

```ts
score = round( |skills_du_cv ∩ tags_de_l_offre| / |tags_de_l_offre| × 100 )
```

Les deux côtés passent par une table d'alias (`reactjs` → `react`,
`k8s` → `kubernetes`, etc.) pour qu'un CV qui dit « React.js » matche
une offre taggée « react ».

Le score est calculé **à chaque requête `GET /jobs`** ; il n'est pas
stocké en DB. Voir `backend/src/routes/jobs.ts:79`.

### Limites assumées

- Pas de pondération : un skill important pour l'offre pèse pareil
  qu'un skill mineur.
- Symétrique : on regarde combien des tags de l'offre sont dans le
  CV. Une offre sans tags retourne `0`.

### Pour le tester

```bash
cd backend
npx jest tests/matching.test.ts
```

## 3. Branchement à la base de données

| Colonne | Type | Qui la remplit ? |
|---|---|---|
| `Offer.tags` | `String[]` | À l'ingestion (`services/ingestion.ts`) : si WeLoveDevs renvoie `skillsList`, on copie ces noms ; sinon, fallback sur `extractKeywords(description)` (RAKE). |
| `Offer.score` | `Int` | À l'ingestion : `computeRelevanceScore(posted_at, salary, tags)` — fraîcheur + complétude + richesse. Le seed local met des valeurs en dur pour démarrer la démo. |
| `Resume.skills` | `String[]` | Rempli quand l'utilisateur upload son CV (`routes/cv.ts`). |
| `match_score` | — | **N'est pas en DB.** Calculé en mémoire pour chaque réponse `GET /jobs` quand l'utilisateur a un CV. |

Il n'y a pas de table dédiée à l'IA. Tout est porté par `Offer` et
`Resume`.

## 4. Détail des algorithmes

### `keywords.ts` — extraction de mots-clés style RAKE

**Quand c'est appelé.** Dans `services/ingestion.ts`, en **fallback**
si l'offre WeLoveDevs n'a pas de champ `skillsList` exploitable. Si
WeLoveDevs renvoie déjà les skills (cas le plus fréquent), on les
copie directement et RAKE n'est pas invoqué.

**Comment ça marche.** Le nom « RAKE » signifie *Rapid Automatic
Keyword Extraction*.

1. On découpe le texte sur les **mots vides** (« le », « de »,
   « the », « and »...) et la ponctuation.
2. Chaque morceau qui reste est un **candidat** (1 ou 2 mots).
3. On compte combien de fois chaque mot apparaît, et avec combien
   d'autres mots il se retrouve. Le mot qui co-occurre beaucoup mais
   pas trop souvent est jugé « salient ».
4. On garde les meilleurs candidats (top 8).

**Coût.** Pur JS sur la description (quelques milliers de caractères
max), exécution en ~ms par offre. Aucune dépendance, aucun appel
réseau.

### `scoring.ts` — score de pertinence

**Quand c'est appelé.** Dans `services/ingestion.ts`, pour remplir
`Offer.score` au moment de la création. Le score est figé à
l'ingestion ; il n'est pas re-calculé à chaque requête.

**Formule (clampée 0–100) :**

```
score = 100
     - (jours depuis la publication × 2)   // moins frais = moins haut
     + 10  si l'offre affiche un salaire
     + 5   si l'offre a au moins 3 tags
```

**Usage côté lecture.** Dans `routes/jobs.ts` :
- Sans CV : c'est la clé de tri principale (`ORDER BY score DESC`),
  paginé en SQL.
- Avec CV : c'est la clé de tri **secondaire**, après `match_score`.

## 5. Tester l'ensemble en local

```bash
cd backend && npm test
```

Les tests pertinents pour l'IA :

- `tests/skills.test.ts` — extraction depuis le CV
- `tests/matching.test.ts` — score de correspondance
- `tests/keywords.test.ts` — extraction de mots-clés (RAKE)
- `tests/scoring.test.ts` — score de pertinence
- `tests/cv.test.ts` — upload de CV bout-en-bout

## 6. Si on devait améliorer

- Brancher `keywords.ts` pour générer des tags quand la source n'en
  fournit pas (sources futures autres que WeLoveDevs).
- Brancher `scoring.ts` à l'ingestion pour avoir un tri par pertinence
  qui se met à jour automatiquement.
- Étendre `SKILL_ALIASES` au fil de l'eau quand on tombe sur un CV
  qui mentionne une techno absente.
