import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/admin-auth";
import SuiviProduction from "./SuiviProduction";

// V9 §032 — ADMIN > SUIVI DE PRODUCTION : pilotage commercial et international (français seulement).
export const dynamic = "force-dynamic";

export default async function Page() {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login?next=/admin/suivi-production");
  return <SuiviProduction />;
}
