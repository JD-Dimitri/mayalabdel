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

## Restant (lots suivants)

- Lot 6 : sommaire « VOS MIELS », carte unique aux points dédoublonnés, « LIEU DE RÉCOLTE ».
- Lot 7 : éditeur par blocs (multilingue selon V5.3).
- § 49 : collections-millésimes.
- Lot 8 : contrôle responsive complet (11 largeurs).
- § 53 : audit de sécurité. En particulier, `codeSecret()` doit refuser l'absence de secret en production.
- Déploiement o2switch : avec la double vérification **désactivée**.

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
- Remaining:
  - honey summary and single map;
  - block editor;
  - collections-millésimes;
  - full responsive pass;
  - security audit;
  - deployment.
