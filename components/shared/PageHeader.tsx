import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  count,
  countLabel,
  description,
  breadcrumbs,
  action,
  className,
}: {
  title: string;
  count?: number;
  countLabel?: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("border-b border-border pb-4", className)}>
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={`${crumb.label}-${idx}`}>
              {idx > 0 ? (
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : null}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="transition-colors hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] font-semibold leading-8 tracking-tight text-foreground">
              {title}
            </h1>
            {typeof count === "number" ? (
              <span className="rounded-[4px] border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-medium text-secondary-foreground">
                {countLabel
                  ? `${count} ${count === 1 ? countLabel.replace(/s$/, "") : countLabel}`
                  : count}
              </span>
            ) : null}
          </div>
          {description ? (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </header>
  );
}
