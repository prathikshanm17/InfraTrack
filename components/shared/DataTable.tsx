"use client";

import * as React from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, Rows3, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  searchPlaceholder = "Filter records...",
  searchValue,
  onSearchChange,
  filterFn,
  rowActions,
  onRowClick,
  selectedRowId,
  loading = false,
  emptyState,
  pageSize = 10,
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  filterFn?: (row: T, query: string) => boolean;
  rowActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  selectedRowId?: string | null;
  loading?: boolean;
  emptyState?: React.ReactNode;
  pageSize?: number;
}) {
  const [internalQuery, setInternalQuery] = React.useState("");
  const query = searchValue !== undefined ? searchValue : internalQuery;
  const setQuery = onSearchChange ?? setInternalQuery;

  const [sortKey, setSortKey] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const [density, setDensity] = React.useState<"comfortable" | "compact">(
    "comfortable"
  );
  const [page, setPage] = React.useState(1);

  const filtered = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || !filterFn) return data;
    return data.filter((row) => filterFn(row, trimmed));
  }, [data, query, filterFn]);

  const sorted = React.useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const getVal = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  React.useEffect(() => {
    setPage(1);
  }, [query]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {filterFn ? (
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-3 h-4 w-4 text-muted-foreground sm:top-2.5"
              strokeWidth={1.75}
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="pl-8"
            />
          </div>
        ) : (
          <div />
        )}

        <div className="hidden items-center gap-2 md:flex">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setDensity((prev) =>
                prev === "comfortable" ? "compact" : "comfortable"
              )
            }
            aria-label="Toggle table density"
          >
            <Rows3 className="h-4 w-4" strokeWidth={1.75} />
            <span>{density === "compact" ? "Compact" : "Comfortable"}</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 rounded-[4px] border border-border bg-card p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        emptyState ?? (
          <div className="rounded-[4px] border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No matching records found.
          </div>
        )
      ) : (
        <>
          {/* Mobile Stacked List (<768px) */}
          <div className="space-y-3 md:hidden">
            {pageRows.map((row) => {
              const id = getRowId(row);
              const firstCol = columns[0];
              const statusCol = columns.find((c) => c.key === "status") ?? columns[2];
              const remainingCols = columns.filter(
                (c) => c !== firstCol && c !== statusCol
              );

              return (
                <div
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "space-y-2.5 rounded-[4px] border border-border bg-card p-3.5",
                    onRowClick && "cursor-pointer",
                    selectedRowId === id && "bg-primary/5"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>{firstCol?.render(row)}</div>
                    {statusCol ? <div>{statusCol.render(row)}</div> : null}
                  </div>

                  <div className="space-y-1.5">
                    {remainingCols.map((col) => (
                      <div key={col.key} className="text-sm">
                        {col.render(row)}
                      </div>
                    ))}
                  </div>

                  {rowActions ? (
                    <div
                      className="pt-1 [&>*]:w-full"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {rowActions(row)}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Table (>=768px) */}
          <div className="hidden overflow-x-auto rounded-[4px] border border-border bg-card md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn(
                        "whitespace-nowrap px-3 py-2.5 font-medium",
                        col.className
                      )}
                    >
                      {col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 transition-colors duration-[120ms] hover:text-foreground"
                        >
                          <span>{col.header}</span>
                          <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                  {rowActions ? (
                    <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((row) => {
                  const id = getRowId(row);
                  const isSelected = selectedRowId === id;
                  return (
                    <tr
                      key={id}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        "transition-colors duration-[120ms]",
                        onRowClick && "cursor-pointer hover:bg-secondary/40",
                        isSelected && "bg-primary/5"
                      )}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            "px-3 align-middle",
                            density === "compact" ? "py-2" : "py-3",
                            col.className
                          )}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                      {rowActions ? (
                        <td
                          className={cn(
                            "px-3 text-right align-middle",
                            density === "compact" ? "py-2" : "py-3"
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {rowActions(row)}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {sorted.length > pageSize ? (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing {(safePage - 1) * pageSize + 1} to{" "}
            {Math.min(safePage * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <span className="px-2 font-mono">
              {safePage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
