import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MapPin,
  MessageSquare,
  Plus,
  XCircle,
} from "lucide-react";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";
import { CategoryIcon } from "@/components/CategoryIcon";
import { FEEDBACK_STATUS_META } from "@/lib/constants/feedback";
import { createClient } from "@/lib/supabase/server";
import { createSignedPhotoUrls } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { FeedbackStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "My Feedback – InfraTrack",
  description: "Track your submitted public infrastructure feedback and resolution status.",
};

interface FeedbackHistoryRow {
  id: string;
  area: string;
  landmark: string | null;
  comment: string | null;
  photo_url: string | null;
  status: FeedbackStatus;
  admin_note: string | null;
  created_at: string;
  categories: {
    name: string;
    slug: string;
    icon: string;
  } | null;
  feedback_answers: Array<{
    id: string;
    answer: boolean;
    questions: {
      text: string;
      sort_order: number;
    } | null;
  }>;
}

export default async function MyFeedbackPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/my-feedback");
  }

  const { data, error } = await supabase
    .from("feedback")
    .select(
      `
      id,
      area,
      landmark,
      comment,
      photo_url,
      status,
      admin_note,
      created_at,
      categories ( name, slug, icon ),
      feedback_answers (
        id,
        answer,
        questions ( text, sort_order )
      )
    `
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const submissions = (data ?? []) as unknown as FeedbackHistoryRow[];
  const signedUrls = await createSignedPhotoUrls(
    supabase,
    submissions.map((item) => item.photo_url)
  );

  const totalSubmissions = submissions.length;
  const resolvedCount = submissions.filter(
    (item) => item.status === "resolved"
  ).length;
  const totalNoAnswers = submissions.reduce(
    (sum, item) =>
      sum + item.feedback_answers.filter((a) => a.answer === false).length,
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface text-brand-ink">
      <NavbarServer />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
              My Feedback
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your past infrastructure reports, answers, and authority
              updates.
            </p>
          </div>
          <Link
            href="/feedback"
            className="inline-flex items-center gap-2 self-start rounded-lg bg-brand-blue px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-blue-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Feedback
          </Link>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to load your feedback history</p>
              <p className="mt-1">{error.message}</p>
            </div>
          </div>
        ) : submissions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-card">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-brand-blue">
              <ClipboardList className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-brand-navy">
              You haven&apos;t submitted any feedback yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Select a category like Roads, Streetlights, or Drinking Water and
              answer a quick YES/NO check to help improve your neighborhood.
            </p>
            <Link
              href="/feedback"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-dark"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Give Your First Feedback
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Submissions
                </p>
                <p className="mt-1 text-2xl font-extrabold text-brand-navy">
                  {totalSubmissions}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Issues Flagged (NO)
                </p>
                <p className="mt-1 text-2xl font-extrabold text-red-600">
                  {totalNoAnswers}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Resolved Reports
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                  {resolvedCount}
                </p>
              </div>
            </div>

            {/* Submission Cards */}
            <div className="space-y-4">
              {submissions.map((item) => {
                const statusMeta =
                  FEEDBACK_STATUS_META[item.status] ?? FEEDBACK_STATUS_META.new;
                const sortedAnswers = [...item.feedback_answers].sort(
                  (a, b) =>
                    (a.questions?.sort_order ?? 0) -
                    (b.questions?.sort_order ?? 0)
                );
                const resolvedPhotoUrl = item.photo_url
                  ? signedUrls.get(item.photo_url) ?? null
                  : null;
                const formattedDate = new Intl.DateTimeFormat("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(item.created_at));

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6"
                  >
                    <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-brand-blue">
                          <CategoryIcon
                            name={item.categories?.icon ?? "Construction"}
                            className="h-5 w-5"
                          />
                        </div>
                        <div>
                          <h2 className="text-lg font-bold text-brand-navy">
                            {item.categories?.name ?? "Infrastructure"}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
                              {item.area}
                              {item.landmark ? ` (${item.landmark})` : ""}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              {formattedDate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "inline-flex self-start items-center rounded-full border px-3 py-1 text-xs font-bold",
                          statusMeta.className
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* YES / NO Answers */}
                    <ul className="mt-4 space-y-2">
                      {sortedAnswers.map((ans) => (
                        <li
                          key={ans.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-brand-surface/70 px-3.5 py-2 text-sm"
                        >
                          <span className="text-brand-ink">
                            {ans.questions?.text ?? "Question"}
                          </span>
                          {ans.answer ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              YES
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              NO
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>

                    {/* Optional comment, photo & admin note */}
                    {(item.comment || resolvedPhotoUrl || item.admin_note) && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        {item.comment && (
                          <div className="flex items-start gap-2 text-sm text-slate-700">
                            <MessageSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                            <p>{item.comment}</p>
                          </div>
                        )}

                        {resolvedPhotoUrl && (
                          <div>
                            <a
                              href={resolvedPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block overflow-hidden rounded-lg border border-slate-200 hover:opacity-95"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={resolvedPhotoUrl}
                                alt={`Submitted photo for ${item.categories?.name ?? "infrastructure"} in ${item.area}`}
                                className="h-32 w-48 object-cover"
                              />
                            </a>
                          </div>
                        )}

                        {item.admin_note && (
                          <div className="rounded-lg border border-blue-200 bg-brand-tint/40 p-3 text-sm">
                            <p className="text-xs font-bold uppercase tracking-wide text-brand-navy">
                              Authority Update
                            </p>
                            <p className="mt-1 text-slate-700">
                              {item.admin_note}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
