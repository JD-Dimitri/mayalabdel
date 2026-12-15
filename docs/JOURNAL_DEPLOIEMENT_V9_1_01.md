# Journal de déploiement V9.1-01 — 15/12/2026

**Résultat : EN LIGNE.** Réinitialisation du mot de passe Admin rétablie.

| | V9.1-01 |
|---|---|
| Commit | `b4837ff` (base en ligne : `9059e30`, V9-06) |
| BUILD_ID | `iifrA23B3vPDXll9a1fzV` (précédent : `NxGNyzyupM5OUT96OVYz9`) |
| Redémarrage | 21:43:19 |
| Tests | 196/196 en local ; 5/5 (nouveau fichier) sur le serveur |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V9101_fichiers_20261215-214147.tar.gz` (SHA-256 contrôlé, 600) + `~/deployments/V9101/next_avant` |

## Diagnostic (§016)

- Message « Envoi indisponible pour le moment. » : la route exigeait `ADMIN_EMAIL`, **absente** du `.env.local` de production.
- La messagerie, elle, fonctionnait : Gmail SMTP (465, TLS) a envoyé les correspondances, encore le 12/12.
- Le compte d'envoi `SMTP_USER` est l'adresse du compte Admin. Aucune autre cause trouvée (URL de base HTTPS correcte).

## Correctif

- L'adresse du compte est `ADMIN_EMAIL`, sinon `SMTP_USER` ; la comparaison ignore la casse et les espaces. `.env.local` n'a pas été modifié.
- Jeton : seule son empreinte SHA-256 est enregistrée (fichier en 600). Un nouveau jeton invalide le précédent. L'usage unique tient entre plusieurs processus Passenger (fichier renommé avant vérification). Un mauvais jeton ne détruit pas le bon.
- Confirmation : 10 essais par heure et par adresse IP. **Toutes les sessions Admin sont fermées** après le changement.
- Inchangé : 3 demandes par heure et par IP, réponse identique pour une adresse inconnue, mot de passe jamais transmis par e-mail ni par cookie, lien valable 1 heure.

## Contrôles en ligne

- `/`, `/admin/login`, `/admin/forgot-password` : 200.
- Adresse inconnue : `{"ok":true}` (pas d'énumération).
- Jeton invalide : 400 « Lien invalide ou expiré ».
- **Envoi contrôlé vers l'adresse Admin à 21:43 : accepté par Gmail, jeton stocké en empreinte.**
- `.env.local` et `server.js` : empreintes identiques avant et après.

## Reste à faire

- ✅ **Réception confirmée par Dimitri** le 15/12/2026 (message « Réinitialisation du mot de passe — Maya l'abdel® » reçu sur la boîte Admin).
- SPF/DKIM/DMARC : envoi par Gmail authentifié ; audit du domaine prévu avec l'internationalisation des e-mails.

## Retour arrière

Restaurer les fichiers de la sauvegarde ci-dessus, `next_avant` vers `.next`, puis `touch tmp/restart.txt`. Aucune donnée ni base modifiée.

---

# V9.1-02 — Espace client : textes restés en français (15/12/2026, 21:56)

| | V9.1-02 |
|---|---|
| Commit | `21bf8af` |
| BUILD_ID | `XjpKNJ3-I-CfNyfdZL-xy` |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V9102_20261215-215507.tar.gz` (moteur + `data/traductions-contenu.json`) |

- **Cause** : « Bienvenue dans votre espace privé ! … millésime 2026 » et le bloc « Découverte du miel d'abeille noire » sont des **contenus saisis dans la Gestion**, en français seulement. Le site n'affiche que des traductions rédigées (décision du 11/12) : aucune n'existait pour ces 3 textes. Le bouton vidéo, lui, est un texte fixe déjà traduit.
- **Correctif** : 15 traductions rédigées (EN, AR, ZH, JA, KO) enregistrées comme corrections sur le serveur, avec le vocabulaire du site (« 年份 », « ヴィンテージ », « 빈티지 », « سنة الإنتاج »). Le chinois reprend le texte fourni par Dimitri.
- **Millésime non figé** : une traduction rédigée suit désormais les nombres du texte français. Si Abdel écrit « millésime 2027 », les six langues affichent 2027 sans nouvelle saisie. Aucune substitution si le texte change autrement.
- **Audit** : tous les dictionnaires fixes en six langues sont complets dans le code en ligne. Dans l'espace client en production, plus aucun texte dynamique sans traduction (0 sur 3).
- **À noter pour Abdel** : le texte source contient « a votre » (sans accent) et « millesime » (sans accent) dans le bloc ; à corriger dans la Gestion s'il le souhaite (les traductions devront alors être réenregistrées).

