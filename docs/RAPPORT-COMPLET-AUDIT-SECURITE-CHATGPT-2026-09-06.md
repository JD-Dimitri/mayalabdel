# Rapport complet et audit de sécurité — Maya l’Abdel

**Audit du 6 septembre 2026**  
**Dépôt :** `maya-labdel-refonte-v1`  
**Application active :** `frontend/maya-front-next`  
**But :** rapport autonome pour le client, ChatGPT et le prochain développeur.

---

## 1. Résumé exécutif

Le site est fonctionnel et compilable : le build Next.js webpack produit 132/132 pages, TypeScript passe et `npm audit` ne connaît aucune vulnérabilité dans les dépendances de production. Les routes administratives métier contrôlées refusent correctement les visiteurs non connectés. Les PDF Eurofins sont stockés hors du dossier public et servis par des liens HMAC temporaires.

Le projet ne doit cependant pas être considéré comme suffisamment durci avant correction des priorités P0 et P1. Les risques principaux sont logiques et opérationnels : secrets de secours connus, mot de passe placé dans un cookie lisible par JavaScript après réinitialisation, aucun limiteur effectivement branché, codes produit prévisibles et consommables, données personnelles suivies par Git, uploads insuffisamment validés, stockage JSON non transactionnel et absence d’en-têtes HTTP de sécurité.

| Domaine | État | Verdict |
|---|---|---|
| Build webpack | 132/132, exit 0 | Bon |
| TypeScript | exit 0 | Bon |
| Dépendances npm production | 0 vulnérabilité connue | Bon au 06/09/2026 |
| Routes admin | contrôle serveur présent | Bonne base |
| Sessions/reset | défauts critiques | À corriger |
| PDF privés | hors `public`, jeton HMAC 10 min | Bonne base |
| Codes clients | pas de rate limiting, code fiche consommé | Critique |
| Uploads | validation insuffisante | Élevé |
| Persistance | JSON sans verrou/transaction | Élevé |
| En-têtes HTTP | protections principales absentes | Élevé |
| ESLint actif | 13 erreurs, 35 avertissements | Dette |
| Tests métier | presque absents | Insuffisant |

---

## 2. Périmètre et limites

Ont été examinés : frontend Next.js, back-office, API, authentification, reset, e-mails, traduction, CMS produit, notes, codes Eurofins, PDF, uploads, fichiers JSON, configuration, état Git et squelette Symfony. Des GET passifs ont aussi été effectués sur `https://www.mayalabdel.com`.

Contrôles exécutés : lecture statique, inventaire des routes et données, contrôle des **noms** de variables sans afficher leurs valeurs, recherche des opérations sensibles, `npm audit`, TypeScript, ESLint, build webpack et accès HTTP non authentifiés.

Limites : aucun brute force, spam, effacement, test de charge ou intrusion agressive ; aucun secret de production lu ; aucune inspection du serveur o2switch, de ses permissions ou sauvegardes ; aucun envoi SMTP réel en production. Cet audit est une revue technique sérieuse, pas une garantie d’absence de vulnérabilité.

---

## 3. Architecture et état fonctionnel

### Application principale

- Next.js 16.2.7, React 19.2.4, App Router.
- Six langues : FR, EN, AR, ZH, JA, KO via `next-intl`.
- Back-office sous `/admin` et interface privée de correspondance.
- API dans `src/app/api`.
- Données dans des JSON sous `data/`.
- PDF confidentiels dans `private/eurofins-docs/`.
- Images produit publiques dans `public/uploads/products/`.
- E-mails envoyés par Nodemailer.
- Déploiement Node.js o2switch ; build webpack limité à un worker.

### Backend Symfony

Un squelette Symfony 8.1 existe dans `backend/maya-back-symfony`, surtout avec une route de contact. Aucun usage de `SYMFONY_API_URL` n’a été trouvé dans le frontend actif : le contact passe actuellement par Next.js. Il faut décider si Symfony devient un backend réel ou s’il doit être archivé pour ne pas maintenir deux surfaces inutiles.

