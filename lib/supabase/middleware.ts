import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const CITIZEN_PROTECTED_PREFIXES = ["/feedback", "/my-feedback"];
const AUTH_ROUTES = ["/login", "/register"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Allow public browsing if env vars are not configured yet during setup
  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always validate the session via getUser() on the server
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAdminRoute = matchesPrefix(pathname, "/admin");
  const isCitizenRoute = CITIZEN_PROTECTED_PREFIXES.some((prefix) =>
    matchesPrefix(pathname, prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) =>
    matchesPrefix(pathname, route)
  );

  // Unauthenticated access to protected routes -> redirect to /login
  if (!user && (isAdminRoute || isCitizenRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Admin route protection -> verify role === 'admin' in profiles
  if (user && isAdminRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.searchParams.set("error", "admin_required");
      return NextResponse.redirect(homeUrl);
    }
  }

  // Redirect already-signed-in users away from /login and /register
  if (user && isAuthRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const destinationUrl = request.nextUrl.clone();
    destinationUrl.pathname =
      profile?.role === "admin" ? "/admin" : "/feedback";
    destinationUrl.search = "";
    return NextResponse.redirect(destinationUrl);
  }

  return supabaseResponse;
}
