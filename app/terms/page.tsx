import type { Metadata } from "next";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "Guidelines for submitting reports, reviewing tasks, and using InfraTrack.",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <PageHeader
          breadcrumbs={[
            { label: "InfraTrack", href: "/" },
            { label: "Terms of use" },
          ]}
          title="Terms of use"
          description="Guidelines for using the InfraTrack issue reporting system."
        />

        <div className="space-y-5 rounded-[4px] border border-border bg-card p-6 text-sm leading-6 text-foreground">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">1. Student project notice</h2>
            <p className="text-muted-foreground">
              InfraTrack is a student project and is not an official government
              service. Do not rely on it for emergency response or urgent safety
              incidents.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">2. Accurate reporting</h2>
            <p className="text-muted-foreground">
              Citizens agree to submit accurate descriptions, locations, and
              site photos of public infrastructure issues within the six served
              taluks. Reports covering private property or containing unrelated
              material may be rejected by administrators.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">
              3. Review and assignment
            </h2>
            <p className="text-muted-foreground">
              Submitting a report does not guarantee immediate repair. Taluk
              administrators review each report, set priority and target due
              dates, and assign a field worker based on availability.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">4. Role-based access</h2>
            <p className="text-muted-foreground">
              Citizen, worker, and administrator accounts are restricted to
              their authorized actions. Attempts to access or modify records
              outside your role or taluk are prohibited.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