### Fonctions présentes

- site éditorial international et mode maintenance ;
- login admin, reset de mot de passe, correspondance et réponse traduite ;
- gestion de fiches miel et analyses biologiques structurées ;
- notes internes persistantes ;
- génération, affichage et envoi des codes d’accès ;
- modale de lecture ;
- réinitialisation/suppression globales avec confirmation ;
- uploads de PDF/images ;
- accès Eurofins en deux étapes et liens PDF signés.

### Données locales au moment de l’audit

- 3 fiches produit, dont une fiche fictive de test ;
- 58 paires de codes ;
- 2 notes administratives ;
- 15 PDF privés ;
- 1 image publique téléversée d’environ 7,7 Mo.

Les éléments fictifs doivent être retirés de toute livraison de production de façon contrôlée, sans supprimer les rapports Eurofins authentiques.

### Réinitialisation du mot de passe

Dans `.env.local`, `ADMIN_EMAIL` et `SMTP_*` sont absents. La route peut quand même retourner `{ok:true}` : aucun lien n’est reçu localement. La production n’a pas été testée par envoi réel.

---

## 4. Bonnes pratiques déjà présentes

1. Les routes administratives métier inspectées vérifient la session côté serveur.
2. Le cookie de session est `httpOnly`, `sameSite=lax` et `secure` en production.
3. Session HMAC avec expiration glissante de 30 minutes.
4. Usage de `timingSafeEqual` dans la bibliothèque Node principale.
5. PDF confidentiels hors de `public/`.
6. Noms PDF remplacés par UUID et `basename` à la lecture.
7. Liens PDF HMAC limités à 10 minutes et `Cache-Control: no-store`.
8. Codes document issus de `randomBytes` avec alphabet non ambigu.
9. Actions globales protégées par phrase et contrôle des décomptes.
10. Notes internes séparées des fiches publiques.
11. Contenus échappés avant insertion dans les e-mails HTML.
12. Envois multi-destinataires séparés pour préserver les adresses.
13. Aucune vulnérabilité npm de production connue au jour du contrôle.
14. En production, `/admin/gestion` redirige sans session, l’API produits répond 401 et l’API PDF refuse une requête sans jeton.

---

## 5. Audit de sécurité détaillé

### SEC-01 — Secrets de secours codés en dur

**Critique — P0.** `admin-auth.js` et `eurofinsDocs.js` utilisent des clés fixes si les variables attendues manquent. Une production mal configurée rendrait les signatures de session ou de PDF forgeables.

**Action :** supprimer les fallbacks en production, refuser le démarrage si un secret manque/est faible/est un exemple, employer deux secrets distincts d’au moins 32 octets.

### SEC-02 — Mot de passe dans un cookie JavaScript

**Critique — P0.** Après reset, `identifiant|mot_de_passe` est encodé en Base64 dans `maya-reset-prefill` avec `httpOnly:false`. Base64 ne chiffre rien ; un script de la page peut lire le mot de passe.

**Action :** supprimer ce cookie et tout préremplissage du mot de passe. Rediriger avec un indicateur de succès non sensible et révoquer les anciennes sessions.

### SEC-03 — Aucun rate limiting réellement branché

**Critique — P0.** `src/lib/rateLimit.js` existe mais n’est importé nulle part. Login, reset, validation des deux codes et contact restent non limités. Le délai de 800 ms du login ne suffit pas.

**Action :** limites par IP et, selon le cas, par compte/code ; réponse 429 + `Retry-After`. En multi-instance, stockage partagé plutôt que mémoire locale.

### SEC-04 — Code produit énumérable et consommable

**Critique — P0.** Le format séquentiel `NN-NNN/NNN` est prévisible. Une validation réussie marque le code fiche utilisé et interdit toute relecture. Un attaquant peut donc énumérer puis brûler des codes légitimes.

**Action :** rendre le code produit relisible, enregistrer seulement `firstUsedAt`, limiter fortement les essais et uniformiser le temps de réponse. Garder séparée la politique du code document.

