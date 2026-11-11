import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/admin-auth";
import { getMaintenanceState } from "@/lib/maintenance";
import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const session = cookieStore.get("maya-admin")?.value;

  if (!verifySession(session)) {
    redirect("/admin/login");
  }

  const { enabled, extraPaths } = getMaintenanceState();

  return <AdminDashboard initialMaintenance={enabled} initialPaths={extraPaths} />;
}