# V9.1-04a — Gestion : deux boutons de captage (15/12/2026, 21:59)

| | V9.1-04a |
|---|---|
| Commit | `f837ced` |
| BUILD_ID | `KVLbaSLkWnfZq4dYntpZn` |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V9104a_20261215-215830.tar.gz` + `next_avant` |

- **Captage sur place** : « Capter le point GPS sur le lieu de récolte ». Le téléphone demande l'autorisation, donne sa position actuelle (haute précision, jamais une position en cache) et sa précision en mètres. Le point s'affiche, la carte se recentre, relief et climat se remplissent comme avant. Une précision au-delà de 50 m est signalée. Refus, GPS coupé et délai dépassé sont expliqués. Le double clic est ignoré.
- **Captage hors lieu de récolte** : « Ajouter un point hors lieu de récolte ». Il active le captage sur carte et place le curseur dans la recherche (adresse, lieu-dit, coordonnées). La position du téléphone n'est pas utilisée.
- L'ancien petit bouton « Ma position » est remplacé par le premier.
- **Reste du lot V9.1-04** : points GPSR des ruches, liste des ruches, rattachement aux récoltes, historique. **Essai terrain sur téléphone à faire** (non simulable ici).

# V9.1-04b — Ruches GPSR (15/12/2026, 22:17)

| | V9.1-04b |
|---|---|
| Commit | `e4e6094` |
| BUILD_ID | `ucTcM9leodlstRbtSh6eu` |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V9104b_20261215-221647.tar.gz` (sources Gestion + données Gestion) + `next_avant` |
| Tests | 209/209 local ; 7/7 GPSR sur le serveur ; recette navigateur 23/23 (serveur local isolé, données factices, géolocalisation simulée) |

