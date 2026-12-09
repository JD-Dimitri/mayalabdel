# Registre — Authentification client V5.1 (double vérification e-mail + SMS)

> Français d'abord ; version anglaise plus bas (*English version below*).
> Branche : `gestion-recoltes-codes-2026-12-04`. Aucune donnée personnelle ni secret dans ce document.

## 1. État au 08/12/2026

| Élément | État |
|---|---|
| Parcours complet (code gravé → e-mail → téléphone → code e-mail → code SMS → « ACTIVER MON ESPACE CLIENT ») | Implémenté, testé (unitaires + navigateur, serveur isolé) |
| Reconnexion (code gravé + adresse vérifiée → code e-mail seul) | Implémentée, testée |
| Fournisseur de SMS réel | **Non choisi — blocage propriétaire** (voir § 7) |
| Activation en production | **Désactivée** (paramètre `clientOtp`, désactivé par défaut) |
| Réception réelle e-mail + SMS (T199-T200) | **Non vérifiée** : seuls le puits SMTP local et le simulateur SMS ont été utilisés |

Tant que la double vérification est désactivée, l'ancien parcours reste en service : aucun client existant n'est bloqué.

## 2. Parcours

1. **Première activation** : le client saisit le code gravé, son e-mail, son téléphone (indicatif + numéro, normalisé E.164).
   Le serveur émet un code e-mail `XXX-123-E1` et un code SMS à 6 chiffres (tirage `node:crypto`).
   Les deux vérifications appartiennent au **même parcours** (identifiant aléatoire, 30 minutes).
   Le bouton « ACTIVER MON ESPACE CLIENT » ne s'active qu'avec les deux ; le serveur le revérifie, puis crée l'attribution **atomiquement** (file d'écriture du store).
2. **Connexions suivantes** : code gravé + adresse déjà vérifiée → code e-mail seul. Le code gravé seul n'ouvre jamais de session (réponse `verification_required`).
3. **Page Eurofins** : avec la double vérification active, tout code non reconnu comme ancien code fiche est dirigé vers l'espace client.
   La réponse est identique que le code existe ou non. Le code est transmis par le stockage de l'onglet, jamais dans l'adresse.

## 3. Règles de sécurité appliquées

