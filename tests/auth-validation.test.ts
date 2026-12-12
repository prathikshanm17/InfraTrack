import { describe, expect, it } from "vitest";
import { getRoleHomePath, getSafeRedirectPath } from "@/lib/auth/guards";
import {
  loginSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/lib/validations/auth";

describe("auth validation & redirect guards", () => {
  it("blocks unsafe open-redirect paths", () => {
    expect(getSafeRedirectPath("https://evil.example", "/citizen")).toBe("/citizen");
    expect(getSafeRedirectPath("//evil.example", "/citizen")).toBe("/citizen");
    expect(getSafeRedirectPath("/admin/complaints", "/citizen")).toBe("/admin/complaints");
  });

  it("maps each role to its home route", () => {
    expect(getRoleHomePath("citizen")).toBe("/citizen");
    expect(getRoleHomePath("admin")).toBe("/admin");
    expect(getRoleHomePath("worker")).toBe("/worker");
  });

  it("validates registerSchema and rejects mismatched passwords", () => {
    const bad = registerSchema.safeParse({
      fullName: "Ananya Rao",
      email: "ananya@bengaluru.in",
      phone: "+91 98450 12345",
      password: "Password123",
      confirmPassword: "DifferentPassword",
    });
    expect(bad.success).toBe(false);

    const good = registerSchema.safeParse({
      fullName: "Ananya Rao",
      email: "ananya@bengaluru.in",
      phone: "+91 98450 12345",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(good.success).toBe(true);
  });

  it("validates login and profile schemas", () => {
    expect(
      loginSchema.safeParse({ email: "bad", password: "123" }).success
    ).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ fullName: "Kiran Shetty", phone: "" }).success
    ).toBe(true);
  });
});
