import Link from "next/link";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-surface text-brand-ink">
      <NavbarServer />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <p className="text-sm font-bold uppercase tracking-widest text-brand-blue">
            404
          </p>
          <h1 className="mt-2 text-2xl font-bold text-brand-navy">
            Page Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            The page you are looking for does not exist or has been moved.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark"
            >
              Back to Home
            </Link>
            <Link
              href="/feedback"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-brand-navy hover:bg-slate-50"
            >
              Give Feedback
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
