import { beforeEach, describe, expect, it, vi } from "vitest";
import { rateComplaintSchema } from "@/lib/validations/complaints";

const mockVerifyActionRole = vi.fn();
const mockRpc = vi.fn();
const mockAdminComplaintSingle = vi.fn();
const mockAdminComplaintUpdateEq = vi.fn();
const mockWorkerFromTables: string[] = [];

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));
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
  markAllNotificationsAsRead: vi.fn(),
  markNotificationAsRead: vi.fn(),
}));

vi.mock("@/lib/supabase/admin-client", () => ({
  createAdminServiceClient: vi.fn(() => null),
}));

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: vi.fn(() => null),
  getMissingServiceRoleMessage: vi.fn(() => "Missing key"),
}));

vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ isConfigured: true }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => {
      mockWorkerFromTables.push(table);
      if (table === "complaints") {
        return {
          select: () => ({
            eq: () => ({
              single: mockAdminComplaintSingle,
              eq: () => ({
                single: vi.fn(async () => ({
                  data: {
                    id: "c-1",
                    code: "INF-2026-0001",
                    title: "Pothole",
                    description: "Deep pothole",
                    category: "road",
                    status: "closed",
                    priority: "medium",
                    area: "Yelahanka",
                    taluk_id: "t-yelahanka",
                    lat: 13.1,
                    lng: 77.6,
                    sla_due_at: null,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                    citizen_id: "cit-1",
                    assigned_worker_id: "w-1",
                    asset_id: null,
                    work_notes: null,
                    taluks: { name: "Yelahanka" },
                    assets: null,
                    citizen: { full_name: "Asha" },
                  },
                })),
              }),
            }),
          }),
          update: () => ({
            eq: mockAdminComplaintUpdateEq,
          }),
        };
      }
      if (table === "complaint_photos" || table === "status_history") {
        return {
          select: () => ({
            eq: () => ({
              order: vi.fn(async () => ({ data: [] })),
            }),
          }),
          insert: vi.fn(async () => ({ error: null })),
        };
      }
      if (table === "worker_task_ratings") {
        return {
          select: () => ({
            eq: () => ({
              order: vi.fn(async () => ({
                data: [
                  {
                    score: 2,
                    comment: "Still uneven",
                    created_at: new Date().toISOString(),
                  },
                ],
              })),
            }),
          }),
        };
      }
      return {};
    },
  })),
}));

import { adminReopenComplaintAction } from "@/app/admin/actions";
import { rateComplaintAction } from "@/app/citizen/actions";
import { getWorkerTaskDetail } from "@/lib/data/worker";

describe("citizen ratings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWorkerFromTables.length = 0;
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: { id: "cit-1", role: "citizen", fullName: "Asha" },
    });
    mockAdminComplaintUpdateEq.mockResolvedValue({ error: null });
  });

  it("enforces score bounds 1 to 5 and max 500 char comment", () => {
    const id = "a1000000-0000-4000-8000-000000000001";
    expect(rateComplaintSchema.safeParse({ complaintId: id, score: 0 }).success).toBe(false);
    expect(rateComplaintSchema.safeParse({ complaintId: id, score: 6 }).success).toBe(false);
    expect(rateComplaintSchema.safeParse({ complaintId: id, score: 4 }).success).toBe(true);
    expect(
      rateComplaintSchema.safeParse({
        complaintId: id,
        score: 5,
        comment: "a".repeat(501),
      }).success
    ).toBe(false);
  });

  it("calls atomic submit_rating RPC and propagates ownership/closed/duplicate errors", async () => {
    const id = "a1000000-0000-4000-8000-000000000001";

    mockRpc.mockResolvedValueOnce({
      error: { message: "Only the citizen who reported this issue can rate it." },
    });
    const nonOwner = await rateComplaintAction({ complaintId: id, score: 5 });
    expect(nonOwner.ok).toBe(false);

    mockRpc.mockResolvedValueOnce({
      error: { message: "You can only rate a complaint after it is closed." },
    });
    const notClosed = await rateComplaintAction({ complaintId: id, score: 4 });
    expect(notClosed.ok).toBe(false);

    mockRpc.mockResolvedValueOnce({
      error: { message: "You have already rated this closure." },
    });
    const duplicate = await rateComplaintAction({ complaintId: id, score: 4 });
    expect(duplicate.ok).toBe(false);

    mockRpc.mockResolvedValueOnce({ error: null });
    const success = await rateComplaintAction({
      complaintId: id,
      score: 2,
      comment: "Patch settled again",
    });
    expect(success.ok).toBe(true);
    expect(mockRpc).toHaveBeenLastCalledWith("submit_rating", {
      p_complaint_id: id,
      p_score: 2,
      p_comment: "Patch settled again",
    });
  });

  it("blocks non-citizens from rating", async () => {
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: false,
      error: "You do not have permission to perform this action.",
    });
    const res = await rateComplaintAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      score: 5,
    });
    expect(res.ok).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("reads worker task ratings via worker_task_ratings view without citizen contact details", async () => {
    const detail = await getWorkerTaskDetail("c-1", "w-1");
    expect(detail?.rating?.score).toBe(2);
    expect(detail?.rating?.comment).toBe("Still uneven");
    expect(mockWorkerFromTables).toContain("worker_task_ratings");
    expect(mockWorkerFromTables).not.toContain("ratings");
  });

  it("blocks another taluk admin and super admin from reopening a low-rated complaint", async () => {
    mockAdminComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "c-1",
        code: "INF-2026-0001",
        status: "closed",
        citizen_id: "cit-1",
        taluk_id: "t-anekal",
      },
    });
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: true,
      profile: {
        id: "adm-hoskote",
        role: "admin",
        talukId: "t-hoskote",
        isSuperAdmin: false,
      },
    });
    const otherTaluk = await adminReopenComplaintAction("c-1");
    expect(otherTaluk.ok).toBe(false);

    mockAdminComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "c-1",
        code: "INF-2026-0001",
        status: "closed",
        citizen_id: "cit-1",
        taluk_id: "t-anekal",
      },
    });
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: true,
      profile: {
        id: "super-1",
        role: "admin",
        talukId: null,
        isSuperAdmin: true,
      },
    });
    const superAdmin = await adminReopenComplaintAction("c-1");
    expect(superAdmin.ok).toBe(false);
  });
});
