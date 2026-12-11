# Registre — Réajustement Gestion V5

> Français d'abord ; version anglaise plus bas. Compléments : `REGISTRE_AUTH_CLIENT_V5_1.md`,
> `REGISTRE_REAJUSTEMENT_GESTION_V5_2.md`, `REGISTRE_REAJUSTEMENT_GESTION_V5_3.md`.
> Branche : `gestion-recoltes-codes-2026-12-04` (pas de fusion dans `main`).

## Lots

| Lot | Contenu | Commit | Tests |
|---|---|---|---|
| 1 | Bouton retour unique ; molette, pincement et clavier sur la carte GPSGM ; badge Windy « indisponible » ; Enregistrer / Fermer sous la carte | 43718de | Navigateur lot 1 OK |
| 2 | Modes consultation (noir) / édition et création (blanc) ; titres blancs sur noir ; libellés gras ; champs obligatoires | e63e43c | Navigateur lot 2 OK |
| 3 | Sélection multiple et suppressions contrôlées partout (plan, mot de passe au-delà d'un élément, éléments protégés conservés) | 9954e25 | Unitaires + navigateur lot 3 OK |
| 4 | Envois multiples (fichiers vérifiés par signature, 15 Mo), destinataires séparés par « ; » « , » ou retour à la ligne, raisons des refus SMTP, documents Eurofins complémentaires typés | 51b61fb | Unitaires + navigateur lot 4 OK |
| 5 | Accès client à double vérification e-mail + SMS (V5.1), assistance « ? », correspondance préremplie et suivie, états des codes, boîtes compactes (V5.2), suppression du bouton « Ouvrir l'espace client », liens du tableau de bord (Historique, Paramètres, Espace client) en navigation complète | lot 5 | Unitaires 33/33, authentification 14/14, navigateur 58/58 |

## Demandes du propriétaire pendant le lot 5

- « Supprimer le bouton Ouvrir l'espace client » : retiré de la fenêtre des accès client (Gestion). Le bouton visible sur la capture, placé sous les onglets, provient de la version en ligne : il disparaîtra au déploiement.
- « Historique, Paramètres et Espace client doivent s'ouvrir en cliquant sur la flèche » : les liens du tableau de bord utilisent désormais une navigation complète, comme « Gestion → ». Zone cliquable de 44 px de haut. Vérifié dans le navigateur pour les trois liens.
- « Boîte : taille à diviser par 2 » (Espace confidentiel / mot de passe oublié) : voir V5.2.

## § 49 — Rectification graphique « Endemic Cinnamon Honey » (11/12/2026)

- Le titre « A UNIQUE EXCEPTIONAL HONEY » faisait partie de l'image elle-même. Le propriétaire l'a retiré de l'image, qu'il a fournie corrigée ; elle n'a été ni recréée ni retouchée. Le titre n'était donc pas à rechercher dans le code, le CSS ou les traductions.
- Image : `public/images/endemic-cinammon/Endemic-Cinnamon-Honey-.png`.

  | Version | Dimensions | Taille | SHA-256 (début) | Contenu |
  |---|---|---|---|---|
  | Ancienne | 2560 × 2560 | 1 108 092 o | `5A34BEF737DC4988` | avec le bandeau |
  | Nouvelle | 2560 × 2086 | 988 868 o | `B98B5727C07D033B` | titre « Endemic Cinnamon Honey », pot, fond noir |
- Utilisation : une seule référence, dans `src/app/[locale]/signature-du-terroir/collections-millesimes/page.js`, commune aux six langues. Aucune autre copie dans `public/`. Aucune modification de code n'a été nécessaire.
- Contrôle navigateur sur le build de production local : 18/18.
  - Langues et largeurs : FR, EN, AR, ZH, JA, KO, à 1440, 390 et 320 px.
  - Chaque page renvoie HTTP 200 et la nouvelle image est bien servie (2560 × 2086).
  - Le titre « Cannelle Blanche » (et ses traductions) est centré sous l'image, à 40 px. L'image étant moins haute, il remonte d'environ 50 px sur ordinateur.
  - Aucun débordement horizontal et aucune erreur JavaScript.
- **Au déploiement** : le dossier racine du domaine o2switch peut contenir une ancienne copie de juin, servie avant l'application. Il faut :
  1. y recopier l'image si une copie de même nom existe ;
  2. vérifier avec `curl -sI` la taille servie (988 868 o) ;
  3. vérifier le SHA-256 de l'image servie, en contournant les caches.

## Restant (lots suivants)

- Lot 6 : sommaire « VOS MIELS », carte unique aux points dédoublonnés, « LIEU DE RÉCOLTE ».
- Lot 7 : éditeur par blocs (multilingue selon V5.3).
- § 49 : collections-millésimes — image corrigée intégrée et vérifiée (voir plus haut) ; reste le contrôle après déploiement.
- Lot 8 : contrôle responsive complet (11 largeurs).
- § 53 : audit de sécurité. En particulier, `codeSecret()` doit refuser l'absence de secret en production.
- Déploiement o2switch : avec la double vérification **désactivée**.
  - V5.4.35 (`b40db32` GPSGM et `334746a` image) : préparation faite le 11/12/2026 (étapes 1 à 12, voir `docs/DEPLOIEMENT_V5_4_35_PREPARATION.md`).
  - En attente de l'autorisation du propriétaire (étape 13).
- **Prochaine intervention — lien « Accéder à mon accès privé »** (Espace client, `src/app/[locale]/client/informations-gestion/page.js`).
  - Ébauche locale non commitée : libellé `privateAccess` ajouté en FR, EN, AR, ZH et JA.
  - À faire :
    1. traduction KO ;
    2. lien branché dans la page ;
    3. cible du lien à confirmer ;
    4. tests et contrôle navigateur dans les 6 langues.
  - Volontairement hors du déploiement V5.4.35.
- **Données de test locales** : `data/products.json` contient le produit fictif « Miel de Tamarin des Hauts — TEST » (MLT-0999). Il ne doit être ni commité ni déployé.

---

# Register — Gestion V5 (English)

- Lots 1–4 were committed and pushed (43718de, e63e43c, 9954e25, 51b61fb).
- Lot 5 adds:
  - e-mail + SMS client double verification (off in production until a real SMS provider is chosen and real reception is validated);
  - a discreet "?" help button with a prefilled private-correspondence request, tracked in the admin inbox;
  - code states and the "remove client access" action;
  - compact authentication boxes;
  - removal of the "Ouvrir l'espace client" button;
  - full-navigation dashboard links.
- Tests: unit 33/33, auth 14/14, browser 58/58.
- § 49 (11/12/2026):
  - the owner removed the "A UNIQUE EXCEPTIONAL HONEY" title from the Endemic Cinnamon image itself; the new image is 2560×2086 and was used as supplied, without retouching;
  - it is referenced once and shared by all six languages;
  - verified in 6 languages at 1440, 390 and 320 px (18/18);
  - at deployment, check the o2switch docroot for a stale copy and verify the served size and hash.
- Remaining:
  - honey summary and single map;
  - block editor;
  - collections-millésimes;
  - full responsive pass;
  - security audit;
  - deployment: V5.4.35 (`b40db32` and `334746a`) was prepared on 11/12/2026 and awaits the owner's approval (step 13);
  - next intervention: the client-area "Access my private area" link. The local draft has labels in FR, EN, AR, ZH and JA; KO, the link wiring, the target and tests remain. It is kept out of V5.4.35.
- The fake test product MLT-0999 in the local `data/products.json` must never be committed or deployed.
