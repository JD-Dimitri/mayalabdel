// Codes d'accès liés à une fiche produit — CMS Produits (Phase 1).
//
// Un "grant" regroupe DEUX codes générés ensemble mais à rôles distincts
// (précision du client, pas une paire à saisir simultanément) :
//  - ficheCode   : format numéroté façon édition limitée (ex. "22-037/500"),
//                  saisi seul sur /acces-analyses-eurofins -> donne accès à
//                  la fiche descriptive du produit (provenance, présentation).
//  - documentCode: alphanumérique (ex. "XK3W9P2Q"), saisi ensuite via le
//                  bouton "Accéder au document Eurofins" affiché sous la
//                  fiche -> donne accès aux documents (PDF Eurofins,
//                  certificat, compléments).
// Les deux codes sont remis ensemble au client, mais consommés
// indépendamment (un client pourrait légitimement voir la fiche sans
// jamais débloquer le document, si le second code n'est communiqué que
// plus tard).

export type AccessCodeUsage = "unused" | "used";

export interface AccessGrant {
  id: string;
  productId: string;
  ficheCode: string;
  documentCode: string;
  ficheCodeStatus: AccessCodeUsage;
  documentCodeStatus: AccessCodeUsage;
  createdAt: string;
  ficheUsedAt: string | null;
  documentUsedAt: string | null;
  serial: number;
}
