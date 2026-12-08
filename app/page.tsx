import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, ShieldAlert } from "lucide-react";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";
import { CategoryIcon } from "@/components/CategoryIcon";
import { getCurrentUserSummary } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

interface CategoryCardItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
}

const FALLBACK_CATEGORIES: CategoryCardItem[] = [
  {
    id: "roads",
    name: "Roads",
    slug: "roads",
    icon: "Route",
    description:
      "Report potholes, road markings, waterlogging, and repair delays.",
  },
  {
    id: "streetlights",
    name: "Streetlights",
    slug: "streetlights",
    icon: "Lightbulb",
    description:
      "Monitor nighttime lighting coverage and faulty streetlight repairs.",
  },
  {
    id: "drinking-water",
    name: "Drinking Water",
    slug: "drinking-water",
    icon: "Droplets",
    description:
      "Track water supply regularity, clarity, pressure, and pipeline leaks.",
  },
  {
    id: "drainage",
    name: "Drainage",
    slug: "drainage",
    icon: "Waves",
    description:
      "Report drain blockages, rain overflow, and routine drain cleaning.",
  },
  {
    id: "garbage-collection",
    name: "Garbage Collection",
    slug: "garbage-collection",
    icon: "Trash2",
    description:
      "Check pickup regularity, public bin availability, and waste segregation.",
  },
  {
    id: "public-parks",
    name: "Public Parks",
    slug: "public-parks",
    icon: "Trees",
    description:
      "Evaluate park cleanliness, play equipment/seating, and safety lighting.",
  },
];

const PREFERRED_ORDER = [
  "roads",
  "streetlights",
  "drinking-water",
  "drainage",
  "garbage-collection",
  "public-parks",
];

async function getHomeCategories(): Promise<{
  categories: CategoryCardItem[];
  usingFallback: boolean;
}> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return { categories: FALLBACK_CATEGORIES, usingFallback: true };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, icon, description");

    if (error || !data || data.length === 0) {
      return { categories: FALLBACK_CATEGORIES, usingFallback: true };
    }

    const sorted = [...data].sort((a, b) => {
      const idxA = PREFERRED_ORDER.indexOf(a.slug);
      const idxB = PREFERRED_ORDER.indexOf(b.slug);
      if (idxA === -1 && idxB === -1) return a.name.localeCompare(b.name);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

    return { categories: sorted, usingFallback: false };
  } catch {
    return { categories: FALLBACK_CATEGORIES, usingFallback: true };
  }
}

interface HomePageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const [user, { categories }, params] = await Promise.all([
    getCurrentUserSummary(),
    getHomeCategories(),
    searchParams,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface text-brand-ink">
      <NavbarServer />

      <main className="flex-1">
        {params.error === "admin_required" && (
          <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                Administrator access is required to view the admin dashboard.
              </span>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="bg-brand-tint px-4 py-16 text-center sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-navy shadow-sm">
              Public Infrastructure Asset Monitoring System
            </p>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-brand-navy sm:text-5xl">
              InfraTrack
            </h1>
            <p className="mt-2 text-lg font-semibold text-brand-blue sm:text-xl">
              Your voice matters — monitor and improve neighborhood infrastructure
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
              Answer quick YES/NO checks on roads, streetlights, drinking water,
              drainage, garbage collection, and public parks so local authorities
              can identify problem areas and act faster.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/feedback"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-blue px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
              >
                Give Feedback
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              {user ? (
                <>
                  <Link
                    href="/my-feedback"
                    className="inline-flex items-center gap-2 rounded-lg border border-brand-navy/20 bg-white px-6 py-3.5 text-sm font-bold text-brand-navy shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
                  >
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                    My Feedback
                  </Link>
                  {user.role === "admin" && (
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2"
                    >
                      Admin Dashboard
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center rounded-lg bg-brand-navy px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2"
                  >
                    Register
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-lg border border-brand-navy/20 bg-white px-6 py-3.5 text-sm font-bold text-brand-navy shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
                  >
                    Login
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Categories Grid */}
        <section
          id="services"
          aria-labelledby="services-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
        >
          <div className="text-center">
            <h2
              id="services-heading"
              className="text-2xl font-bold text-brand-navy sm:text-3xl"
            >
              What Can You Monitor?
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
              Pick any public service category below to submit a structured
              YES/NO condition report for your locality.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/feedback?category=${encodeURIComponent(category.slug)}`}
                className="group flex flex-col rounded-xl border border-slate-200/80 bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-blue/40 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-tint text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
                  <CategoryIcon name={category.icon} className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-brand-navy group-hover:text-brand-blue">
                  {category.name}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  {category.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
                  Report condition
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="border-t border-slate-200 bg-white px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center text-2xl font-bold text-brand-navy sm:text-3xl">
              How InfraTrack Works
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  step: "1. Register & Sign In",
                  detail:
                    "Create a citizen account in under a minute so your neighborhood reports are verified and trackable.",
                },
                {
                  step: "2. Answer YES/NO Checks",
                  detail:
                    "Select an infrastructure category, enter your area/ward, answer 4 simple questions, and optionally attach a photo.",
                },
                {
                  step: "3. Authorities Take Action",
                  detail:
                    "Administrators spot high-problem areas on live dashboards and update issue status from review to resolution.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-brand-surface p-6"
                >
                  <div className="flex items-center gap-2 text-brand-blue font-bold">
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{item.step}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
