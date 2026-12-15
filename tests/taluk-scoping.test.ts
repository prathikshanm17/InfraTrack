import { beforeEach, describe, expect, it, vi } from "vitest";
import { FIXED_TALUK_NAMES } from "@/lib/constants/taluks";
import { submitComplaintSchema } from "@/lib/validations/complaints";

const HOSKOTE_ID = "11111111-1111-4111-8111-111111111111";
const DEVANAHALLI_ID = "22222222-2222-4222-8222-222222222222";
const COMPLAINT_ID = "33333333-3333-4333-8333-333333333333";
const WORKER_ID = "44444444-4444-4444-8444-444444444444";

const mockVerifyActionRole = vi.fn();
const mockGetActiveTalukById = vi.fn();
const mockCreateNotification = vi.fn();
const mockComplaintSingle = vi.fn();
const mockWorkerSingle = vi.fn();
const mockComplaintUpdateEq = vi.fn();
const mockHistoryInsert = vi.fn();
const mockDestAdminsEq = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/data/profiles", () => ({
  verifyActionRole: (...args: unknown[]) => mockVerifyActionRole(...args),
}));

vi.mock("@/lib/data/taluks", () => ({
  getActiveTalukById: (...args: unknown[]) => mockGetActiveTalukById(...args),
}));

vi.mock("@/lib/data/notifications", () => ({
  createNotificationRecord: (...args: unknown[]) =>
    mockCreateNotification(...args),
  markAllNotificationsAsRead: vi.fn(),
  markNotificationAsRead: vi.fn(),
}));

vi.mock("@/lib/data/admin", () => ({
  recordAuditLog: vi.fn(),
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
          update: () => ({
            eq: mockComplaintUpdateEq,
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
      if (table === "status_history") {
        return { insert: mockHistoryInsert };
      }
      if (table === "admin_taluks") {
        return {
          select: () => ({
            eq: mockDestAdminsEq,
          }),
        };
      }
      return {};
    },
  })),
}));

import {
  assignWorkerAction,
  transferComplaintTalukAction,
} from "@/app/admin/actions";

describe("taluk scoping and transfer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockComplaintUpdateEq.mockResolvedValue({ error: null });
    mockHistoryInsert.mockResolvedValue({ error: null });
    mockCreateNotification.mockResolvedValue(undefined);
    mockDestAdminsEq.mockResolvedValue({ data: [{ user_id: "adm-dev-1" }] });
  });

  it("defines the exact six Bengaluru taluks and requires talukId on submit", () => {
    expect(FIXED_TALUK_NAMES).toEqual([
      "Yelahanka",
      "Doddaballapura",
      "Devanahalli",
      "Anekal",
      "Hoskote",
      "Nelamangala",
    ]);

    const missingTaluk = submitComplaintSchema.safeParse({
      category: "road",
      title: "Pothole near bus stand",
      description: "Large pothole affecting two-wheelers on main road.",
      area: "Hoskote Town",
      locationSource: "manual",
      lat: null,
      lng: null,
    });
    expect(missingTaluk.success).toBe(false);

    const invalidTaluk = submitComplaintSchema.safeParse({
      category: "road",
      title: "Pothole near bus stand",
      description: "Large pothole affecting two-wheelers on main road.",
      area: "Hoskote Town",
      talukId: "not-a-uuid",
      locationSource: "manual",
      lat: null,
      lng: null,
    });
    expect(invalidTaluk.success).toBe(false);
  });

  it("blocks an admin of one taluk from assigning or modifying another taluk's complaint", async () => {
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "adm-dev-1",
        role: "admin",
        fullName: "Devanahalli Admin",
        adminTalukIds: [DEVANAHALLI_ID],
        adminTalukNames: ["Devanahalli"],
      },
    });
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: COMPLAINT_ID,
        code: "INF-2026-5001",
        status: "pending",
        citizen_id: "cit-1",
        title: "Road damage",
        assigned_worker_id: null,
        taluk_id: HOSKOTE_ID,
      },
    });
    mockWorkerSingle.mockResolvedValueOnce({
      data: {
        id: WORKER_ID,
        full_name: "Worker One",
        role: "worker",
        taluk_id: DEVANAHALLI_ID,
        is_active: true,
      },
    });

    const res = await assignWorkerAction({
      complaintId: COMPLAINT_ID,
      workerId: WORKER_ID,
      priority: "medium",
      slaDueAt: "",
      internalNote: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("another taluk");
    }
  });

  it("blocks cross-taluk worker assignment even when admin owns the complaint's taluk", async () => {
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "adm-hos-1",
        role: "admin",
        fullName: "Hoskote Admin",
        adminTalukIds: [HOSKOTE_ID],
        adminTalukNames: ["Hoskote"],
      },
    });
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: COMPLAINT_ID,
        code: "INF-2026-5001",
        status: "pending",
        citizen_id: "cit-1",
        title: "Road damage",
        assigned_worker_id: null,
        taluk_id: HOSKOTE_ID,
      },
    });
    mockWorkerSingle.mockResolvedValueOnce({
      data: {
        id: WORKER_ID,
        full_name: "Devanahalli Worker",
        role: "worker",
        taluk_id: DEVANAHALLI_ID,
        is_active: true,
      },
    });

    const res = await assignWorkerAction({
      complaintId: COMPLAINT_ID,
      workerId: WORKER_ID,
      priority: "high",
      slaDueAt: "",
      internalNote: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("another taluk");
    }
  });

  it("transfers a pending report to another taluk and notifies citizen + receiving admins", async () => {
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "adm-hos-1",
        role: "admin",
        fullName: "Hoskote Admin",
        adminTalukIds: [HOSKOTE_ID],
        adminTalukNames: ["Hoskote"],
      },
    });
    mockComplaintSingle.mockResolvedValueOnce({
      data: {
        id: COMPLAINT_ID,
        code: "INF-2026-5001",
        status: "pending",
        citizen_id: "cit-1",
        assigned_worker_id: null,
        taluk_id: HOSKOTE_ID,
        taluks: { name: "Hoskote" },
      },
    });
    mockGetActiveTalukById.mockResolvedValueOnce({
      id: DEVANAHALLI_ID,
      name: "Devanahalli",
      slug: "devanahalli",
      active: true,
    });

    const res = await transferComplaintTalukAction({
      complaintId: COMPLAINT_ID,
      talukId: DEVANAHALLI_ID,
      reason: "Street lies inside Devanahalli taluk boundary.",
    });

    expect(res.ok).toBe(true);
    expect(mockHistoryInsert).toHaveBeenCalled();
    expect(mockCreateNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "cit-1",
        body: "Your report was moved to Devanahalli taluk.",
      })
    );
    expect(mockCreateNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "adm-dev-1",
      })
    );
  });
});
