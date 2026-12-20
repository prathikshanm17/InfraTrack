"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mapSupabaseAuthError } from "@/lib/auth/errors";
import { getRoleHomePath, getSafeRedirectPath } from "@/lib/auth/guards";
import {
  getCurrentUserProfile,
  updateOwnProfile,
} from "@/lib/data/profiles";
import { getSiteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ProfileUpdateInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "@/lib/validations/auth";
import type { ActionResult } from "@/types/action";
import type { UserRole } from "@/types/domain";

export async function registerAction(
  input: RegisterInput
): Promise<
  ActionResult<{
    redirectTo?: string;
    requiresEmailConfirmation: boolean;
    message: string;
  }>
> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createClient();
    const { fullName, email, phone, password } = parsed.data;

    // New signups are always provisioned as 'citizen' by the DB trigger.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/citizen`,
        data: {
          full_name: fullName,
          phone: phone ?? null,
        },
      },
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "register"),
      };
    }

    if (data.session) {
      revalidatePath("/", "layout");
      return {
        ok: true,
        data: {
          redirectTo: "/citizen",
          requiresEmailConfirmation: false,
          message: "Account created. Redirecting to your citizen dashboard.",
        },
      };
    }

    return {
      ok: true,
      data: {
        requiresEmailConfirmation: true,
        message: "Check your email to confirm your account.",
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: mapSupabaseAuthError(err, "register:exception"),
    };
  }
}

export async function loginAction(
  input: LoginInput,
  rawRedirect?: string | null
): Promise<ActionResult<{ redirectTo: string; role: UserRole }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createClient();
    const { email, password } = parsed.data;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return {
        ok: false,
        error: mapSupabaseAuthError(
          error ?? new Error("Invalid login credentials"),
          "login"
        ),
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_super_admin")
      .eq("id", data.user.id)
      .single();

    if (profileError) {
      console.error("[Auth:login:profile]", {
        message: profileError.message,
        code: profileError.code,
      });
    }

    const role: UserRole =
      profile?.role === "admin" || profile?.role === "worker"
        ? profile.role
        : "citizen";
    const isSuperAdmin = role === "admin" && Boolean(profile?.is_super_admin);

    const roleHome = getRoleHomePath(role, isSuperAdmin);
    const safeRedirect = getSafeRedirectPath(rawRedirect, roleHome);

    const isDisallowedSuperAdmin =
      safeRedirect.startsWith("/super-admin") && !isSuperAdmin;
    const isDisallowedAdmin =
      safeRedirect.startsWith("/admin") && (role !== "admin" || isSuperAdmin);
    const isDisallowedWorker =
      safeRedirect.startsWith("/worker") && role !== "worker";
    const isDisallowedCitizen =
      safeRedirect.startsWith("/citizen") && role !== "citizen";

    const destination =
      isDisallowedSuperAdmin ||
      isDisallowedAdmin ||
      isDisallowedWorker ||
      isDisallowedCitizen
        ? roleHome
        : safeRedirect;

    revalidatePath("/", "layout");
    return {
      ok: true,
      data: {
        redirectTo: destination,
        role,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: mapSupabaseAuthError(err, "login:exception"),
    };
  }
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput
): Promise<ActionResult<{ message: string }>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email address.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
      }
    );

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "forgotPassword"),
      };
    }

    return {
      ok: true,
      data: {
        message:
          "If an account exists for that email, a password reset link has been sent.",
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: mapSupabaseAuthError(err, "forgotPassword:exception"),
    };
  }
}

export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<ActionResult<{ message: string }>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted password fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        ok: false,
        error: "Your reset session has expired. Request a new reset link.",
      };
    }

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
      data: {
        must_change_password: false,
      },
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "resetPassword"),
      };
    }

    await supabase
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", user.id);

    return {
      ok: true,
      data: { message: "Password updated. You can now continue." },
    };
  } catch (err) {
    return {
      ok: false,
      error: mapSupabaseAuthError(err, "resetPassword:exception"),
    };
  }
}

export async function updateProfileAction(
  input: ProfileUpdateInput
): Promise<ActionResult<{ message: string }>> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please check your profile details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const profile = await getCurrentUserProfile();
    if (!profile) {
      return { ok: false, error: "Authentication required." };
    }

    const res = await updateOwnProfile({
      userId: profile.id,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
    });

    if (!res.ok) {
      console.error("[Auth:updateProfile]", { error: res.error });
      return { ok: false, error: "Unable to save profile changes." };
    }

    revalidatePath("/", "layout");
    return { ok: true, data: { message: "Profile updated." } };
  } catch (err) {
    return {
      ok: false,
      error: mapSupabaseAuthError(err, "updateProfile:exception"),
    };
  }
}

export async function logoutAction(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (err) {
    console.error("[Auth:logout:exception]", err);
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
