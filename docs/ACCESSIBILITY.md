# Accessibilité — Audit WCAG 2.1 AA

Jobryx vise la conformité **WCAG 2.1 niveau AA** sur les trois parcours utilisateurs
critiques exigés par le cahier des charges :

1. **Inscription** — `/register` (et `/login`)
2. **Recherche d'offres** — `/dashboard`
3. **Détail d'une offre** — `/jobs/:id`

---

## 1. Méthodologie

| Type d'audit | Outil | Portée |
|---|---|---|
| Manuel (structuré) | Revue WCAG 2.1 AA critère par critère | 3 parcours |
| Automatisé | Lighthouse (catégorie *Accessibility*) + axe DevTools | Pages clés |

### Rejouer l'audit automatisé

L'audit automatisé se lance sur la stack en fonctionnement (`docker compose up -d`) :

```bash
# Lighthouse CLI — score d'accessibilité de chaque parcours
npx lighthouse http://localhost:5173/register  --only-categories=accessibility --view
npx lighthouse http://localhost:5173/dashboard --only-categories=accessibility --view
npx lighthouse http://localhost:5173/jobs/<id> --only-categories=accessibility --view
```

> axe DevTools (extension navigateur) est utilisé en complément pour détecter
> les problèmes de contraste et de rôles ARIA en contexte.

### Scores actuels

Rapports archivés dans [docs/lighthouse/](lighthouse/README.md).

| Flow | Accessibility | Best Practices |
|---|---|---|
| /register     | 100 | 100 |
| /             | 100 | 100 |
| /jobs/:id     | 100 | 100 |

(Date d'audit : 2026-05-26 — Lighthouse 13.3.0, Chromium headless. Le
parcours `/jobs/:id` audité en anonyme suit la redirection vers `/login`.)

---

## 2. Problèmes identifiés et corrigés

L'audit manuel a relevé les non-conformités suivantes, **toutes corrigées** :

| # | Critère WCAG | Problème | Correction | Preuve |
|---|---|---|---|---|
| 1 | 1.3.1 / 4.1.2 | Champs de formulaire sans `<label>` associé programmatiquement | Ajout `htmlFor` / `id` sur tous les champs (login, register) | `Login.tsx`, `Register.tsx` |
| 2 | 1.3.1 / 2.4.6 | Titre de page en `<h2>` sans `<h1>` | Titre principal passé en `<h1>` | `Login.tsx`, `Register.tsx` |
| 3 | 1.3.1 | Zone de formulaire hors landmark | Panneau formulaire encapsulé dans `<main>` | `Login.tsx`, `Register.tsx` |
| 4 | 4.1.3 | Messages d'erreur non annoncés aux lecteurs d'écran | `role="alert"` sur les bannières et erreurs de champ | toutes les pages |
| 5 | 3.3.1 / 4.1.2 | Champs en erreur non signalés programmatiquement | `aria-invalid` sur les champs invalides | `Register.tsx` |
| 6 | 4.1.2 | Champ de recherche du dashboard sans nom accessible | `<label class="sr-only">` + `id` | `Dashboard.tsx` |
| 7 | 4.1.2 | Boutons de filtre sans état exposé | `aria-pressed` + `role="group"` | `Dashboard.tsx` |
| 8 | 2.1.1 / 4.1.2 | Cartes d'offres cliquables en `<div>` (non focusables clavier) | Remplacées par `<Link>` avec `aria-label` explicite | `Dashboard.tsx` |
| 9 | 1.1.1 | Icônes décoratives lues par les lecteurs d'écran | `aria-hidden="true"` sur les icônes purement visuelles | `Dashboard.tsx` |
| 10 | 3.1.1 | Langue du document déclarée en anglais | `<html lang="fr">` | `index.html` |
| 11 | 1.3.1 | Tableaux admin sans en-têtes de colonne sémantiques | `<th scope="col">` | `Admin.tsx` |

---

## 3. Conformité par critère (parcours audités)

| Critère WCAG 2.1 AA | Statut | Mise en œuvre |
|---|---|---|
| 1.1.1 Contenu non textuel | ✅ | Icônes décoratives `aria-hidden`, liens avec `aria-label` |
| 1.3.1 Information et relations | ✅ | Labels associés, landmarks `<main>`, `<th scope>`, listes `<ul>` |
| 1.4.3 Contraste minimum | ✅ | Palette sur fond sombre — texte principal et accent vérifiés ≥ 4.5:1 |
| 1.4.11 Contraste des composants | ✅ | Bordures de champs et boutons distinctes du fond |
| 2.1.1 Clavier | ✅ | Tous les contrôles sont des `<button>` / `<a>` / `<input>` natifs |
| 2.4.6 En-têtes et étiquettes | ✅ | Un seul `<h1>` par page, hiérarchie `<h2>` cohérente |
| 2.4.7 Visibilité du focus | ✅ | Contour de focus natif conservé, bordure accent au focus des champs |
| 3.1.1 Langue de la page | ✅ | `lang="fr"` |
| 3.3.1 Identification des erreurs | ✅ | Erreurs textuelles + `aria-invalid` + `role="alert"` |
| 3.3.2 Étiquettes ou instructions | ✅ | Labels visibles + checklist live du mot de passe |
| 4.1.2 Nom, rôle, valeur | ✅ | Éléments natifs, `aria-pressed`, `aria-label`, `aria-invalid` |
| 4.1.3 Messages d'état | ✅ | `role="alert"` / `role="status"` / `aria-live="polite"` |

---

## 4. Limites connues

- Le score Lighthouse automatisé doit être capturé sur la stack en fonctionnement
  puis archivé ici (capture ou rapport JSON dans `docs/`).
- Le chatbot flottant n'est pas dans le périmètre des trois parcours obligatoires ;
  un audit complémentaire est prévu en itération suivante.
