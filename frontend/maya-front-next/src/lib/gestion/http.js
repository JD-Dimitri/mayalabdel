// Garde commune des routes /api/admin/gestion/* : session admin valide +
// requête de même origine (protection CSRF en plus du cookie SameSite=Lax).
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";

export async function isAdmin() {
  const store = await cookies();
  return verifySession(store.get("maya-admin")?.value);
}

export function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // navigation même origine sans en-tête Origin
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export function datasetOf(value) {
  return value === "demo" ? "demo" : "real";
}
