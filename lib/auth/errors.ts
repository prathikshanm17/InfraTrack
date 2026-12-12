export type AuthCallbackErrorCode =
  | "provider_denied"
  | "expired_link"
  | "missing_code"
  | "exchange_failed";

export function mapAuthCallbackErrorMessage(code?: string | null): string | null {
  switch (code) {
    case "provider_denied":
      return "Sign-in was cancelled or denied by the authentication provider.";
    case "expired_link":
      return "Your verification or reset link has expired. Please request a new one.";
    case "missing_code":
      return "Verification code is missing from the link. Please try signing in again.";
    case "exchange_failed":
    case "auth_callback_failed":
      return "Could not complete sign-in. Your link may have expired or been used already.";
    default:
      return null;
  }
}

export function mapSupabaseAuthError(
  err: unknown,
  context: string
): string {
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
      ? String((err as { message: unknown }).message)
      : String(err ?? "Unknown authentication error");

  const status =
    typeof err === "object" && err !== null && "status" in err
      ? (err as { status: unknown }).status
      : undefined;

  console.error(`[Auth:${context}]`, { message: rawMessage, status });

  const lower = rawMessage.toLowerCase();

  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    status === 429
  ) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  if (lower.includes("expired") || lower.includes("otp_expired")) {
    return "This link has expired. Please request a new verification or reset link.";
  }
  if (lower.includes("access_denied")) {
    return "Sign-in was cancelled or denied by the provider.";
  }
  if (lower.includes("user already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("database error saving new user")) {
    return "Account setup could not be completed right now. Please try again later.";
  }
  if (
    lower.includes("unexpected end of json input") ||
    lower.includes("fetch failed") ||
    lower.includes("failed to fetch") ||
    lower.includes("enotfound")
  ) {
    return "Authentication service is temporarily unavailable. Please try again in a moment.";
  }

  return "Authentication failed. Please check your details and try again.";
}
