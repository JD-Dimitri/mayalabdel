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

- **Dimitri / Abdel** : confirmer la réception du message « Réinitialisation du mot de passe — Maya l'abdel® » (vérifier aussi les spams). Le lien expire à 22:43 ; utiliser le lien **ne change rien** tant qu'un nouveau mot de passe n'est pas saisi.
- SPF/DKIM/DMARC : envoi par Gmail authentifié ; audit du domaine prévu avec l'internationalisation des e-mails.

## Retour arrière

Restaurer les fichiers de la sauvegarde ci-dessus, `next_avant` vers `.next`, puis `touch tmp/restart.txt`. Aucune donnée ni base modifiée.

---

## English summary

- **Cause:** the reset route required `ADMIN_EMAIL`, which was missing in production; SMTP itself was working.
- **Fix (live, BUILD_ID `iifrA23B3vPDXll9a1fzV`):** fall back to the mailbox address `SMTP_USER`; reset token stored as a hash, single use across processes, rate-limited confirmation, all Admin sessions revoked after a password change.
- **Check:** a controlled reset e-mail to the Admin address was accepted by Gmail at 21:43; receipt to be confirmed by the owner.
