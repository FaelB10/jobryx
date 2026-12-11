# Lighthouse Audit Reports

Generated with: `npx lighthouse <url> --only-categories=accessibility,best-practices,performance`

Date: 2026-05-26

## Latest scores

| Flow | Accessibility | Best Practices | Performance |
|---|---|---|---|
| registration       | 100 | 100 | 97 |
| offers-search      | 100 | 100 | 92 |
| offer-detail       | 100 | 100 | 98 |

> Note : le parcours `offer-detail` cible `/jobs/:id`, qui est protégé par
> authentification. L'audit en mode anonyme retombe sur `/login` (final URL
> capturée dans le rapport), ce qui reflète l'expérience réelle d'un visiteur
> non connecté arrivant sur ce lien. Pour auditer la vue connectée, rejouer
> Lighthouse avec un cookie de session valide (cf. `docs/ACCESSIBILITY.md`).

## Files

- `registration.report.json` / `.html` — `/register`
- `offers-search.report.json` / `.html` — `/`
- `offer-detail.report.json` / `.html` — `/jobs/:id` (redirigé vers `/login` en anonyme)

Open the `.html` files directly in a browser for the full audit (incl.
failing audits, screenshots, and remediation suggestions).

## Rerunning the audits

The exact commands and full methodology live in `docs/ACCESSIBILITY.md`.
TL;DR :

```bash
docker compose up -d
npx lighthouse http://localhost:5173/register \
  --only-categories=accessibility,best-practices,performance \
  --output=json --output=html \
  --output-path=docs/lighthouse/registration \
  --chrome-flags="--headless=new --no-sandbox --disable-gpu"
```

Re-run the same command pattern for `/` and `/jobs/:id`.
