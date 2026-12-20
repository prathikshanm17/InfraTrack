import { ProfileForm } from "@/components/auth/ProfileForm";
import { PageHeader } from "@/components/shared/PageHeader";
import { requireSuperAdmin } from "@/lib/data/profiles";

export default async function SuperAdminProfilePage() {
  const profile = await requireSuperAdmin("/super-admin/profile");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Profile" },
        ]}
        title="Super administrator profile"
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
