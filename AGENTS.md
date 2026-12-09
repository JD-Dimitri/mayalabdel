# AGENTS.md — Règles de travail communes (J3DS AI SYNC)

Règles applicables à toute personne ou tout outil qui intervient sur ce dépôt.
Aucune information confidentielle (identifiants, clés, adresses de serveur,
chemins privés, secrets) ne doit figurer dans ce fichier ni ailleurs dans le dépôt.

## 1. Avant d'intervenir

1. Vérifier la branche active et `git status`.
2. Lire `README.md`, `docs/DEPLOIEMENT_O2SWITCH.md` et le dernier bilan de passation : `docs/BILAN_BASCULE_HORS_LIMITE.md` (état de référence, reste à faire, pièges).
3. Considérer les sources **actuellement en production** comme référence principale :
   comparer avec le local et récupérer les corrections absentes avant toute modification.
4. Préserver les modifications locales non commitées ; ne jamais écraser une correction récente.

## 2. Synchronisation incrémentale continue

Après chaque modification fonctionnelle cohérente :

1. Relire `git diff`.
2. Exécuter les contrôles disponibles (lint, build, tests navigateur).
3. Mettre à jour les documents de suivi.
4. Commit explicite, en français, sur une branche de travail autorisée.

Interdits : fusion automatique dans `main`, réécriture de l'historique, force-push,
suppression de branche.

## 3. Publication

- Aucune mention, signature, attribution ou métadonnée désignant un outil d'assistance
  comme auteur ou contributeur (commits, PR, code, documentation), hors attributions légalement requises.
- Auditer les fichiers indexés et les nouveaux commits avant chaque push.
- Ne jamais publier : secrets, identifiants, clés privées, configuration SSH, fichiers `.env*`,
  données clients (`data/`), documents Eurofins privés (`private/`), sauvegardes.
- Les instructions opérationnelles sensibles restent exclusivement en local.

## 4. Déploiement

- Distinguer : push Git, build local, transfert des sources, build serveur,
  redémarrage applicatif, mise en production.
- Ne jamais écraser sur le serveur : `.env.local`, `data/`, `private/`, `public/uploads/`,
  `server.js`, configuration Node.js / Passenger, `node_modules/`.
- Sauvegarde du serveur avant tout transfert ; simulation (`--dry-run`) relue avant l'envoi réel.
- Toute mise en production, tout redémarrage et toute fusion dans `main` exigent
  l'autorisation explicite du propriétaire du projet.

## 5. Qualité

- Six langues : FR, EN, AR (RTL), ZH, JA, KO. Ne pas imposer mécaniquement les retours
  à la ligne français aux autres langues.
- Le mode maintenance doit rester cohérent : une page publique pendant la maintenance se comporte
  comme hors maintenance ; un administrateur authentifié accède à tout le site.
- Ne jamais annoncer un build ou un test réussi sans l'avoir exécuté.
- Documentation livrée : français d'abord, version anglaise disponible.