### SEC-05 — Données sensibles suivies ou non ignorées par Git

**Élevé — P0/P1.** `data/` contient ou a contenu hash admin, clients/prospects, e-mails, téléphone, messages, jetons et codes. `sent-emails.log` est suivi. Les nouveaux JSON métier ne sont pas ignorés. L’historique peut conserver les données supprimées ensuite.

**Action :** sauvegarde hors dépôt, `.gitignore` précis, fichiers `.example` anonymisés, audit de l’historique et rotation des secrets/codes si le dépôt a été partagé. Définir une rétention RGPD des correspondances.

### SEC-06 — Uploads insuffisamment validés

**Élevé — P1.** Le fichier entier est chargé en mémoire sans plafond. Un document est renommé `.pdf` sans contrôle MIME ou signature `%PDF-`. Une image conserve n’importe quelle extension et est écrite sous `public/`.

**Action :** limite de taille, liste blanche MIME/extensions, octets magiques, décodage/réencodage des images, refus de SVG/HTML, quotas et nettoyage des orphelins.

### SEC-07 — Hash de mot de passe trop rapide

**Élevé — P1.** Le mot de passe est stocké par HMAC-SHA256 déterministe, sans sel individuel. Cette fonction n’est pas conçue pour ralentir une attaque hors ligne.

**Action :** Argon2id, scrypt ou bcrypt avec paramètres adaptés ; un secret serveur peut rester un pepper, pas remplacer le hash spécialisé.

### SEC-08 — Reset incomplet

**Élevé — P1.** Faux succès si configuration absente, aucune limite, un fichier global écrasé par la demande suivante, comparaison simple du jeton, sessions non révoquées et minimum limité à 8 caractères.

**Action :** erreur serveur générique si SMTP est mal configuré, succès silencieux uniquement pour adresse inconnue, jeton stocké hashé, essais limités, règle de mot de passe et version de session révoquée au reset.

### SEC-09 — Pas de 2FA

**Élevé — P1.** Un seul mot de passe protège données, envois et suppressions globales.

**Action :** activer une 2FA seulement après preuve SMTP en production : code HMAC, 10 minutes, limite d’essais, défi détruit, aucun login si l’envoi échoue.

### SEC-10 — En-têtes HTTP absents

**Élevé — P1.** Les pages publiques contrôlées ne renvoient pas CSP, HSTS, nosniff, anti-framing, Referrer-Policy ou Permissions-Policy.

**Action :** ajouter les en-têtes dans Next.js/Apache. Déployer d’abord CSP en mode rapport ; n’activer HSTS qu’après validation HTTPS complète.

### SEC-11 — CSRF seulement implicite

**Moyen — P1/P2.** `SameSite=Lax` protège de nombreux POST intersites, mais les routes mutantes ne vérifient ni Origin/Referer ni jeton CSRF.

**Action :** contrôle d’origine sur mutations admin, jeton CSRF sur opérations critiques, tout en conservant SameSite et confirmations.

### SEC-12 — JSON sans transaction

**Élevé — P1.** Lecture-modification-réécriture intégrale sans verrou ni renommage atomique : deux requêtes peuvent perdre ou corrompre des données.

**Action :** verrou + fichier temporaire + renommage atomique à court terme ; SQLite/PostgreSQL avec transactions et contraintes à moyen terme.

### SEC-13 — Unicité des codes non garantie

**Moyen — P2.** Deux produits ayant le même préfixe peuvent créer le même code produit. Les collisions des codes aléatoires ne sont pas vérifiées.

**Action :** contraintes d’unicité globale et régénération en cas de collision.

### SEC-14 — Accès PDF irrécupérable après 10 minutes

**Moyen, disponibilité — P2.** Le code document est consommé avant de créer des liens de 10 minutes. Après expiration, le client ne peut pas régénérer les liens sans intervention.

**Action :** définir la règle métier : session renouvelable, nombre limité de sessions ou procédure sûre de réémission.

