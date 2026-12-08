import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const mockGetUser = vi.fn();
const mockSingle = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: mockSingle,
        })),
      })),
    })),
  })),
}));

describe("updateSession route protection middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it("redirects unauthenticated visitors on /feedback to /login", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });

    const req = new NextRequest("http://localhost:3000/feedback");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?redirect=%2Ffeedback"
    );
  });

  it("redirects unauthenticated visitors on /admin/* to /login", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });

    const req = new NextRequest("http://localhost:3000/admin/questions");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?redirect=%2Fadmin%2Fquestions"
    );
  });

  it("blocks citizen users from /admin/* and redirects to /?error=admin_required", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-citizen-1" } },
    });
    mockSingle.mockResolvedValueOnce({
      data: { role: "citizen" },
    });

    const req = new NextRequest("http://localhost:3000/admin");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/?error=admin_required"
    );
  });

  it("allows admin users to access /admin/*", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-admin-1" } },
    });
    mockSingle.mockResolvedValueOnce({
      data: { role: "admin" },
    });

    const req = new NextRequest("http://localhost:3000/admin/users");
    const res = await updateSession(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("redirects signed-in citizens away from /login to /feedback", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-citizen-1" } },
    });
    mockSingle.mockResolvedValueOnce({
      data: { role: "citizen" },
    });

    const req = new NextRequest("http://localhost:3000/login");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/feedback"
    );
  });
});
