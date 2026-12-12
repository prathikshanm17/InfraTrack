import { describe, expect, it, vi } from "vitest";
import {
  mapAuthCallbackErrorMessage,
  mapSupabaseAuthError,
} from "@/lib/auth/errors";

describe("auth error mapping", () => {
  it("maps Supabase auth errors to safe, specific messages", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(
      mapSupabaseAuthError(new Error("Invalid login credentials"), "login")
    ).toBe("Incorrect email or password.");

    expect(
      mapSupabaseAuthError(new Error("Email not confirmed"), "login")
    ).toBe("Please confirm your email address before signing in.");

    expect(
      mapSupabaseAuthError({ message: "Too many requests", status: 429 }, "login")
    ).toMatch(/Too many attempts/);

    expect(
      mapSupabaseAuthError(
        new SyntaxError("Unexpected end of JSON input"),
        "register"
      )
    ).toMatch(/temporarily unavailable/);

    expect(
      mapSupabaseAuthError(
        new Error("Database error saving new user"),
        "register"
      )
    ).toMatch(/Account setup could not be completed/);
  });

  it("maps callback error codes cleanly", () => {
    expect(mapAuthCallbackErrorMessage("provider_denied")).toMatch(/cancelled or denied/);
    expect(mapAuthCallbackErrorMessage("expired_link")).toMatch(/expired/);
    expect(mapAuthCallbackErrorMessage("missing_code")).toMatch(/missing/);
    expect(mapAuthCallbackErrorMessage("unknown")).toBeNull();
  });
});
