# Journal de déploiement V9-05 et V9-06 — 14/12/2026

**Résultat : EN LIGNE, espaces individuels fermés au public.**

| | V9-05 | V9-06 |
|---|---|---|
| Commit | `9082e2d` | `9059e30` |
| BUILD_ID | `DBmHljbDdxmfLUIzANqxU` | `NxGNyzyupM5OUT96OVYz9` |
| Redémarrage | 22:41:03 | 22:50:39 |
| Tests (local et essai isolé sur le serveur) | 189/189 | 191/191 |
| Recette navigateur locale | 34/34 | 30/30 (parcours de la fiche de test) |

## V9-05 — Comptes individuels (§035-§038, §071-§073, §077-§078)

- **Parcours** : Admin invite depuis une fiche existante ; la personne choisit son mot de passe avec un lien à usage unique (72 h) ; chaque connexion demande le mot de passe puis un code `XXXX-XXXX-XXXX-XXXX` reçu par e-mail (10 minutes, cinq essais, cinq envois par heure).
- **Secrets** : mots de passe en scrypt ; liens, codes et sessions conservés sous forme d'empreintes. Le jeton du lien est placé après « # », donc absent des journaux du serveur.
- **Sessions** : plusieurs en parallèle, 30 minutes d'inactivité, 12 heures au plus, révocables. Changer de langue ne déconnecte pas.
- **Espaces** : `/acces-collaborateur` (collaborateurs et partenaires) et `/acces-espace-client`, six langues. Chacun ne voit que son portefeuille ; un client n'agit que pour lui-même.
- **Fermés par défaut** : pages et API répondent 404 tant qu'Admin ne les ouvre pas (mot de passe redemandé, messagerie configurée exigée).
- **Base** : schéma 3 → 4, ajouts seulement, copie SQLite vérifiée avant.
- **Limites** : l'e-mail n'est pas un facteur fort indépendant. SMS, passkeys et connexion renforcée d'Admin (§074-§076) restent à livrer ; la condition « comptes » du verrou commercial reste donc non remplie.

## V9-06 — Deux défauts trouvés en préparant la fiche de test

- Une variété saisie par son nom n'était pas reliée à l'identifiant de la Gestion : pré-réservation impossible à convertir, prévisions fausses. Corrigé, y compris pour les anciennes saisies.
- La saisie manuelle d'un taux était enregistrée, mais affichait « Erreur interne ». Corrigé.

## Incident de déploiement

Premier essai V9-05 arrêté avant toute modification de la production : la copie d'essai excluait les vidéos, donc un test ne trouvait pas celle des ruches-troncs. Copie corrigée, test inchangé.

## Retour arrière

Le code refuse une base plus récente que lui. Revenir avant V9-05 exige de restaurer aussi la copie SQLite prise juste avant (`~/backups/commerce/`), en plus de `next_avant` et des sources.

## Reste à faire

Recette authentifiée en ligne, réception réelle des e-mails, validation visuelle par Dimitri.

---

## English summary

- **V9-05 (live, spaces closed):** individual accounts for associates, partners and clients; password plus one-time e-mail code; independent revocable sessions; isolated portfolios; six languages. Pages return 404 until Admin opens them.
- **V9-06 (live):** varieties typed by name now match Gestion identifiers; manual exchange rates no longer show a false error.
- **Pending:** strong Admin authentication, SMS, passkeys. Sales stay locked.
