import { PageHeader } from "@/components/shared/PageHeader";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { requirePageRole } from "@/lib/data/profiles";

export default async function WorkerProfilePage() {
  const profile = await requirePageRole(["worker"], "/worker/profile");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Worker", href: "/worker" },
          { label: "Profile" },
        ]}
        title="Worker Profile"
        description="Keep your field contact details up to date."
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
