# MAYALABDEL — Correctif de sécurité des codes clients

Date : 10 décembre 2026
Version de référence : V5.3
Commit de départ : 565dffc

## F — Fonctionnalités

Sécurisation de la fonction codeSecret().

En production, l'absence de GESTION_CODE_SECRET
et ADMIN_SECRET provoque désormais une erreur explicite.

Le secret fixe de développement ne peut plus être
sélectionné en production.

La priorité des secrets configurés reste inchangée.

Aucune modification des secrets existants,
des données clients ou des fichiers de production.

## TF — Tests fonctionnels

Tests exécutés sous Node.js 26.14.0 :

- Sécurité client : 5/5
- Gestion : 33/33
- Réinitialisation : 1/1
- Surveillance : 2/2
- Authentification : 14/14

Total : 55/55.
Aucun échec, aucun test ignoré ou annulé.

## RF — Réajustements fonctionnels

Ajout de cinq tests permanents de sécurité.

Conservation de la compatibilité des empreintes
cryptographiques lorsque le secret reste inchangé.

Avertissements MODULE_TYPELESS_PACKAGE_JSON
non bloquants. Configuration des modules inchangée.

## BIL — Bilan

Correctif local validé.

La compatibilité sous Node.js 22 reste à confirmer.

Le ZIP V5.3 précédemment transféré doit être actualisé.

Aucun déploiement de ce correctif réalisé à ce stade.

## JP — Journal de projet

- Audit préalable du serveur.
- Sauvegarde de production vérifiée.
- Préparation et transfert du patch V5.3.
- Simulation Rsync sans suppression.
- Identification du secret fixe de secours.
- Correction locale.
- Validation de 55 tests automatisés.

## JPGLOB — Journal de projet global

Jalon de sécurisation des codes clients.

Travaux restants :

- Validation sous Node.js 22.
- Actualisation du patch de livraison.
- Vérification du parcours client sans SMS.
- Vérification de la configuration Eurofins.
- Validation du périmètre de livraison.
- Build et tests en production après autorisation.
- Finalisation des lots fonctionnels restants.
