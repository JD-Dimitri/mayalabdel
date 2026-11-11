import { NextResponse } from "next/server";
import { getMaintenanceState } from "@/lib/maintenance";

// Lecture publique, sans authentification : seule information exposée est
// enabled/extraPaths (déjà visible implicitement par n'importe quel visiteur
// puisque le site bascule vers /maintenance). Appelée par middleware.js (Edge
// Runtime, pas de fs) via fetch() pour connaître l'état réel à chaque requête
// — voir middleware.js pour le contexte du bug que ça corrige.
export async function GET() {
  const state = getMaintenanceState();
  return NextResponse.json(state, {
    headers: { "Cache-Control": "no-store" },
  });
}