### SEC-15 — Journalisation de données personnelles

**Élevé — P1.** Le contact écrit nom, adresse, contexte et message complet dans `data/sent-emails.log`, suivi par Git, sans durée de conservation.

**Action :** logs hors dépôt, permissions, rotation, rétention courte, minimisation des corps et information de confidentialité.

### SEC-16 — E-mails non garantis

**Moyen — P2.** Le contact répond avant la fin du SMTP ; un arrêt peut produire un succès visible sans livraison. En local, l’absence SMTP devient une capture dans un fichier.

**Action :** file persistante ou attente de confirmation, identifiant de suivi et supervision des échecs.

### SEC-17 — Traduction externe de correspondances

**Moyen — P2.** Le texte privé peut être envoyé à un tiers de traduction.

**Action :** identifier fournisseur, région, conservation et base juridique ; minimiser les données et informer l’administrateur.

### SEC-18 — Documentation technique potentiellement publique

**Moyen — P2.** Des cours et documents d’architecture existent dans des dossiers `public/docs` d’anciennes livraisons.

**Action :** exclure cours, sources agrégées, arborescences, sauvegardes et anciennes versions des archives de production.

### SEC-19 — Copies de déploiement dans le projet actif

**Moyen — P2.** `_deploy_v15` à `_deploy_v18` et les gros fichiers concaténés compliquent scans et lint. Le lint global compte ainsi 233 problèmes.

**Action :** déplacer les archives hors de l’application ou les exclure explicitement des outils et livraisons.

### SEC-20 — Symfony dormant

**Faible à moyen — P3.** Sa route contact a des destinataires codés en dur, une validation minimale et aucun limiteur. Si le backend est exposé, il devient une deuxième surface.

**Action :** décider utilisé/archivé ; s’il reste, rate limiting, longueurs maximales, destinataires en environnement et audit CORS/Composer.

---

## 6. Qualité, performance et tests

### ESLint

- Projet entier : **65 erreurs, 168 avertissements** (anciennes copies incluses).
- Code actif `src` : **13 erreurs, 35 avertissements**.

Principales familles : effets mettant immédiatement à jour l’état, `Date.now()` signalé dans des chemins de rendu, liens internes `<a>`, apostrophes JSX et nombreuses images non optimisées.

### Tests automatisés

Aucune suite métier significative `*.test.*`, `*.spec.*` ou `__tests__` n’a été trouvée. À créer en priorité : session/expiration, reset, rate limits, codes relisibles et collisions, jetons PDF altérés/expirés, upload, concurrence JSON, absence des notes/codes dans les mauvais e-mails.

### Performance

- `flower.png` et une image de test avoisinent chacune 7,7 Mo ;
- plusieurs pages utilisent `<img>` plutôt que `next/image` ;
- JSON et PDF sont chargés intégralement en mémoire ;
- acceptable à faible trafic, fragile si le volume augmente.

Le README du frontend est encore le modèle `create-next-app` et ne décrit pas l’exploitation réelle.

---

## 7. Résultats des vérifications

| Vérification | Résultat |
|---|---|
| `npx tsc --noEmit` | Succès, exit 0 |
| `NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack` | Succès, exit 0, 132/132 |
| `npm audit --omit=dev --json` | 0 vulnérabilité connue, 36 dépendances prod |
| `npm run lint` | Échec : 65 erreurs, 168 avertissements |
| `npx eslint src` | Échec : 13 erreurs, 35 avertissements |
| Production `/`, `/admin/login`, page Eurofins | HTTP 200 |
| Production `/admin/gestion` sans session | 307 vers login |
| Production `/api/admin/products` sans session | 401 |
| Production `/api/eurofins/pdf` sans jeton | 400 |
| En-têtes de sécurité recherchés | absents |
| Reset SMTP production | non testé |

Le premier build restreint a compilé puis rencontré `spawn EPERM`. La même commande hors sandbox a fini avec exit 0 : ce n’était pas une erreur applicative.

---

## 8. Plan de remédiation

