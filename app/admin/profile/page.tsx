import { ProfileForm } from "@/components/auth/ProfileForm";
import { PageHeader } from "@/components/shared/PageHeader";
import { requirePageRole } from "@/lib/data/profiles";

export default async function AdminProfilePage() {
  const profile = await requirePageRole(["admin", "super_admin"], "/admin/profile");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Profile" },
        ]}
        title="Administrator profile"
        description="Manage your contact details."
      />
      <ProfileForm
        email={profile.email}
        role={profile.role}
        initialFullName={profile.fullName}
        initialPhone={profile.phone}
      />
    </div>
  );
}
