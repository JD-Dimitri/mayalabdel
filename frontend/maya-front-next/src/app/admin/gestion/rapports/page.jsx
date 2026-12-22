import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/admin-auth";
import Rapports from "./Rapports";

// V10-04 (§011-§016) — GESTION > RAPPORTS : consultation seule, Admin uniquement (français).
export const dynamic = "force-dynamic";

export default async function Page() {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login?next=/admin/gestion/rapports");
  return <Rapports />;
}
