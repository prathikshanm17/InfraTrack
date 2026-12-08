import type { Metadata } from "next";
import {
  AlertTriangle,
  Flame,
  MessageSquareWarning,
  Users,
} from "lucide-react";
import { AdminCharts } from "@/components/admin/AdminCharts";
import {
  FeedbackTable,
  type AdminFeedbackItem,
} from "@/components/admin/FeedbackTable";
import { requireAdmin } from "@/lib/supabase/admin";
import { createSignedPhotoUrls } from "@/lib/supabase/storage";
import type { FeedbackStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Admin Dashboard – InfraTrack",
  description:
    "Monitor infrastructure problem rates, analyze citizen feedback, and manage issue resolution.",
};

interface RawFeedbackRow {
  id: string;
  area: string;
  landmark: string | null;
  comment: string | null;
  photo_url: string | null;
  status: FeedbackStatus;
  admin_note: string | null;
  created_at: string;
  categories: {
    id: string;
    name: string;
    slug: string;
  } | null;
  profiles: {
    full_name: string;
    phone: string | null;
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

export default async function AdminDashboardPage() {
  const { supabase } = await requireAdmin();

  const [
    summaryRes,
    categoryStatsRes,
    areaStatsRes,
    monthlyStatsRes,
    frequentProblemsRes,
    categoriesRes,
    feedbackRes,
  ] = await Promise.all([
    supabase.rpc("get_admin_dashboard_summary"),
    supabase.rpc("get_problem_rate_by_category"),
    supabase.rpc("get_problem_rate_by_area"),
    supabase.rpc("get_feedback_per_month", { months_back: 12 }),
    supabase.rpc("get_frequent_problems_by_area", { limit_count: 15 }),
    supabase.from("categories").select("id, name").order("name"),
    supabase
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
        categories ( id, name, slug ),
        profiles ( full_name, phone ),
        feedback_answers (
          id,
          answer,
          questions ( text, sort_order )
        )
      `
      )
      .order("created_at", { ascending: false }),
  ]);

  const loadError =
    summaryRes.error ||
    categoryStatsRes.error ||
    areaStatsRes.error ||
    monthlyStatsRes.error ||
    frequentProblemsRes.error ||
    categoriesRes.error ||
    feedbackRes.error;

  const summary = summaryRes.data?.[0] ?? {
    total_users: 0,
    total_feedback: 0,
    total_no_responses: 0,
    total_yes_responses: 0,
    most_problematic_category_name: null,
    most_problematic_category_rate: 0,
  };

  const categoryStats = (categoryStatsRes.data ?? []).map((row) => ({
    ...row,
    total_feedback: Number(row.total_feedback),
    total_answers: Number(row.total_answers),
    no_count: Number(row.no_count),
    yes_count: Number(row.yes_count),
    problem_rate: Number(row.problem_rate),
  }));

  const areaStats = (areaStatsRes.data ?? []).map((row) => ({
    ...row,
    total_feedback: Number(row.total_feedback),
    total_answers: Number(row.total_answers),
    no_count: Number(row.no_count),
    problem_rate: Number(row.problem_rate),
  }));

  const monthlyStats = (monthlyStatsRes.data ?? []).map((row) => ({
    ...row,
    feedback_count: Number(row.feedback_count),
    no_count: Number(row.no_count),
    yes_count: Number(row.yes_count),
    problem_rate: Number(row.problem_rate),
  }));

  const frequentProblems = (frequentProblemsRes.data ?? []).map((row) => ({
    ...row,
    no_count: Number(row.no_count),
    total_answers: Number(row.total_answers),
    problem_rate: Number(row.problem_rate),
  }));

  const rawFeedback = (feedbackRes.data ?? []) as unknown as RawFeedbackRow[];
  const signedPhotoMap = await createSignedPhotoUrls(
    supabase,
    rawFeedback.map((f) => f.photo_url)
  );

  const feedbackItems: AdminFeedbackItem[] = rawFeedback.map((row) => ({
    id: row.id,
    area: row.area,
    landmark: row.landmark,
    comment: row.comment,
    signedPhotoUrl: row.photo_url
      ? signedPhotoMap.get(row.photo_url) ?? null
      : null,
    status: row.status,
    admin_note: row.admin_note,
    created_at: row.created_at,
    category: row.categories,
    citizen: row.profiles,
    answers: row.feedback_answers.map((ans) => ({
      id: ans.id,
      answer: ans.answer,
      questionText: ans.questions?.text ?? "Question",
      sortOrder: ans.questions?.sort_order ?? 0,
    })),
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
          Infrastructure Monitoring Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Analyze citizen YES/NO responses, identify problem hotspots, and
          manage resolution workflows.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Some dashboard data failed to load</p>
            <p className="mt-0.5">{loadError.message}</p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <section aria-label="Dashboard summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Total Citizens
            </span>
            <Users className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-brand-navy">
            {Number(summary.total_users)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Registered citizen accounts</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Total Feedback
            </span>
            <MessageSquareWarning className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-brand-navy">
            {Number(summary.total_feedback)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Submitted area reports</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Total &ldquo;NO&rdquo; Responses
            </span>
            <AlertTriangle className="h-5 w-5 text-red-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-red-600">
            {Number(summary.total_no_responses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Problems flagged by citizens</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Most Problematic
            </span>
            <Flame className="h-5 w-5 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 truncate text-2xl font-extrabold text-brand-navy">
            {summary.most_problematic_category_name ?? "No data yet"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.most_problematic_category_name
              ? `${Number(summary.most_problematic_category_rate)}% NO response rate`
              : "Awaiting feedback submissions"}
          </p>
        </div>
      </section>

      {/* Recharts Visualizations */}
      <AdminCharts
        categoryStats={categoryStats}
        monthlyStats={monthlyStats}
        areaStats={areaStats}
        totalYes={Number(summary.total_yes_responses)}
        totalNo={Number(summary.total_no_responses)}
      />

      {/* Frequently Reported Problems Ranking */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-brand-navy">
            Frequently Reported Problems (Top &ldquo;NO&rdquo; Questions by Area)
          </h2>
          <p className="text-xs text-slate-500">
            Questions most often answered &ldquo;NO&rdquo;, grouped by locality to
            highlight urgent hotspots.
          </p>
        </div>

        {frequentProblems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">
            No &ldquo;NO&rdquo; problem responses have been recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Area / Ward</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Question Flagged NO</th>
                  <th className="px-4 py-3 font-semibold text-right">
                    NO Count
                  </th>
                  <th className="px-4 py-3 font-semibold text-right">
                    NO Rate
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {frequentProblems.map((prob, index) => (
                  <tr key={`${prob.area}-${prob.question_id}`}>
                    <td className="px-4 py-3 text-xs font-bold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-brand-ink">
                      {prob.area}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-navy">
                        {prob.category_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {prob.question_text}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">
                      {prob.no_count} / {prob.total_answers}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-brand-navy">
                      {prob.problem_rate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Filterable Feedback Table + Detail Modal + CSV Export */}
      <FeedbackTable
        initialItems={feedbackItems}
        categories={categoriesRes.data ?? []}
      />
    </div>
  );
}
