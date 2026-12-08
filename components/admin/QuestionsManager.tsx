"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Edit3,
  Loader2,
  Plus,
  Power,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createQuestionAction,
  toggleQuestionActiveAction,
  updateQuestionAction,
} from "@/app/admin/actions";
import { cn } from "@/lib/utils";

export interface AdminQuestionRow {
  id: string;
  category_id: string;
  text: string;
  is_active: boolean;
  sort_order: number;
  categoryName: string;
}

interface CategoryOption {
  id: string;
  name: string;
}

interface QuestionsManagerProps {
  initialQuestions: AdminQuestionRow[];
  categories: CategoryOption[];
}

export function QuestionsManager({
  initialQuestions,
  categories,
}: QuestionsManagerProps) {
  const router = useRouter();
  const [questions, setQuestions] =
    useState<AdminQuestionRow[]>(initialQuestions);
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Add form state
  const [newCategoryId, setNewCategoryId] = useState(categories[0]?.id ?? "");
  const [newText, setNewText] = useState("");
  const [newSortOrder, setNewSortOrder] = useState("5");
  const [isCreating, setIsCreating] = useState(false);

  // Edit row state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editText, setEditText] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("1");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filteredQuestions = useMemo(() => {
    const list =
      categoryFilter === "all"
        ? questions
        : questions.filter((q) => q.category_id === categoryFilter);
    return [...list].sort(
      (a, b) =>
        a.categoryName.localeCompare(b.categoryName) ||
        a.sort_order - b.sort_order
    );
  }, [questions, categoryFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryId) {
      toast.error("Please select a category.");
      return;
    }

    setIsCreating(true);
    try {
      const sortNum = Number(newSortOrder) || 0;
      const result = await createQuestionAction({
        categoryId: newCategoryId,
        text: newText,
        sortOrder: sortNum,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setNewText("");
      router.refresh();
    } catch {
      toast.error("Failed to create question.");
    } finally {
      setIsCreating(false);
    }
  };

  const startEditing = (q: AdminQuestionRow) => {
    setEditingId(q.id);
    setEditCategoryId(q.category_id);
    setEditText(q.text);
    setEditSortOrder(String(q.sort_order));
  };

  const handleSaveEdit = async (questionId: string) => {
    setIsSavingEdit(true);
    try {
      const sortNum = Number(editSortOrder) || 0;
      const result = await updateQuestionAction({
        questionId,
        categoryId: editCategoryId,
        text: editText,
        sortOrder: sortNum,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      const matchedCat = categories.find((c) => c.id === editCategoryId);
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? {
                ...q,
                category_id: editCategoryId,
                categoryName: matchedCat?.name ?? q.categoryName,
                text: editText.trim(),
                sort_order: sortNum,
              }
            : q
        )
      );
      setEditingId(null);
      toast.success(result.message);
      router.refresh();
    } catch {
      toast.error("Failed to update question.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleActive = async (q: AdminQuestionRow) => {
    setTogglingId(q.id);
    try {
      const nextState = !q.is_active;
      const result = await toggleQuestionActiveAction({
        questionId: q.id,
        isActive: nextState,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, is_active: nextState } : item
        )
      );
      toast.success(result.message);
      router.refresh();
    } catch {
      toast.error("Failed to update question status.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Question Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-lg font-bold text-brand-navy">
          Add New YES / NO Question
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          New active questions appear immediately on the citizen feedback form.
        </p>

        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-3">
            <label
              htmlFor="new-question-category"
              className="mb-1 block text-xs font-semibold text-brand-ink"
            >
              Category
            </label>
            <select
              id="new-question-category"
              value={newCategoryId}
              onChange={(e) => setNewCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-6">
            <label
              htmlFor="new-question-text"
              className="mb-1 block text-xs font-semibold text-brand-ink"
            >
              YES / NO Question Text
            </label>
            <input
              id="new-question-text"
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="e.g. Are pedestrian crosswalks clearly marked?"
              required
              minLength={5}
              maxLength={250}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>

          <div className="sm:col-span-1">
            <label
              htmlFor="new-question-order"
              className="mb-1 block text-xs font-semibold text-brand-ink"
            >
              Order
            </label>
            <input
              id="new-question-order"
              type="number"
              min={0}
              max={999}
              value={newSortOrder}
              onChange={(e) => setNewSortOrder(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={isCreating || categories.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark disabled:opacity-65"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              Add
            </button>
          </div>
        </form>
      </section>

      {/* Questions List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">
              Configured Questions ({filteredQuestions.length})
            </h2>
            <p className="text-xs text-slate-500">
              Deactivating a question hides it from new forms while preserving
              historical analytics.
            </p>
          </div>

          <div>
            <label htmlFor="questions-category-filter" className="sr-only">
              Filter questions by category
            </label>
            <select
              id="questions-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-brand-ink focus:border-brand-blue focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
            No questions found for this selection.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Question Text</th>
                  <th className="px-4 py-3 font-semibold text-center">Order</th>
                  <th className="px-4 py-3 font-semibold">State</th>
                  <th className="px-4 py-3 font-semibold text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuestions.map((q) => {
                  const isEditing = editingId === q.id;
                  return (
                    <tr key={q.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            aria-label="Edit question category"
                            value={editCategoryId}
                            onChange={(e) => setEditCategoryId(e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="inline-block rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-navy">
                            {q.categoryName}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label="Edit question text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="w-full rounded border border-slate-300 px-2.5 py-1 text-sm"
                          />
                        ) : (
                          <span
                            className={cn(
                              "font-medium",
                              q.is_active
                                ? "text-brand-ink"
                                : "text-slate-400 line-through"
                            )}
                          >
                            {q.text}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <input
                            type="number"
                            aria-label="Edit sort order"
                            value={editSortOrder}
                            onChange={(e) => setEditSortOrder(e.target.value)}
                            className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs"
                          />
                        ) : (
                          <span className="text-xs text-slate-600">
                            {q.sort_order}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold",
                            q.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          )}
                        >
                          {q.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(q.id)}
                              disabled={isSavingEdit}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditing(q)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-brand-navy hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(q)}
                              disabled={togglingId === q.id}
                              className={cn(
                                "inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60",
                                q.is_active
                                  ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                  : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              )}
                            >
                              <Power className="h-3.5 w-3.5" aria-hidden="true" />
                              {q.is_active ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
