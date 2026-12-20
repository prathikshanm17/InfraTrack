import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getRoleHomePath } from "@/lib/auth/guards";
import { getSupabaseEnv } from "@/lib/env";
import type { UserRole } from "@/types/domain";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

const ROLE_ROUTE_PREFIXES: Array<{
  prefix: string;
  role: UserRole;
  superAdminOnly?: boolean;
  disallowSuperAdmin?: boolean;
}> = [
  { prefix: "/citizen", role: "citizen" },
  { prefix: "/super-admin", role: "admin", superAdminOnly: true },
  { prefix: "/admin", role: "admin", disallowSuperAdmin: true },
  { prefix: "/worker", role: "worker" },
];

const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === "admin" || raw === "worker" || raw === "citizen") {
    return raw;
  }
  return "citizen";
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const env = getSupabaseEnv();
  if (!env.isConfigured) {
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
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

  // Validate session on the server (prefer local getClaims when available, fallback to getUser)
  const authApi = supabase.auth as unknown as {
    getClaims?: () => Promise<{ data?: { claims?: { sub?: string } } | null }>;
    getUser: typeof supabase.auth.getUser;
  };
  let userId: string | null = null;
  if (typeof authApi.getClaims === "function") {
    const claimsRes = await authApi.getClaims();
    userId = claimsRes.data?.claims?.sub ?? null;
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  }

  const { pathname } = request.nextUrl;
  const matchedGuard = ROLE_ROUTE_PREFIXES.find((entry) =>
    matchesPrefix(pathname, entry.prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) =>
    matchesPrefix(pathname, route)
  );

  const redirectWithCookies = (url: URL) => {
    const redirectRes = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectRes.cookies.set(cookie);
    });
    return redirectRes;
  };

  if (!userId && matchedGuard) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname);
    return redirectWithCookies(loginUrl);
  }

  if (userId && (matchedGuard || isAuthRoute)) {
    // Confirm the session is still valid on Supabase Auth before redirecting away from /login
    // or trusting a stale JWT claim, preventing /login <-> dashboard redirect loops.
    const userRes = await supabase.auth.getUser();
    const verifiedId =
      userRes === undefined ? userId : (userRes.data?.user?.id ?? null);

    if (!verifiedId) {
      if (matchedGuard) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/login";
        loginUrl.searchParams.set("redirect", pathname);
        return redirectWithCookies(loginUrl);
      }
      return supabaseResponse;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_super_admin")
      .eq("id", verifiedId)
      .single();

    const userRole = normalizeRole(profile?.role);
    const isSuperAdmin = userRole === "admin" && Boolean(profile?.is_super_admin);
    const homePath = getRoleHomePath(userRole, isSuperAdmin);

    if (
      matchedGuard &&
      (userRole !== matchedGuard.role ||
        (matchedGuard.superAdminOnly && !isSuperAdmin) ||
        (matchedGuard.disallowSuperAdmin && isSuperAdmin))
    ) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = homePath;
      redirectUrl.search = "";
      return redirectWithCookies(redirectUrl);
    }

    if (isAuthRoute) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = homePath;
      redirectUrl.search = "";
      return redirectWithCookies(redirectUrl);
    }
  }

  return supabaseResponse;
}
