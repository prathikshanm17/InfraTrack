import { PageHeader } from "@/components/shared/PageHeader";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { requirePageRole } from "@/lib/data/profiles";

export default async function CitizenProfilePage() {
  const profile = await requirePageRole(["citizen"], "/citizen/profile");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Citizen", href: "/citizen" },
          { label: "Profile" },
        ]}
        title="Profile Settings"
        description="Manage your contact details for issue updates."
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