### P0 — avant nouvelle production sensible

1. Supprimer les secrets de secours et valider les variables.
2. Supprimer le cookie qui contient le mot de passe.
3. Brancher le rate limiting sur login, reset et codes Eurofins.
4. Rendre le code produit relisible et empêcher son épuisement malveillant.
5. Sortir données personnelles, codes, jetons et logs de Git ; auditer l’historique et renouveler ce qui a été exposé.
6. Prouver le fonctionnement SMTP en production.

### P1 — durcissement immédiat

1. Hash de mot de passe spécialisé et révocation des sessions.
2. Reset complet et testé.
3. Uploads strictement validés et plafonnés.
4. En-têtes HTTP, CSP progressive et contrôle CSRF/origine.
5. Rétention et protection des journaux.
6. Écritures atomiques ou base transactionnelle.
7. 2FA seulement après validation SMTP.

### P2/P3 — fiabilité et simplification

1. Unicité des codes et règle de réémission PDF.
2. File d’e-mails observable et encadrement du service de traduction.
3. Corriger ESLint et ajouter les tests automatisés.
4. Exclure archives/docs internes des livraisons et optimiser les images.
5. Décider du backend Symfony, remplacer le README, documenter sauvegarde/restauration.

---

## 9. Checklist production

- [ ] Variables admin, SMTP et `NEXT_PUBLIC_BASE_URL` configurées.
- [ ] Secrets admin/PDF forts, distincts, sans fallback.
- [ ] SMTP prouvé par réception réelle.
- [ ] Données fictives retirées sans toucher aux vrais rapports.
- [ ] `data/`, `.env.local` et `private/` protégés et sauvegardés.
- [ ] Rate limiting actif.
- [ ] Cookie de mot de passe supprimé.
- [ ] Uploads durcis.
- [ ] En-têtes HTTP contrôlés.
- [ ] Build webpack et TypeScript verts.
- [ ] Tests admin/reset/contact/codes/PDF réussis.
- [ ] Sauvegarde et retour arrière testés.

---

## 10. Prompt final prêt pour ChatGPT

```text
Tu reprends le projet Maya l’Abdel, dépôt maya-labdel-refonte-v1.

Lis intégralement :
- docs/RAPPORT-COMPLET-AUDIT-SECURITE-CHATGPT-2026-09-06.md
- docs/PASSATION-CODEX-ANALYSES.md
- docs/EXPLICATION_ETAPES_IA.md
- docs/DEPLOIEMENT_O2SWITCH.md

État au 6 septembre 2026 : build webpack exit 0 (132/132 pages), TypeScript exit 0, npm audit production à 0 vulnérabilité connue, mais ESLint src échoue avec 13 erreurs et 35 avertissements. L’arbre Git est sale : les changements et données appartiennent au client, ne rien écraser ni supprimer.

Traite les P0 du rapport étape par étape, sans toucher aux pages publiques :
1. supprimer les secrets de secours en production ;
2. supprimer maya-reset-prefill contenant le mot de passe ;
3. fiabiliser le reset et ajouter des tests ciblés ;
4. brancher le rate limiting sur login/reset/Eurofins ;
5. rendre le code produit relisible.

Annonce les fichiers avant modification. Après chaque étape, lance npx tsc --noEmit et NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack, puis donne le test manuel. Ne jamais afficher de secret. Ne pas activer la 2FA avant preuve SMTP réelle. Ne jamais supprimer private/eurofins-docs. Ne pas nettoyer Git sans autorisation explicite.
```

---

## 11. Conclusion

Le projet a une base fonctionnelle riche et plusieurs choix de sécurité pertinents, notamment pour le stockage des PDF et le contrôle serveur des routes admin. Le risque principal ne vient pas des dépendances mais de la logique d’authentification, de l’absence de limitation, de la gestion des secrets/données et du stockage fichier. Ces défauts sont corrigeables par lots courts sans refonte visuelle. Les P0 doivent précéder toute nouvelle fonction ou livraison sensible.
