# Scénario de démonstration — Jobryx

> **Durée cible :** 5-7 minutes. Une seule personne au clavier, une
> autre commente. Pas de slide pendant la démo : on reste dans l'app.

## Pré-flight (à faire 15 min avant la soutenance)

- [ ] `docker compose down -v && docker compose up -d --build`
- [ ] Attendre 20 s, ouvrir `http://localhost:5173` et vérifier le dashboard peuplé
- [ ] Si le réseau Epitech bloque WeLoveDevs : `export WELOVEDEVS_OFFLINE=true` dans `.env`, relancer le backend
- [ ] Brancher la sortie HDMI sur la TV de gauche (la plus visible), zoom navigateur **125 %** minimum
- [ ] Fermer toutes les autres apps (notifications Slack/Discord coupées)
- [ ] Avoir 2 onglets prêts : `/` (landing) et `/admin` (avec admin déjà loggué dans un autre profil Chrome)

## Scénario — 3 actes

### Acte 1 — Le problème (30 s)

Pas de slide. Une phrase d'ouverture face au public :

> « Vous cherchez un stage. Vous ouvrez 18 onglets, vous voyez 6 fois
> la même offre, et la moitié des annonces ne disent même pas le
> salaire. Jobryx résout ça en une seule page. »

→ Ouvrir `http://localhost:5173`.

### Acte 2 — Le cas d'usage "waouh" (3 min)

**Persona :** Léa, étudiante Epitech, cherche un stage React à Paris.

1. **(0:00 – 0:20) Recherche en langage naturel**
   - Cliquer sur le chatbot flottant.
   - Taper : `je cherche un stage react à paris`
   - **Effet recherché :** 3 offres apparaissent en < 2 s. Pointer du
     doigt l'écran : « pas de filtres à cliquer, c'est du français. »

2. **(0:20 – 0:50) Upload du CV**
   - Aller sur `/profile`.
   - Drag-and-drop d'un CV PDF préparé (`samples/cv-demo.pdf`).
   - **Effet recherché :** les compétences extraites apparaissent en
     badges (React, TypeScript, Node.js, etc.). Commenter : « C'est
     fait localement, sans appel à OpenAI. »

3. **(0:50 – 1:30) Le match dynamique**
   - Retour sur `/dashboard`.
   - **Effet recherché :** les offres sont maintenant classées par
     `match_score`. Cliquer sur une offre à 90 %.
   - Sur la page détail, pointer le badge `Match 90%` et la liste
     des skills qui matchent (intersection visible).

4. **(1:30 – 2:30) Ingestion live**
   - Aller sur `/admin` (admin déjà loggué).
   - Cliquer sur « Lancer l'ingestion WeLoveDevs ».
   - **Effet recherché :** la progress bar défile, le compteur
     passe de 20 à 25 offres. Commenter : « C'est notre partenariat
     WeLoveDevs, en direct. Si on était hors réseau, on aurait un
     mode offline qui rejoue un snapshot. »

5. **(2:30 – 3:00) Recherche avancée**
   - Filtres : `Contrat = STAGE`, `Localisation contient "Paris"`.
   - **Effet recherché :** la liste se met à jour, distribution
     stats à droite (skills, salaires).

### Acte 3 — La technique en 90 s

Une fenêtre à droite (split screen ou tab) : ouvrir `docs/ARCHITECTURE.md`
sur le diagramme ADR-001. Trois choses à dire :

1. **Pourquoi Postgres + Prisma.** Show ADR-002.
2. **Pourquoi RAKE local et pas un LLM.** Show ADR-004.
3. **Pourquoi self-hosted CI.** Show `.github/workflows/ci.yml` ligne 13.

## Plan B — si la démo casse

| Symptôme | Action |
|---|---|
| Dashboard vide après `docker compose up` | `docker compose exec backend node dist/seed.js` |
| Ingestion qui échoue (réseau bloqué) | Activer `WELOVEDEVS_OFFLINE=true`, relancer backend |
| Chatbot ne répond pas | Vérifier que `/api/v1/chat` répond en `curl`, sinon redémarrer le backend |
| Frontend qui ne build pas | Ouvrir `http://localhost:3000/health` pour montrer que le backend tourne au moins |

## Plan C — démo distante

Si la salle n'a pas de réseau exploitable :

```bash
# Sur le poste de démo, exposer en tunnel public (téléphone en partage
# de connexion 4G suffit).
ngrok http 5173
```

Donner l'URL au présentateur, qui demande à une personne du public de
se connecter depuis son téléphone (effet "waouh" garanti car ils
voient la même chose en temps réel).

## Conclusion à dire face au jury (30 s)

> « Une seule commande pour démarrer la stack, une donnée réelle
> partenaire, une logique de matching 100 % locale (pas d'appel
> externe), et un mode offline pour la démo. Ce qu'on présente est
> ce que n'importe qui peut lancer chez lui en deux commandes. »
