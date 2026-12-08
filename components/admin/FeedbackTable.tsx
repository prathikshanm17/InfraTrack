"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { updateFeedbackStatusAction } from "@/app/admin/actions";
import { FEEDBACK_STATUS_META } from "@/lib/constants/feedback";
import { cn } from "@/lib/utils";
import type { FeedbackStatus } from "@/types/database";

export interface AdminFeedbackItem {
  id: string;
  area: string;
  landmark: string | null;
  comment: string | null;
  signedPhotoUrl: string | null;
  status: FeedbackStatus;
  admin_note: string | null;
  created_at: string;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  citizen: {
    full_name: string;
    phone: string | null;
  } | null;
  answers: Array<{
    id: string;
    answer: boolean;
    questionText: string;
    sortOrder: number;
  }>;
}

interface CategoryOption {
  id: string;
  name: string;
}

interface FeedbackTableProps {
  initialItems: AdminFeedbackItem[];
  categories: CategoryOption[];
}

type SortKey = "newest" | "oldest" | "most_problems" | "status";

const PAGE_SIZE = 10;

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  // Prevent CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function FeedbackTable({
  initialItems,
  categories,
}: FeedbackTableProps) {
  const router = useRouter();
  const [items, setItems] = useState<AdminFeedbackItem[]>(initialItems);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [areaFilter, setAreaFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | FeedbackStatus>(
    "all"
  );
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<FeedbackStatus>("new");
  const [editNote, setEditNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const distinctAreas = useMemo(
    () =>
      Array.from(new Set(items.map((item) => item.area))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (categoryFilter !== "all" && item.category?.id !== categoryFilter) {
        return false;
      }
      if (areaFilter !== "all" && item.area !== areaFilter) {
        return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      const createdDate = item.created_at.slice(0, 10);
      if (fromDate && createdDate < fromDate) {
        return false;
      }
      if (toDate && createdDate > toDate) {
        return false;
      }
      if (q) {
        const haystack = [
          item.area,
          item.landmark ?? "",
          item.comment ?? "",
          item.citizen?.full_name ?? "",
          item.category?.name ?? "",
          item.admin_note ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "oldest") {
        return a.created_at.localeCompare(b.created_at);
      }
      if (sortBy === "most_problems") {
        const noA = a.answers.filter((ans) => !ans.answer).length;
        const noB = b.answers.filter((ans) => !ans.answer).length;
        return noB - noA || b.created_at.localeCompare(a.created_at);
      }
      if (sortBy === "status") {
        return a.status.localeCompare(b.status);
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [
    items,
    search,
    categoryFilter,
    areaFilter,
    statusFilter,
    fromDate,
    toDate,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
      }
    };
    if (selectedId) {
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }
  }, [selectedId]);

  const openDetailModal = (item: AdminFeedbackItem) => {
    setSelectedId(item.id);
    setEditStatus(item.status);
    setEditNote(item.admin_note ?? "");
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setAreaFilter("all");
    setStatusFilter("all");
    setFromDate("");
    setToDate("");
    setSortBy("newest");
    setPage(1);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    setIsSaving(true);
    try {
      const result = await updateFeedbackStatusAction({
        feedbackId: selectedItem.id,
        status: editStatus,
        adminNote: editNote,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === selectedItem.id
            ? {
                ...item,
                status: editStatus,
                admin_note: editNote.trim() ? editNote.trim() : null,
              }
            : item
        )
      );
      toast.success(result.message);
      setSelectedId(null);
      router.refresh();
    } catch {
      toast.error("Failed to save changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      toast.error("No filtered feedback rows to export.");
      return;
    }

    const headers = [
      "ID",
      "Submitted At",
      "Citizen",
      "Phone",
      "Category",
      "Area",
      "Landmark",
      "Status",
      "YES Answers",
      "NO Answers",
      "Comment",
      "Admin Note",
    ];

    const rows = filteredItems.map((item) => {
      const yesCount = item.answers.filter((a) => a.answer).length;
      const noCount = item.answers.filter((a) => !a.answer).length;
      return [
        escapeCsvCell(item.id),
        escapeCsvCell(item.created_at),
        escapeCsvCell(item.citizen?.full_name ?? "Citizen"),
        escapeCsvCell(item.citizen?.phone ?? ""),
        escapeCsvCell(item.category?.name ?? ""),
        escapeCsvCell(item.area),
        escapeCsvCell(item.landmark ?? ""),
        escapeCsvCell(item.status),
        escapeCsvCell(yesCount),
        escapeCsvCell(noCount),
        escapeCsvCell(item.comment ?? ""),
        escapeCsvCell(item.admin_note ?? ""),
      ].join(",");
    });

    const csv = [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `infratrack-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredItems.length} feedback records to CSV.`);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">
            Submitted Feedback &amp; Resolution Workflow
          </h2>
          <p className="text-xs text-slate-500">
            Filter citizen submissions, inspect answers/photos, update status,
            or export CSV.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-brand-navy px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-navy/90"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV ({filteredItems.length})
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <label htmlFor="admin-feedback-search" className="sr-only">
            Search feedback
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="admin-feedback-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search area, citizen, comment..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-brand-ink focus:border-brand-blue focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-area" className="sr-only">
            Filter by area
          </label>
          <select
            id="filter-area"
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-brand-ink focus:border-brand-blue focus:outline-none"
          >
            <option value="all">All Areas</option>
            {distinctAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | FeedbackStatus);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-brand-ink focus:border-brand-blue focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="under_review">Under Review</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div>
          <label htmlFor="sort-feedback" className="sr-only">
            Sort feedback
          </label>
          <select
            id="sort-feedback"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-brand-ink focus:border-brand-blue focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="most_problems">Sort: Most NO Flags</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>
      </div>

      {/* Date Range & Reset Row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brand-surface/70 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 font-medium text-slate-600">
            <span>From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </label>
          <label className="flex items-center gap-2 font-medium text-slate-600">
            <span>To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 font-semibold text-brand-blue hover:text-brand-blue-dark"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset filters
        </button>
      </div>

      {/* Table */}
      {paginatedItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
          No feedback matches the selected filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Area / Landmark</th>
                <th className="px-4 py-3 font-semibold">Citizen</th>
                <th className="px-4 py-3 font-semibold text-center">NO / Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedItems.map((item) => {
                const statusMeta =
                  FEEDBACK_STATUS_META[item.status] ?? FEEDBACK_STATUS_META.new;
                const noCount = item.answers.filter((a) => !a.answer).length;
                const totalAnswers = item.answers.length;
                const formattedDate = new Intl.DateTimeFormat("en-US", {
                  dateStyle: "medium",
                }).format(new Date(item.created_at));

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {formattedDate}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-brand-navy">
                      {item.category?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-brand-ink">{item.area}</p>
                      {item.landmark && (
                        <p className="text-xs text-slate-500">
                          {item.landmark}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {item.citizen?.full_name ?? "Citizen"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                          noCount > 0
                            ? "bg-red-100 text-red-800"
                            : "bg-emerald-100 text-emerald-800"
                        )}
                      >
                        {noCount} / {totalAnswers}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold",
                          statusMeta.className
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetailModal(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-brand-blue/30 bg-brand-tint/40 px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-brand-blue hover:text-white transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {filteredItems.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredItems.length)} of{" "}
            {filteredItems.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="font-semibold text-brand-navy">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Detail & Status Workflow Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-detail-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3
                  id="feedback-detail-title"
                  className="text-lg font-bold text-brand-navy"
                >
                  {selectedItem.category?.name ?? "Feedback"} —{" "}
                  {selectedItem.area}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Submitted by{" "}
                  <span className="font-semibold">
                    {selectedItem.citizen?.full_name ?? "Citizen"}
                  </span>
                  {selectedItem.citizen?.phone
                    ? ` (${selectedItem.citizen.phone})`
                    : ""}{" "}
                  on{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(selectedItem.created_at))}
                </p>
                {selectedItem.landmark && (
                  <p className="mt-1 text-xs text-slate-500">
                    Landmark: {selectedItem.landmark}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-navy"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  YES / NO Question Responses
                </h4>
                <ul className="mt-2 space-y-2">
                  {[...selectedItem.answers]
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((ans) => (
                      <li
                        key={ans.id}
                        className="flex items-center justify-between gap-3 rounded-lg bg-brand-surface px-3.5 py-2 text-sm"
                      >
                        <span>{ans.questionText}</span>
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
              </div>

              {selectedItem.comment && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Citizen Comment
                  </h4>
                  <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-brand-ink">
                    {selectedItem.comment}
                  </p>
                </div>
              )}

              {selectedItem.signedPhotoUrl && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Attached Photo
                  </h4>
                  <a
                    href={selectedItem.signedPhotoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block overflow-hidden rounded-lg border border-slate-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedItem.signedPhotoUrl}
                      alt={`Evidence photo for ${selectedItem.area}`}
                      className="max-h-56 w-auto object-contain"
                    />
                  </a>
                </div>
              )}

              {/* Status Workflow Form */}
              <form
                onSubmit={handleSaveStatus}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="modal-feedback-status"
                      className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600"
                    >
                      Resolution Status
                    </label>
                    <select
                      id="modal-feedback-status"
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as FeedbackStatus)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none"
                    >
                      <option value="new">New</option>
                      <option value="under_review">Under Review</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-admin-note"
                    className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600"
                  >
                    Admin Note (visible to citizen)
                  </label>
                  <textarea
                    id="modal-admin-note"
                    rows={3}
                    maxLength={1000}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Add inspection findings, assigned crew details, or resolution update..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-blue px-5 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark disabled:opacity-65"
                  >
                    {isSaving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    {isSaving ? "Saving..." : "Save Update"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
