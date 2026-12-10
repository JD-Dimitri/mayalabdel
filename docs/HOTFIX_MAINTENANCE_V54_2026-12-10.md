# MAYALABDEL - HOTFIX MAINTENANCE V5.4

Date : 10/12/2026
Branche : gestion-recoltes-codes-2026-12-04

## Fonctionnalites

- Centralisation de la maintenance dans le proxy.
- Suppression du blocage force de Residence
  dans le serveur Passenger de reference.
- Exceptions publiques configurables depuis ADMIN.
- Persistance des exceptions meme en mode OFF.
- Acces ADMIN authentifie preserve par le proxy.
- Validation stricte des routes et des booleens.
- Ecritures atomiques de la configuration.
- Fermeture securisee si configuration invalide.
- Suppression des exceptions accessible sur mobile.
- Refus de deconnexion si la desactivation echoue.

## Tests fonctionnels

95 tests automatises precedemment valides.

13 controles HTTP conformes sur le candidat
intermediaire avec hostname Next.js localhost.

Six langues accessibles.
Residence : HTTP 200 sans redirection.
ADMIN non authentifie : HTTP 307.
API protegee : HTTP 401.

## Reajustements fonctionnels

MAYA-BUG-007 :
La normalisation de 127.0.0.1 en localhost
provoquait une difference entre les origines
des URL de reecriture.

Resolution experimentale :
hostname Next.js localhost et ecoute 127.0.0.1.

Aucune modification de Next.js ou next-intl.
Les URL historiques sont conservees.

## Bilan et limites

Le candidat HTTP precede les dernieres corrections
locales de validation et de persistance.

Restent a effectuer :
- Controle du matcher.
- Actualisation du candidat distant.
- Compilation finale.
- Recette maintenance ON/OFF.
- Recette ADMIN authentifie.
- Verification mobile.
- Sauvegarde de production.
- Deploiement V5.4.
- Recette finale et journaux.

Production actuelle : V5.3.
V5.4 non deployee.

## Journal de projet

Synchronisation incrementale sur la branche
de developpement autorisee.

Preserver les donnees clients, documents prives,
variables environnement, uploads et dependances.

Aucune fusion dans main.
Aucun deploiement par ce commit.
