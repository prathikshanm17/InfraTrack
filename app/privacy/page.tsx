import type { Metadata } from "next";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How InfraTrack collects, stores, and shares account, location, photo, and rating data.",
};

export default function PrivacyPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <PageHeader
          breadcrumbs={[
            { label: "InfraTrack", href: "/" },
            { label: "Privacy policy" },
          ]}
          title="Privacy policy"
          description="What information InfraTrack collects, who can view it, and how long it is kept."
        />

        <div className="space-y-5 rounded-[4px] border border-border bg-card p-6 text-sm leading-6 text-foreground">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">1. Account information</h2>
            <p className="text-muted-foreground">
              When you register using email or Google sign-in, InfraTrack stores
              your name, email address, optional phone number, and account role
              to sign you in and send status notifications about reports you
              submit or work on.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">
              2. Location and taluk data
            </h2>
            <p className="text-muted-foreground">
              When reporting an issue, InfraTrack reads your device GPS
              location and its accuracy in meters. If you adjust the pin on the
              map after a GPS reading, the pin is limited to 300 m from that GPS
              fix. If GPS is unavailable or denied, you can enter an address
              manually (marked as unverified). Your selected taluk, coordinates,
              accuracy, and address are saved with the report so it reaches the
              right taluk queue.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">
              3. Uploaded photos and ratings
            </h2>
            <p className="text-muted-foreground">
              Before and after photos are stored in a private storage bucket and
              are only opened through time-limited signed URLs. After a report
              is closed, the citizen who submitted it can leave a 1 to 5 rating
              and an optional comment.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">
              4. Who can see your data
            </h2>
            <p className="text-muted-foreground">
              Citizens can view their own reports, photos, and status timeline.
              An assigned worker can view only the tasks assigned to them in
              their taluk, without seeing the citizen&apos;s email or phone
              number. A taluk admin can view reports, workers, and ratings in
              their own taluk, and a super admin can view all six taluks.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">5. Data retention</h2>
            <p className="text-muted-foreground">
              Reports, photos, status history, and ratings are kept as long as
              the account and project database remain active, or until removed
              upon request. Unsubmitted draft photos are cleaned up after 24
              hours.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">6. Contact</h2>
            <p className="text-muted-foreground">
              InfraTrack is a student project and is not an official government
              service.
              {contactEmail ? (
                <>
                  {" "}
                  For data correction or removal requests, email{" "}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {contactEmail}
                  </a>
                  .
                </>
              ) : (
                " For data correction or removal requests, contact the project administrator."
              )}
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