- **1. Données terrestres** : deux encadrés au-dessus de la carte. « Capter point GPSGM » (sur place) prend la position du téléphone, affiche la précision et déclenche le captage existant (altitude, relief, climat, météo, commune). « Captage hors site » : recherche, clic sur la carte ou coordonnées, sans position du téléphone.
- **Ruches** : sous un point GPSGM enregistré, « Liste des ruches du rucher ». « Capter point GPSR sur place » puis « Valider la ruche », ruche suivante, etc. Identifiants `GPSR-001`… jamais réattribués ni déduits des coordonnées (deux ruches au même point restent distinctes). Colonnes : identifiant, nom, latitude, longitude, précision, captage, état, récoltes. Actions : voir sur la carte, modifier, recapter, historique, supprimer.
- **Déplacement** : même identifiant, ancienne position conservée (historique). Le GPSGM n'est jamais déplacé par une ruche.
- **Carte unique** : repères verts GPSR, repères dorés GPSGM.
- **Récoltes (onglet 2, section 3)** : ruches visitées et récoltées par cases à cocher ; une ruche récoltée compte comme visitée ; les nombres peuvent être reportés dans « Ruches visitées / productives ». Les récoltes sans ruches restent valables. Aucune quantité par ruche n'est inventée.
- **Suppression** : refusée si une récolte cite la ruche (passer à l'état « retirée ») ; un rucher qui a des ruches ne peut pas être supprimé.
- **Confidentialité** : coordonnées GPSR dans la vue Admin seulement ; test : aucune trace dans la réponse client.
- **Reste** : essai terrain réel sur téléphone par Abdel (précision réelle, autorisation du navigateur) ; brouillon local hors réseau non livré (non annoncé).

# V9.2-01 — Collaboration privée (15/12/2026, 22:35)

| | V9.2-01 |
|---|---|
| Commit | `a6a5def` |
| BUILD_ID | `ggqDco7r2OfN0IdxQVe81` |
| Sauvegarde | `~/backups/maya-front-next_AVANT_V9201_20261215-223351.tar.gz` (18 fichiers existants) + `next_avant` |
| Tests | 213/213 local ; 37/37 sur le serveur (portail, comptes, menu) ; recette navigateur 24/24 (serveur local isolé, données factices) |

- **Menu** : ACCÈS PRIVÉ devient un sous-menu, avec Correspondance privée (inchangée) et Collaboration privée (six langues, PC et mobile).
- **Portail `/collaboration-privee`** : titre « COLLABORATION PRIVÉE », sous-titre « Sélectionnez votre espace confidentiel. », encadrés COLLABORATEUR et PARTENAIRE (côte à côte sur PC, empilés sur mobile, sans débordement à 360 px, arabe en RTL). Page non indexée, sans aucune donnée privée.
- **Connexions séparées** : `/acces-collaborateur` et `/acces-partenaire` (travail V9-07 livré). La page utilisée doit correspondre au rôle réel du compte, vérifié par le serveur ; un partenaire ne peut pas entrer par la page collaborateur, et inversement. Le lien « Retour » des espaces mène au portail.
- **Admin** : après connexion, la page de connexion est remplacée dans l'historique ; un Admin déjà connecté qui ouvre `/admin/login` est renvoyé vers sa destination (sauf `reset=1`).
- **Point connu (préexistant)** : à la première arrivée par le menu, la mise en forme apparaît après environ 0,3 s ; la page Correspondance privée existante a le même comportement.

# V9.2-02 — Authentification obligatoire (16/12/2026) — COMMITÉ, NON DÉPLOYÉ

| | V9.2-02 |
|---|---|
| Commit | `64526db` |
| Mise en ligne | **non** : à faire avec Dimitri présent (essai réel de réception du code Admin, essai du secours SSH) |
| Tests | 230/230 ; eslint 0 erreur ; build local réussi ; recette navigateur à faire |

Contenu et reprise : voir `docs/PASSATION_V9_2_2026-12-16.md`.

---

## English summary

- **Cause:** the reset route required `ADMIN_EMAIL`, which was missing in production; SMTP itself was working.
- **Fix (live, BUILD_ID `iifrA23B3vPDXll9a1fzV`):** fall back to the mailbox address `SMTP_USER`; reset token stored as a hash, single use across processes, rate-limited confirmation, all Admin sessions revoked after a password change.
- **Check:** a controlled reset e-mail to the Admin address was accepted by Gmail at 21:43; receipt to be confirmed by the owner.

- **V9.1-02 (live, `XjpKNJ3-I-CfNyfdZL-xy`):** the untranslated welcome text came from Gestion content typed in French only; 15 hand-written translations saved; a saved translation now follows the year in the French text.
- **V9.1-04a (live, `KVLbaSLkWnfZq4dYntpZn`):** two capture buttons in Gestion: on-site phone GPS (high accuracy, accuracy shown) and off-site point (address, coordinates or map, phone position never used). Field test on a phone still pending.
- Receipt of the Admin reset e-mail confirmed by the owner.
- **V9.1-04b (live, `ucTcM9leodlstRbtSh6eu`):** GPSR hives: on-site GPSGM capture, per-hive capture with stable GPSR-001 ids, history of moves, green markers, visited/harvested hives per harvest. Admin-only coordinates. Field test pending.
- **V9.2-01 (live, `ggqDco7r2OfN0IdxQVe81`):** PRIVATE ACCESS submenu (Private Correspondence, Private Collaboration); portal with ASSOCIATE / PARTNER boxes in six languages; separate sign-in pages, role checked server-side; logged-in Admin no longer sees the login page again.
- **V9.2-02 (committed `64526db`, NOT deployed):** mandatory Admin code, shared 4-box input, six-language security email, Admin Security page, product sheets for account holders. Deploy only with Dimitri present.
