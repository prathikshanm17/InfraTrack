// @vitest-environment node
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

describe("updateSession role-based route guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  it("redirects unauthenticated visitors on /citizen, /admin, /worker to /login", async () => {
    for (const path of ["/citizen", "/admin/complaints", "/worker"]) {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });
      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = await updateSession(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        `http://localhost:3000/login?redirect=${encodeURIComponent(path)}`
      );
    }
  });

  it("blocks citizen from /admin and /worker and sends them to /citizen", async () => {
    for (const path of ["/admin", "/worker"]) {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: "c-1" } } });
      mockSingle.mockResolvedValueOnce({ data: { role: "citizen" } });

      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = await updateSession(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/citizen");
    }
  });

  it("blocks worker from /admin and allows worker on /worker", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "w-1" } } });
    mockSingle.mockResolvedValueOnce({ data: { role: "worker" } });
    const adminReq = new NextRequest("http://localhost:3000/admin");
    const adminRes = await updateSession(adminReq);
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get("location")).toBe("http://localhost:3000/worker");

    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "w-1" } } });
    mockSingle.mockResolvedValueOnce({ data: { role: "worker" } });
    const workerReq = new NextRequest("http://localhost:3000/worker");
    const workerRes = await updateSession(workerReq);
    expect(workerRes.status).toBe(200);
  });

  it("redirects signed-in admin away from /login to /admin", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "a-1" } } });
    mockSingle.mockResolvedValueOnce({ data: { role: "admin" } });

    const req = new NextRequest("http://localhost:3000/login");
    const res = await updateSession(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/admin");
  });
});
