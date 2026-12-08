"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "@/lib/validations/auth";

export interface AuthActionResult {
  success: boolean;
  message: string;
  redirectTo?: string;
  requiresEmailConfirmation?: boolean;
  fieldErrors?: Record<string, string[]>;
}

function getSafeRedirectPath(rawRedirect?: string | null): string | null {
  if (!rawRedirect) return null;
  if (!rawRedirect.startsWith("/") || rawRedirect.startsWith("//")) {
    return null;
  }
  return rawRedirect;
}

export async function registerAction(
  input: RegisterInput
): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createClient();
    const { fullName, email, phone, password } = parsed.data;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
        },
      },
    });

    if (error) {
      return {
        success: false,
        message: error.message,
      };
    }

    // If email confirmation is disabled in Supabase, a session is immediately active
    if (data.session) {
      revalidatePath("/", "layout");
      return {
        success: true,
        message: "Account created successfully! Welcome to InfraTrack.",
        redirectTo: "/feedback",
      };
    }

    return {
      success: true,
      message:
        "Account created! Please check your email to confirm your address before signing in.",
      requiresEmailConfirmation: true,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to create account right now. Please try again.";
    return {
      success: false,
      message,
    };
  }
}

export async function loginAction(
  input: LoginInput,
  rawRedirect?: string | null
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please enter a valid email and password.",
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

    if (error) {
      return {
        success: false,
        message: error.message,
      };
    }

    let role: "citizen" | "admin" = "citizen";
    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();
      if (profile?.role === "admin") {
        role = "admin";
      }
    }

    const safeRedirect = getSafeRedirectPath(rawRedirect);
    const defaultRedirect = role === "admin" ? "/admin" : "/feedback";
    const destination =
      safeRedirect && !(safeRedirect.startsWith("/admin") && role !== "admin")
        ? safeRedirect
        : defaultRedirect;

    revalidatePath("/", "layout");
    return {
      success: true,
      message: "Signed in successfully.",
      redirectTo: destination,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to sign in right now. Please try again.";
    return {
      success: false,
      message,
    };
  }
}

export async function logoutAction(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore sign-out errors if env is unconfigured; still redirect home
  }
  revalidatePath("/", "layout");
  redirect("/");
}
