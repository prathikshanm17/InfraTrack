import type { Metadata } from "next";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PageHeader } from "@/components/shared/PageHeader";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How InfraTrack collects and uses account, location, and photo data for municipal infrastructure reporting.",
};

export default function PrivacyPage() {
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
          description="What information InfraTrack collects and how it is used."
        />

        <div className="space-y-5 rounded-[4px] border border-border bg-card p-6 text-sm leading-6 text-foreground">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">1. Account information</h2>
            <p className="text-muted-foreground">
              When you register using email or Google sign-in, InfraTrack stores
              your name, email address, optional phone number, and account role
              to authenticate your session and send status notifications about
              issues you submit or resolve.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">2. Location data</h2>
            <p className="text-muted-foreground">
              When reporting an issue, you may share your device GPS location or
              place a pin manually on the map. Latitude, longitude, GPS
              accuracy, and the locality address are stored with the complaint so
              municipal administrators and field crews can locate the defect.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">3. Uploaded photos</h2>
            <p className="text-muted-foreground">
              Photos attached to a complaint or repair task are stored in a
              private storage bucket and accessed only through time-limited
              signed URLs by the reporting citizen, assigned field worker, and
              authorized municipal administrators.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold">4. Contact</h2>
            <p className="text-muted-foreground">
              For data correction or removal inquiries, contact
              contact your municipal operations desk.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
