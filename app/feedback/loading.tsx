import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";

export default function FeedbackLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-surface">
      <NavbarServer />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-72 rounded-lg bg-slate-200" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="h-24 rounded-xl bg-white shadow-card" />
            ))}
          </div>
          <div className="h-44 rounded-xl bg-white shadow-card" />
        </div>
      </main>
      <Footer />
    </div>
  );
}
