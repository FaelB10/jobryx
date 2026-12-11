# Démo hors-réseau — stratégie stack 100 % locale

## Problème

Le réseau Epitech filtre certains domaines (notamment les APIs externes
non whitelistées) et l'accès Internet peut être instable en salle. La
démo ne doit dépendre d'aucune ressource extérieure pendant les 10
minutes de présentation.

## Stratégie

Tout tourne en local sur le poste de démo, dans Docker Compose :

```
                        ┌─────────────────────────┐
                        │   Poste de démo (local) │
                        │                         │
                        │  ┌────────┐  ┌───────┐  │
   Public  ───────────► │  │Nginx + │  │Postgres│  │
   (HDMI vers TV)       │  │ React  │◄─┤ 16     │  │
                        │  └───┬────┘  └───┬───┘  │
                        │      │           │      │
                        │      ▼           │      │
                        │  ┌─────────┐     │      │
                        │  │ Express │◄────┘      │
                        │  │ + Prisma│            │
                        │  └─────────┘            │
                        │                         │
                        └─────────────────────────┘

                  ✘ aucune connexion sortante requise
```

## Composants offline

| Composant | Source de données locale | Bascule |
|---|---|---|
| **Dashboard offres** | Postgres seedé (20 offres dans `backend/src/seed.ts`) | Toujours actif |
| **Ingestion WeLoveDevs** | `backend/fixtures/welovedevs-snapshot.json` (5 offres) | `WELOVEDEVS_OFFLINE=true` |
| **Chatbot / recherche** | Postgres local + algorithmes Node | Toujours actif |
| **Extraction skills CV** | Dictionnaire local `backend/src/utils/skills.ts` | Toujours actif |
| **Match score** | Calculé en mémoire | Toujours actif |

## Procédure pré-démo (à faire la veille)

```bash
# 1. Pull le repo
git clone <repo> && cd JobAgr

# 2. Configurer l'env pour la démo
cp .env.example .env
sed -i.bak 's/WELOVEDEVS_OFFLINE=.*/WELOVEDEVS_OFFLINE=true/' .env

# 3. Démarrer la stack — un seul docker compose suffit
docker compose up -d --build

# 4. Vérifier que tout est OK
curl -s http://localhost:3000/health
curl -s http://localhost:5173 -o /dev/null -w "%{http_code}\n"   # → 200
docker compose exec backend node -e "new (require('@prisma/client').PrismaClient)().offer.count().then(c=>console.log('offers:',c))"
# → offers: 20

# 5. Couper le wifi du poste et refaire les 3 commandes ci-dessus
#    pour valider l'isolation réseau.
```

## Procédure jour J

1. **30 min avant** : poste branché, `docker compose ps` doit afficher 3 services up.
2. **10 min avant** : ouvrir `http://localhost:5173` et `http://localhost:5173/admin` dans deux fenêtres séparées.
3. **5 min avant** : couper le wifi du poste de démo (force le mode offline pendant la démo).
4. **Pendant la démo** : suivre `docs/DEMO.md`.

## Mode dégradé — réseau partiellement disponible

Si le wifi de la salle laisse passer du DNS et HTTPS mais bloque
l'API WeLoveDevs spécifiquement :

```bash
# Vérifier l'accessibilité depuis le poste
curl -sI -m 5 https://epi-api.welovedevs.com/v1 || echo "API non joignable"

# Si bloquée, activer le snapshot offline sans redémarrer toute la stack
docker compose exec backend sh -c 'WELOVEDEVS_OFFLINE=true npx prisma migrate deploy && pkill node'
docker compose restart backend
```

## Backup ultime — démo distante

Si rien ne marche en local (poste qui crash, projecteur HS), on
expose le poste via un tunnel public et on demande à une personne
du public de se connecter depuis son téléphone :

```bash
# Avec ngrok (compte gratuit suffit)
ngrok http 5173

# OU avec cloudflared (zéro inscription)
cloudflared tunnel --url http://localhost:5173
```

→ URL générée, partage de connexion 4G personnelle, le public devient
acteur de la démo.

## Validation de la stratégie

Cette stratégie est testée en CI : la pipeline GitHub Actions
fait tourner les tests avec `WELOVEDEVS_API_KEY=test_key` mais ne
fait jamais d'appel HTTP sortant (`backend/tests/ingestion.offline.test.ts`).
Si le test passe, la démo hors-ligne est garantie de tourner.
