import Link from "next/link";
import { BrandLogo } from "@/components/shared/BrandLogo";

export function PublicFooter() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="max-w-sm space-y-2">
          <BrandLogo href="/" />
          <p id="about" className="text-xs leading-5 text-muted-foreground">
            InfraTrack is a public infrastructure asset monitoring and issue
            tracking tool for citizens, taluk administrators, and field workers.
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
              {contactEmail ? (
                <li>
                  Contact:{" "}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-foreground underline-offset-2 hover:underline"
                  >
                    {contactEmail}
                  </a>
                </li>
              ) : null}
              <li>
                InfraTrack is a student project and is not an official
                government service.
              </li>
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
