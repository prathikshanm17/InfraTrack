import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import {
  QuestionsManager,
  type AdminQuestionRow,
} from "@/components/admin/QuestionsManager";
import { requireAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Manage Questions – InfraTrack Admin",
  description:
    "Add, edit, activate, or deactivate YES/NO infrastructure monitoring questions.",
};

interface RawQuestionRow {
  id: string;
  category_id: string;
  text: string;
  is_active: boolean;
  sort_order: number;
  categories: {
    name: string;
  } | null;
}

export default async function AdminQuestionsPage() {
  const { supabase } = await requireAdmin();

  const [categoriesRes, questionsRes] = await Promise.all([
    supabase.from("categories").select("id, name").order("name"),
    supabase
      .from("questions")
      .select("id, category_id, text, is_active, sort_order, categories ( name )")
      .order("sort_order", { ascending: true }),
  ]);

  const loadError = categoriesRes.error || questionsRes.error;
  const rawQuestions = (questionsRes.data ?? []) as unknown as RawQuestionRow[];
  const mappedQuestions: AdminQuestionRow[] = rawQuestions.map((q) => ({
    id: q.id,
    category_id: q.category_id,
    text: q.text,
    is_active: q.is_active,
    sort_order: q.sort_order,
    categoryName: q.categories?.name ?? "Category",
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
          Manage Questionnaire
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Add, update, or deactivate YES/NO questions for any infrastructure
          category.
        </p>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to load questions</p>
            <p className="mt-0.5">{loadError.message}</p>
          </div>
        </div>
      ) : (
        <QuestionsManager
          initialQuestions={mappedQuestions}
          categories={categoriesRes.data ?? []}
        />
      )}
    </div>
  );
}
