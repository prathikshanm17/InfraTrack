import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-brand-navy text-white mt-auto">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left">
        <div>
          <p className="font-bold text-base">
            InfraTrack – Public Infrastructure Asset Monitoring System
          </p>
          <p className="mt-1 text-sm text-blue-100">
            Building safer, cleaner, and better-maintained communities together.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-sm font-medium text-blue-100">
          <Link href="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <Link href="/feedback" className="hover:text-white transition-colors">
            Give Feedback
          </Link>
          <Link href="/login" className="hover:text-white transition-colors">
            Login
          </Link>
          <Link href="/register" className="hover:text-white transition-colors">
            Register
          </Link>
        </div>
      </div>
    </footer>
  );
}
