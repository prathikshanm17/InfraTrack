import Link from "next/link";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-12">
        <div className="w-full space-y-4 rounded-[4px] border border-border bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Error 404
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="text-sm text-muted-foreground">
            The page or complaint record you requested does not exist or may
            have moved.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild size="sm">
              <Link href="/">Return home</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/track">Track a complaint</Link>
            </Button>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
