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

const ROLE_ROUTE_PREFIXES: Array<{ prefix: string; role: UserRole }> = [
  { prefix: "/citizen", role: "citizen" },
  { prefix: "/admin", role: "admin" },
  { prefix: "/worker", role: "worker" },
];

const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function normalizeRole(raw: unknown): UserRole {
  if (
    raw === "admin" ||
    raw === "super_admin" ||
    raw === "worker" ||
    raw === "citizen"
  ) {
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
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single();

    const userRole = normalizeRole(profile?.role);
    const homePath = getRoleHomePath(userRole);

    const isAllowedOnGuard =
      matchedGuard &&
      (userRole === matchedGuard.role ||
        (matchedGuard.role === "admin" && userRole === "super_admin"));

    if (matchedGuard && !isAllowedOnGuard) {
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
