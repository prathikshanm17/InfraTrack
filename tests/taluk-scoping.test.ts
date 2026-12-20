import { beforeEach, describe, expect, it, vi } from "vitest";

const mockVerifyActionRole = vi.fn();
const mockComplaintSingle = vi.fn();
const mockWorkerSingle = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined, set: vi.fn() })),
}));
vi.mock("@/lib/data/profiles", () => ({
  verifyActionRole: (...args: unknown[]) => mockVerifyActionRole(...args),
}));
vi.mock("@/lib/data/admin", () => ({
  SUPER_ADMIN_TALUK_COOKIE: "infratrack_admin_taluk",
  recordAuditLog: vi.fn(),
}));
vi.mock("@/lib/data/notifications", () => ({
  createNotificationRecord: vi.fn(),
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: vi.fn(() => null),
  getMissingServiceRoleMessage: vi.fn(() => "Missing key"),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: (table: string) => {
      if (table === "complaints") {
        return {
          select: () => ({
            eq: () => ({
              single: mockComplaintSingle,
            }),
          }),
        };
      }
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: mockWorkerSingle,
              }),
            }),
          }),
        };
      }
      return {};
    },
  })),
}));

import {
  adminCloseComplaintAction,
  assignWorkerAction,
} from "@/app/admin/actions";

describe("taluk scoping server checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "admin-hoskote",
        role: "admin",
        talukId: "t-hoskote",
        talukName: "Hoskote",
        isSuperAdmin: false,
      },
    });
  });

  it("blocks Hoskote admin from assigning a complaint in Anekal", async () => {
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "c-anekal",
        code: "INF-2026-0001",
        status: "pending",
        citizen_id: "cit-1",
        title: "Road damage",
        assigned_worker_id: null,
        taluk_id: "t-anekal",
      },
    });
    mockWorkerSingle.mockResolvedValueOnce({
      data: {
        id: "w-1",
        full_name: "Worker One",
        role: "worker",
        taluk_id: "t-hoskote",
      },
    });

    const res = await assignWorkerAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      workerId: "b1000000-0000-4000-8000-000000000001",
      priority: "medium",
      slaDueAt: "",
      internalNote: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/another taluk/i);
    }
  });

  it("blocks Hoskote admin from closing a complaint in Anekal", async () => {
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "c-anekal",
        code: "INF-2026-0001",
        status: "completed",
        citizen_id: "cit-1",
        taluk_id: "t-anekal",
      },
    });

    const res = await adminCloseComplaintAction(
      "a1000000-0000-4000-8000-000000000001"
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/another taluk/i);
    }
  });

  it("blocks assigning a worker across taluks even for super admin", async () => {
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: true,
      profile: {
        id: "super-1",
        role: "admin",
        talukId: null,
        talukName: null,
        isSuperAdmin: true,
      },
    });

    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "c-dev",
        code: "INF-2026-0002",
        status: "pending",
        citizen_id: "cit-1",
        title: "Light out",
        assigned_worker_id: null,
        taluk_id: "t-devanahalli",
      },
    });
    mockWorkerSingle.mockResolvedValueOnce({
      data: {
        id: "w-anekal",
        full_name: "Anekal Worker",
        role: "worker",
        taluk_id: "t-anekal",
      },
    });

    const res = await assignWorkerAction({
      complaintId: "a1000000-0000-4000-8000-000000000002",
      workerId: "b1000000-0000-4000-8000-000000000002",
      priority: "high",
      slaDueAt: "",
      internalNote: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/Super administrators cannot access/i);
    }
  });
});
