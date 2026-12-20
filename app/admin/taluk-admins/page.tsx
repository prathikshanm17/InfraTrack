import { redirect } from "next/navigation";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminTalukAdminsRedirectPage() {
  const profile = await requirePageRole(["admin"], "/admin/taluk-admins");
  if (profile.isSuperAdmin) {
    redirect("/super-admin");
  }
  redirect("/admin");
}
