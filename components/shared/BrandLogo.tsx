import Link from "next/link";

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center gap-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-primary"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M3 17H21" stroke="white" strokeWidth="1.8" strokeLinecap="square" />
          <path
            d="M5 17C5 12 8.2 9 12 9C15.8 9 19 12 19 17"
            stroke="white"
            strokeWidth="1.8"
            strokeLinecap="square"
          />
          <path d="M8.5 17V13" stroke="white" strokeWidth="1.5" />
          <path d="M15.5 17V13" stroke="white" strokeWidth="1.5" />
        </svg>
        <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-[1px] bg-[hsl(var(--alert-orange))]" />
      </span>
      <span className="text-base font-semibold tracking-tight text-foreground">
        InfraTrack
      </span>
    </Link>
  );
}
