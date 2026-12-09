# Registre — Réajustement Gestion V5.2 (visuel)

> Français d'abord ; version anglaise plus bas.

## Réalisé (08/12/2026)

| Demande | Réalisation | Vérification |
|---|---|---|
| Encadrés d'authentification réduits d'environ 50 % | « Mot de passe oublié » et « Réinitialisation » alignés sur la boîte de connexion déjà compacte. Largeur 384 → 220 px. Marges intérieures 40/48 → 20/24 px. Espacements divisés par deux. Titre 36 → 24 px, comme la connexion. Champs 20 → 16 px. Centrage par flex, sans `transform: scale`. | Navigateur : boîte ≤ 220 px et aucun débordement, à 390 et 1280 px (connexion, oubli, réinitialisation) |
| « ? » d'assistance extrêmement discret à droite d'« Accéder » (page Eurofins) | Doré fin, sans cadre ni fond, zone transparente de 44 × 44 px, focus clavier, libellé « Assistance pour votre code client. ». Le panneau « Code client : problème ? » s'ouvre au clic seulement, jamais automatiquement après une erreur. Le bouton reste centré. | Navigateur : position, alignement, taille, absence de cadre, ouverture au clavier, aucune ouverture après une erreur |
| Exemple obsolète « Ex 22-037/500 » | Remplacé par « Ex. 001-049/312 » dans les six langues (et commentaires de code mis à jour) | `git grep 22-037` : plus aucun exemple affiché |
| Cartes, fiches, tableaux, médias | Non réduits | — |

## Restant

- Boîtes de l'espace client : le formulaire de double vérification est compact (≤ 340 px). L'ancien formulaire est inchangé, sauf l'ajout du « ? ».
- Captures avant / après des 11 écrans : les captures « après » sont produites (`shots/lot5`, local). La série « avant » complète n'a pas été conservée pour tous les écrans.

---

# Register — Gestion V5.2 (visual)

- Forgot-password and reset-password boxes now match the compact login box:
  - width 384 → 220 px;
  - padding and spacing halved;
  - no `transform: scale`.
  
  Checked at 390 and 1280 px.
- Discreet gold "?" (44 × 44 px transparent touch area, keyboard focus, accessible label) to the right of "Accéder" on the Eurofins page. Its panel opens on click only.
- The old example "Ex 22-037/500" is replaced by "Ex. 001-049/312" in all six languages.
- Maps, sheets, tables and media were not reduced.
