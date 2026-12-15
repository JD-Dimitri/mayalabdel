export const navigation = [
  { key: "residence", href: "/" },
  { key: "eleganceOrigines", href: "/elegance-origines" },
  {
    key: "signatureDuTerroir",
    href: "/signature-du-terroir",
    children: [
      { key: "collectionsMillesimes", href: "/signature-du-terroir/collections-millesimes" },
      { key: "propolisOriginelle", href: "/signature-du-terroir/propolis-originelle" },
      { key: "pieceDeCollection", href: "/signature-du-terroir/piece-de-collection" },
      { key: "quintessenceBotanique", href: "/signature-du-terroir/quintessence-botanique" },
    ],
  },
  {
    key: "exigence",
    href: "/exigence",
    children: [
      { key: "extractionHolistique", href: "/exigence/extraction-holistique" },
      { key: "excellencePurete", href: "/exigence/excellence-purete" },
      { key: "elixirsException", href: "/exigence/elixirs-exception-hors-standards" },
    ],
  },
  { key: "heritage", href: "/heritage" },
  // V6.6 : ACCÈS PRIVÉ retrouve sa fonction historique (correspondance privée). L'ancienne entrée
  // « Espace client » (b5e56b9) menait à la fiche du coffret, pas à un espace commercial : retirée.
  // Les accès Collaborateurs et Espace client auront leurs propres pages (placement à valider).
  // V9.2-A01 : sous-menu ACCÈS PRIVÉ — Correspondance privée (inchangée) et Collaboration privée.
  {
    key: "accesPrivé",
    href: "/correspondance-privee",
    children: [
      { key: "correspondancePrivee", href: "/correspondance-privee" },
      { key: "collaborationPrivee", href: "/collaboration-privee" },
    ],
  },
];
