// V10-04 — les cinq rapports de GESTION (§016). Partagé par le tableau de bord et la page des rapports.
export const REPORTS = [
  ["recoltes", "Voir le rapport des récoltes", "Kilogrammes, bocaux, coffrets, disponibilités", "Rapport des récoltes"],
  ["commercial", "Voir le rapport des commandes et réservations", "Demandes, réservations, ventes, expéditions", "Rapport des commandes et réservations"],
  ["collaborateurs", "Rapport des collaborateurs", "Portefeuilles, commandes, livraisons", "Rapport des collaborateurs"],
  ["partenaires", "Rapport des partenaires", "Portefeuilles, commandes, livraisons", "Rapport des partenaires"],
  ["clients", "Rapport des clients", "Qui a réservé, commandé, payé, reçu", "Rapport des clients"],
];
export const reportHref = (rapport, params = {}) => {
  const q = new URLSearchParams({ rapport });
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  return `/admin/gestion/rapports?${q}`;
};
