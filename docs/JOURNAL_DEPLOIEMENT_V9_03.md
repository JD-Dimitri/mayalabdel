# Journal de déploiement V9-03 et V9-04 — 14/12/2026

**Résultat : EN LIGNE.** Branche `gestion-recoltes-codes-2026-12-04`. Déploiements incrémentaux autorisés par Dimitri (14/12/2026).

| | V9-03 | V9-04 |
|---|---|---|
| Commit déployé | `efdea4f` | `df48b53` |
| BUILD_ID avant | `T6DgPuFuIcbD9ZIoh1D8p` | `qSQW3UX9BDJf-ZIEUVSQo` |
| BUILD_ID après | `qSQW3UX9BDJf-ZIEUVSQo` | `VaNTrgRI2J5tP8PVIvDNz` |
| Redémarrage Passenger | 22:03:53 | 22:18:22 |
| Fichiers installés | 10 | 20 |
| Tests automatisés | 176/176 | 178/178 |
| Recette navigateur (build de production local, données fictives) | 23/23 | 33/33 |

## 1. V9-03 — Gestion → Suivi de production

- **Sources de vérité** : la Gestion pour les bocaux produits ; le Suivi de production pour les mouvements commerciaux. La saisie manuelle des quantités est supprimée.
- **Identifiant stable** : la ligne de récolte de la Gestion (conservée quand la récolte est modifiée) devient un lot du commerce.
- **Composition** : un article (coffret, collection, bocal) se compose de bocaux d'une à quatre lignes. Admin saisit la composition ; rien n'est déduit. Un bocal n'est jamais assimilé à un coffret.
- **Alimentation** : seules les fiches publiées sont commercialisables. La synchronisation est automatique à la consultation, ou manuelle. Elle est idempotente, transactionnelle et journalisée ; une exécution interrompue est reprise.
- **Contrôle** : la Gestion refuse toute baisse ou suppression sous les bocaux déjà engagés (réservés, vendus, expédiés, perdus, en quarantaine).
- **Réconciliation** : un écart entre JSON et SQLite devient une anomalie visible d'Admin. Aucun article n'est corrigé en silence.
- **Correctif trouvé en relecture** : la création d'un article utilisait la dernière synchronisation. Elle relit maintenant la Gestion avant d'engager des bocaux, et refuse si le fichier est illisible.
- **Verrou** : le mot de passe ne suffit plus. Huit conditions sont contrôlées par le serveur (tableau ci-dessous).
- **Base** : schéma 2 → 3 (tables ajoutées, aucune suppression), après copie `VACUUM INTO` vérifiée.

### Conditions d'ouverture des transactions, état en production

| Condition | État | Ce qu'il manque |
|---|---|---|
| Synchronisation de moins de 24 h | ✅ | — |
| Aucune anomalie | ✅ | — |
| Articles issus de la Gestion | ✗ | Gestion vide depuis la remise à zéro faite par Admin le 12/12 : saisir et publier une récolte, puis créer les articles |
| Bocaux engagés ≤ produits | ✅ | — |
| Invariants du stock | ✅ | — |
| Configuration bancaire active | ✗ | coordonnées réelles, à saisir par Admin |
| Conditions commerciales validées | ✗ | prix, pays, délais, à valider par Admin |
| Comptes individuels et double authentification | ✗ | lot en cours |

**Recommandation : ne pas ouvrir les transactions.**

## 2. V9-04 — Fiche client et audit technique

- **Ruches-troncs (§022)** : image authentique en en-tête, proportions d'origine. Vidéo authentique réduite de 91 Mo à 5,7 Mo, téléchargée seulement si le client la lance, avec commandes. Le WebP demandé est produit à partir du JPEG d'origine. Les originaux restent hors de Git.
- **Sommaire « Vos miels » (§021)**, six langues : une fiche à la fois ; la carte unique suit le miel choisi. Un code produit n'ouvre toujours que son propre miel (vérifié : l'autre miel n'est pas transmis).
- **Sécurité** : après une réinitialisation, l'identifiant et le mot de passe Admin étaient placés 90 s dans un cookie lisible par JavaScript (simple base64). Supprimé.
- **eslint** : 11 erreurs → 0. Les 41 avertissements restants sont des balises `<img>` et des redirections volontaires.
- **Test SMS** : il supposait `NODE_ENV` libre, alors que le lanceur Node de cPanel impose `production`. Le test est corrigé ; le comportement du site était bon.

## 3. Procédure

1. Paquet LF issu de Git, empreinte contrôlée à l'arrivée.
2. Sauvegardes : fichiers et `.next` (`~/backups/maya-front-next_AVANT_V9-0x_*.tar.gz`), base commerciale (`~/backups/commerce/`). `sha256sum -c` et `integrity_check` OK.
3. Simulation `rsync` relue, sans `--delete`.
4. **Nouveau — essai isolé sur le serveur** : copie réelle des `node_modules` (`cp -a`, jamais `-L`, qui casse `.bin`), copie des données pour V9-03, build et suite de tests. La production n'est touchée que si tout réussit. Le dossier d'essai est ensuite supprimé.
5. Installation, fichiers protégés identiques avant et après, build, redémarrage.

## 4. Contrôles en ligne

- Pages publiques : 200 dans les six langues. Espace client et accès Eurofins : 200.
- Admin sans session : renvoi vers la connexion. API : 401 ou 403. Aperçu client sans session Admin : 403.
- `commerce.sqlite`, données JSON et `.env.local` : 404 ou 403. HTTP → HTTPS : 308.
- Médias : image et vidéo 200, lecture partielle 206.
- **Reste à faire** : recette authentifiée en ligne et contrôle visuel par Dimitri.

## 5. Retour arrière

`.next` précédent : `~/deployments/V9-0x/next_avant`. Sources : sauvegarde de la version, sans `data/`, `private/` ni `.env*`. Puis `touch tmp/restart.txt`. **Attention (corrigé avec V9-05)** : le code refuse une base plus récente que lui. Revenir à V9-02 exige donc aussi de restaurer la copie SQLite prise avant V9-03 (`~/backups/commerce/`).

---

## English summary

- **Live:** V9-03 (`efdea4f`) then V9-04 (`df48b53`).
- **V9-03:** Gestion harvest lines feed commercial lots (idempotent, transactional, logged). Items are composed of jars, as configured by Admin. Gestion refuses any decrease below committed jars. Opening sales needs eight server-checked conditions, not just the password.
- **V9-04:** authentic log-hive picture and on-demand video, "Your honeys" summary with a single map, Admin password no longer placed in a cookie after a reset, 11 eslint errors fixed.
- **Checks:** 176/176 and 178/178 tests; browser runs 23/23 and 33/33; isolated trial build on the server before touching production.
- **Sales stay locked:** no harvest in production since the owner's reset on 12 Dec, no real bank details, terms not validated, individual accounts not delivered yet.
