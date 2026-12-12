import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupabaseEnv, requireSupabaseEnv } from "@/lib/env";

describe("env handling", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns isConfigured=false in non-production when env vars are missing", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const env = getSupabaseEnv();
    expect(env.isConfigured).toBe(false);
    expect(() => requireSupabaseEnv()).toThrow(/Missing NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("throws in production when env vars are missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    expect(() => getSupabaseEnv()).toThrow(/production/);
  });

  it("returns configured env when valid values are provided", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key-123");

    const env = getSupabaseEnv();
    expect(env).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key-123",
      isConfigured: true,
    });
  });
});
