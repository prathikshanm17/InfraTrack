import { beforeEach, describe, expect, it, vi } from "vitest";
import { rateComplaintSchema } from "@/lib/validations/complaints";

const mockVerifyActionRole = vi.fn();
const mockComplaintSingle = vi.fn();
const mockClosedHistoryCount = vi.fn();
const mockExistingRatingMaybeSingle = vi.fn();
const mockRatingInsert = vi.fn();
const mockHistoryInsert = vi.fn();
const mockAdminProfiles = vi.fn();
const mockCreateNotification = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/data/profiles", () => ({
  verifyActionRole: (...args: unknown[]) => mockVerifyActionRole(...args),
}));

vi.mock("@/lib/data/notifications", () => ({
  createNotificationRecord: (...args: unknown[]) =>
    mockCreateNotification(...args),
  markAllNotificationsAsRead: vi.fn(),
  markNotificationAsRead: vi.fn(),
}));

vi.mock("@/lib/supabase/admin-client", () => ({
  createAdminServiceClient: vi.fn(() => null),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: (table: string) => {
      if (table === "complaints") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: mockComplaintSingle,
              }),
            }),
          }),
        };
      }
      if (table === "status_history") {
        return {
          select: () => ({
            eq: () => ({
              eq: mockClosedHistoryCount,
            }),
          }),
          insert: mockHistoryInsert,
        };
      }
      if (table === "ratings") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: mockExistingRatingMaybeSingle,
              }),
            }),
          }),
          insert: mockRatingInsert,
        };
      }
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              or: mockAdminProfiles,
            }),
          }),
        };
      }
      return {};
    },
  })),
}));

import { rateComplaintAction } from "@/app/citizen/actions";

describe("citizen ratings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: { id: "cit-1", role: "citizen", fullName: "Asha" },
    });
    mockHistoryInsert.mockResolvedValue({ error: null });
    mockAdminProfiles.mockResolvedValue({ data: [{ id: "adm-1" }] });
    mockCreateNotification.mockResolvedValue(undefined);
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

  it("blocks non-owning citizens from rating", async () => {
    mockComplaintSingle.mockResolvedValueOnce({ data: null });
    const res = await rateComplaintAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      score: 5,
    });
    expect(res.ok).toBe(false);
  });

  it("blocks rating on non-closed issues", async () => {
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "a1000000-0000-4000-8000-000000000001",
        code: "INF-2026-4087",
        status: "completed",
        assigned_worker_id: "w-1",
      },
    });
    const res = await rateComplaintAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      score: 4,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("closed");
    }
  });

  it("blocks duplicate rating for the same closure", async () => {
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "a1000000-0000-4000-8000-000000000001",
        code: "INF-2026-4087",
        status: "closed",
        assigned_worker_id: "w-1",
      },
    });
    mockClosedHistoryCount.mockResolvedValueOnce({ count: 1 });
    mockExistingRatingMaybeSingle.mockResolvedValueOnce({
      data: { id: "r-existing" },
    });

    const res = await rateComplaintAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      score: 3,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("already rated");
    }
  });

  it("saves rating, writes timeline history, and notifies admins", async () => {
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: "a1000000-0000-4000-8000-000000000001",
        code: "INF-2026-4087",
        status: "closed",
        assigned_worker_id: "w-1",
      },
    });
    mockClosedHistoryCount.mockResolvedValueOnce({ count: 1 });
    mockExistingRatingMaybeSingle.mockResolvedValueOnce({ data: null });
    mockRatingInsert.mockResolvedValueOnce({ error: null });

    const res = await rateComplaintAction({
      complaintId: "a1000000-0000-4000-8000-000000000001",
      score: 2,
      comment: "Patch still uneven",
    });

    expect(res.ok).toBe(true);
    expect(mockRatingInsert).toHaveBeenCalledWith(
      expect.objectContaining({ score: 2, closure_seq: 1 })
    );
    expect(mockHistoryInsert).toHaveBeenCalled();
    expect(mockCreateNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "adm-1",
        title: "INF-2026-4087 was rated 2 of 5",
      })
    );
  });
});
