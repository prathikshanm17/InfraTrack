import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getRoleHomePath, getSafeRedirectPath } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/domain";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as EmailOtpType | null;
  const providerError = searchParams.get("error");
  const providerErrorDesc = searchParams.get("error_description");
  const safeNext = getSafeRedirectPath(searchParams.get("next"), "");

  if (providerError) {
    console.error("[Auth:callback:provider_error]", {
      error: providerError,
      description: providerErrorDesc,
    });
    const codeParam =
      providerError === "access_denied" ? "provider_denied" : "expired_link";
    return NextResponse.redirect(`${origin}/login?error=${codeParam}`);
  }

  try {
    const supabase = await createClient();

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        console.error("[Auth:callback:exchangeCodeForSession]", {
          message: error.message,
          status: error.status,
        });
        const isExpired = error.message.toLowerCase().includes("expired");
        return NextResponse.redirect(
          `${origin}/login?error=${isExpired ? "expired_link" : "exchange_failed"}`
        );
      }

      if (safeNext) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }

      // Redirect by user's profile role when no explicit `next` was requested
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, is_super_admin")
          .eq("id", data.user.id)
          .single();
        const role: UserRole =
          profile?.role === "admin" || profile?.role === "worker"
            ? profile.role
            : "citizen";
        const isSuperAdmin =
          role === "admin" && Boolean(profile?.is_super_admin);
        return NextResponse.redirect(
          `${origin}${getRoleHomePath(role, isSuperAdmin)}`
        );
      }

      return NextResponse.redirect(`${origin}/citizen`);
    }

    if (tokenHash && otpType) {
      const { error } = await supabase.auth.verifyOtp({
        type: otpType,
        token_hash: tokenHash,
      });
      if (error) {
        console.error("[Auth:callback:verifyOtp]", {
          message: error.message,
          status: error.status,
        });
        return NextResponse.redirect(
          `${origin}/login?error=expired_link`
        );
      }

      return NextResponse.redirect(`${origin}${safeNext || "/citizen"}`);
    }

    console.error("[Auth:callback:missing_code]", {
      search: request.nextUrl.search,
    });
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  } catch (err) {
    console.error("[Auth:callback:exception]", err);
    return NextResponse.redirect(`${origin}/login?error=exchange_failed`);
  }
}