- Par canal : validité 10 min, 5 essais, 60 s entre deux envois, usage unique, empreinte HMAC seule (sel = parcours + canal + rang d'envoi). Jamais de code en clair stocké ni journalisé.
- Plafonds :
  - 5 envois par canal et par parcours ;
  - 5 e-mails par adresse et par heure ;
  - 3 SMS par numéro et par heure ;
  - 30 SMS par heure au total (`SMS_MAX_PER_HOUR`) ;
  - limites par adresse IP (40 requêtes / 10 min, 8 démarrages / h) et globales (200 démarrages / h).
- Réponses publiques uniformes : un coffret inconnu, bloqué, attribué à un autre client ou sans contact associé reçoit un identifiant de parcours aléatoire jamais enregistré. Aucune énumération possible.
- Changer d'e-mail ou de téléphone invalide le parcours précédent du coffret.
- Un envoi échoué n'est jamais présenté comme reçu : le code émis est invalidé et le client lit « Nous n'avons pas pu finaliser votre vérification… ».
- Aucun code universel de secours.
- Session client : cookie signé HttpOnly, `Path=/`, type `email` (empreinte de l'adresse, jamais l'adresse elle-même). Elle est commune aux six langues et relue à chaque requête : un accès bloqué ou expiré referme aussitôt l'espace.
- Les liens PDF signés expirent en 10 minutes : c'est l'exposition maximale après un blocage.

## 4. Association préalable (V5.1 § 10)

Le code gravé est **prévisible** : la double vérification prouve la maîtrise d'une adresse et d'un numéro, pas la possession du coffret. Le serveur applique donc :

- **par défaut**, l'activation n'est autorisée que si l'administration a enregistré l'e-mail **ou** le téléphone du client sur le code (fenêtre « Modifier » de la liste des codes) ;
- un contact déjà enregistré **ne peut pas être remplacé** par le parcours public ;
- désactiver cette exigence demande la phrase « attribution sans contact préalable acceptée ».

**Blocage métier à arbitrer par le propriétaire** : pour les coffrets vendus sans contact connu, il faut choisir un mécanisme complémentaire :
- association à la commande ;
- invitation sécurisée ;
- preuve d'achat ;
- secret d'activation imprévisible remis avec le coffret.

## 5. Données enregistrées par attribution

Identifiant client (dérivé de l'empreinte de l'adresse), identifiant du code, e-mail vérifié, téléphone vérifié (E.164), dates des deux vérifications, date d'activation, date de fin (six mois calendaires), état, nombre de consultations.

À l'écran d'administration, les contacts sont **masqués** (`c•••@exemple.fr`, `+262•••56`), historique compris.

## 6. Administration

- États :
  - DISPONIBLE (vert) ;
  - VÉRIFICATION EN COURS (orange, ce n'est pas une réservation) ;
  - ACTIVÉ POUR VOTRE CLIENT (or, avec activation, fin, jours restants, contacts masqués et statut des deux vérifications) ;
  - ACCÈS DONNÉ (ancien parcours) ;
  - EXPIRÉ ;
  - ACCÈS CLIENT SUPPRIMÉ ;
  - SUPPRIMÉ.
- « SUPPRIMER L'ACCÈS CLIENT » (par code ou par sélection) : confirmation, fermeture immédiate de l'espace, révocation des parcours en cours. « Débloquer » rétablit l'accès.
- « DONNER ACCÈS » n'est disponible qu'après expiration. Sinon le texte « Le bouton Donner accès sera disponible à l'expiration de la période de six mois. » s'affiche.
- Avec la double vérification active, « Donner accès client » disparaît pour les codes disponibles.
- Paramètres : interrupteur protégé par la phrase « réception des e-mails et des sms validée ». Il reste **impossible à activer sans fournisseur de SMS opérationnel**.
- Correspondance privée : les demandes « PROBLÈME D'ACCÈS CODE CLIENT » sont signalées et suivies selon 5 états, avec historique et note interne :
  - Nouvelle demande ;
  - En cours de traitement ;
  - Identité à vérifier ;
  - Demande traitée ;
  - Demande clôturée.
  
  Aucun code n'est émis automatiquement.

## 7. Étude des fournisseurs de SMS (aucun compte créé, aucune dépense)

Relevé du 08/12/2026, uniquement sur pages publiques.

| Fournisseur | Prix vérifié | La Réunion (+262) | Remarques |
|---|---|---|---|
| **Twilio** (SMS programmable) | France : 0,0798 $ / segment ; **Réunion : 0,1911 $ / segment** (page officielle, « Pricing current as of November 2026 ») | Oui, prix publié | Identifiant d'expéditeur alphanumérique gratuit ; numéro international dès 1,15 $/mois ; options : protection anti-pompage 0,025 $, frais d'échec 0,001 $. Taxes non indiquées. |
| **Twilio Verify** | 0,05 $ par vérification réussie + frais du canal SMS (page officielle, octobre 2026) | Estimation (calcul, pas un prix publié) : ≈ 0,05 + 0,1911 $ | Gère lui-même codes, délais et anti-fraude ; non nécessaire ici (le serveur gère déjà les codes). |
| **OVHcloud SMS** | France : grille publique 0,06 € HT / SMS (100 SMS) à 0,048 € HT ; pack 1 000 SMS : 58 € HT (sources tierces concordantes) | **Non publié** dans les sources lues (tarif ajusté selon la destination au moment de la commande) | Société française, hébergement en France (intérêt RGPD). À confirmer dans le formulaire de commande. |
| **Brevo** | France : ≈ 0,04 à 0,06 € / SMS selon des sources tierces divergentes ; page officielle illisible (contenu chargé par script) | Non confirmé | Crédits par packs sans expiration. |
| **Vonage Verify** | ≈ 0,052 € par vérification réussie + frais de message (page officielle ancienne ; page actuelle refusée à la lecture) | Non confirmé | Tarification par pays. |

**Recommandation provisoire** :
- **OVHcloud** si son tarif pour La Réunion est raisonnable (société française, données en France, factures en euros) ;
- sinon **Twilio SMS** (prix pour La Réunion publié et vérifié, environ 0,19 $ par SMS).

Ordre de grandeur : une activation coûte 1 SMS (plus les renvois éventuels). Pour 300 coffrets par an, cela représente environ 60 $ par an chez Twilio, hors taxes et hors renvois.

**Décision et autorisation du propriétaire requises** : choix du fournisseur, création du compte, achat de crédits. L'adaptateur réel s'ajoute ensuite à `src/lib/sms/index.mjs` ; ses clés se placent dans `.env.local` sur le serveur, jamais dans le dépôt.

## 8. Variables d'environnement (noms seulement, jamais les valeurs)

`SMS_PROVIDER` (défaut `disabled`), `SMS_API_KEY`, `SMS_API_SECRET`, `SMS_SENDER`, `SMS_MAX_PER_HOUR` (défaut 30), `SMS_TEST_OUTBOX` (simulateur).

`SMS_ALLOW_TEST_IN_PRODUCTION=yes-isolated` sert **uniquement** à un serveur de test isolé lancé en mode production. Ne jamais la définir sur o2switch.

Les clés SMS ne sont jamais exposées au navigateur.

## 9. Tests

- Unitaires (`tests/gestion/gestion.test.mjs`, test « V5.1 double vérification ») couvrant T151 à T183 :
  - formats, numéros E.164 (+33, +262, +44, +1, +81, +82, +86), refus du simulateur en production ;
  - association préalable, uniformité des réponses, empreintes, double clic, 5 essais, délai de 60 s ;
  - changement de langue, activation atomique, exclusivité, contact non remplaçable, reconnexion sans prolongation, plusieurs miels ;
  - invalidation au changement de numéro, blocage, « Donner accès » après expiration, migration sans perte, plafond SMS par numéro.
- Navigateur (Playwright, serveur isolé, puits SMTP local, simulateur SMS) : **58/58 OK**. Couvre :
  - le parcours complet depuis la page Eurofins ;
  - les langues EN / AR (RTL) pendant la vérification, sans nouvel envoi ;
  - les six langues après activation, sans ressaisie ni changement d'expiration ;
  - le refus du code gravé seul ;
  - la fermeture immédiate au blocage ;
  - l'assistance « ? » et la correspondance préremplie (FR / EN) ;
  - l'affichage responsive de 320 à 1920 px.
- **T199 / T200 (réception réelle d'un e-mail et d'un SMS)** : non réalisés. Aucun SMS n'a été réellement envoyé ni reçu ; seul le simulateur a été utilisé.

## 10. Migration

Un code déjà consulté par l'ancien parcours **conserve sa date de première connexion et sa durée** lors de son activation par double vérification (`migratedFromLegacy`). Ses six mois ne redémarrent jamais.

---

# Register — Client authentication V5.1 (e-mail + SMS double verification)

## 1. Status (2026-12-08)

The full journey (engraved code → e-mail → phone → e-mail code → SMS code → "ACTIVATE MY CLIENT AREA") and the e-mail-only re-login are implemented and tested: unit tests, plus browser tests on an isolated server with a local SMTP sink and an SMS simulator.

**No real SMS provider has been chosen yet, so the feature is disabled in production.** Real e-mail and SMS reception (T199–T200) has **not** been verified. While the feature is off, the legacy flow stays in service and no existing client is locked out.

## 2. Journey and security

- Both verifications belong to one server-side journey (random id, 30 min); activation is checked again by the server and applied atomically.
- Per channel: 10 min validity, 5 attempts, 60 s between sends, single use, HMAC hash only.
- Hourly caps: per e-mail address, per phone number (3 SMS) and globally (30 SMS). Per-IP and global rate limits also apply.
- Public responses are uniform, so codes and contacts cannot be enumerated. Changing the e-mail or phone invalidates the previous journey.
- A failed send is never reported as received. There is no universal fallback code.
- The session cookie is HttpOnly and shared by all six languages; it stores an e-mail hash, never the address, and the access state is re-read on every request.

## 3. Prior association (blocker)

Engraved codes are predictable. By default, activation therefore requires the client's e-mail or phone to have been recorded on the code by the administration, and a recorded contact cannot be replaced publicly.

Boxes sold without a known contact need an additional mechanism, chosen by the owner: order link, secure invitation, proof of purchase, or an unpredictable activation secret.

## 4. SMS providers (no account created, nothing spent)

| Provider | Price for La Réunion (+262) | Status |
|---|---|---|
| Twilio SMS | **US$0.1911/segment** (France US$0.0798) | Official page, Nov 2026 |
| Twilio Verify | US$0.05 per successful verification + SMS channel fee | Official page, Oct 2026 |
| OVHcloud | Not published for Réunion | France €0.048–0.06 excl. VAT per SMS |
| Brevo | Not confirmed | Third-party figures only |
| Vonage Verify | Not confirmed | About €0.052 per verification + message fees |

Provisional recommendation: OVHcloud if its Réunion rate is reasonable (French company, EU data, euro invoices); otherwise Twilio SMS. The owner must choose and authorise the provider before any account or purchase.

## 5. Tests

- Unit tests T151–T183 pass.
- Browser tests: 58/58 OK.
- T199–T200 (real reception) were not performed; only the simulator was used.
