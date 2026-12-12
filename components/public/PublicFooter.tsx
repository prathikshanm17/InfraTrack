import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="max-w-sm space-y-2">
          <BrandLogo href="/" />
          <p id="about" className="text-xs leading-5 text-muted-foreground">
            InfraTrack is a municipal infrastructure asset monitoring and issue
            tracking console for citizens, engineers, and field crews.
          </p>
        </div>

        <div className="flex flex-wrap gap-8 text-xs">
          <div className="space-y-1.5">
            <p className="font-semibold text-foreground">About</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <Link href="/issues" className="hover:text-foreground">
                  Issue map
                </Link>
              </li>
              <li>
                <Link href="/assets" className="hover:text-foreground">
                  Public assets
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-foreground">
                  Track a complaint
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-foreground">Contact</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>Operations desk: contact@infratrack.in</li>
              <li>Bengaluru Municipal Infrastructure Division</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-foreground">Legal &amp; account</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <Link href="/privacy" className="hover:text-foreground">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-foreground">
                  Terms of use
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground">
                  Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-foreground">
                  Register
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
