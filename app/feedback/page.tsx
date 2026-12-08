import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ClipboardList } from "lucide-react";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Give Feedback – InfraTrack",
  description:
    "Submit YES/NO condition checks for roads, streetlights, drinking water, drainage, garbage collection, and public parks.",
};

interface FeedbackPageProps {
  searchParams: Promise<{ category?: string }>;
}

const PREFERRED_ORDER = [
  "roads",
  "streetlights",
  "drinking-water",
  "drainage",
  "garbage-collection",
  "public-parks",
];

export default async function FeedbackPage({ searchParams }: FeedbackPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/feedback");
  }

  const [categoriesResult, questionsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, icon, description"),
    supabase
      .from("questions")
      .select("id, category_id, text, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const loadError = categoriesResult.error || questionsResult.error;
  const categories = [...(categoriesResult.data ?? [])].sort((a, b) => {
    const idxA = PREFERRED_ORDER.indexOf(a.slug);
    const idxB = PREFERRED_ORDER.indexOf(b.slug);
    if (idxA === -1 && idxB === -1) return a.name.localeCompare(b.name);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface text-brand-ink">
      <NavbarServer />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
              Submit Infrastructure Feedback
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Help authorities pinpoint issues by answering quick YES/NO checks
              for your locality.
            </p>
          </div>
          <Link
            href="/my-feedback"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-navy hover:bg-slate-50"
          >
            <ClipboardList className="h-4 w-4 text-brand-blue" aria-hidden="true" />
            My Feedback
          </Link>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Could not load categories and questions
              </p>
              <p className="mt-1">
                {loadError.message}. Verify your Supabase migrations and seed
                script have been applied.
              </p>
            </div>
          </div>
        ) : (
          <FeedbackForm
            categories={categories}
            questions={questionsResult.data ?? []}
            initialCategorySlug={params.category}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
