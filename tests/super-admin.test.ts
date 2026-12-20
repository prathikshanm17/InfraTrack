import { beforeEach, describe, expect, it, vi } from "vitest";

const mockVerifyActionRole = vi.fn();
const mockGetCurrentUserProfile = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

const mockMaybeSingle = vi.fn();
const mockProfileSingle = vi.fn();
const mockProfileUpdateEq = vi.fn();
const mockCreateUser = vi.fn();
const mockDeleteUser = vi.fn();
const mockNotificationsInsert = vi.fn();
const mockComplaintsCount = vi.fn();
const mockTalukSingle = vi.fn();
const mockRecordAuditLog = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined, set: vi.fn() })),
}));
vi.mock("@/lib/data/profiles", async () => {
  const actual = await vi.importActual<typeof import("@/lib/data/profiles")>(
    "@/lib/data/profiles"
  );
  return {
    ...actual,
    verifyActionRole: (...args: unknown[]) => mockVerifyActionRole(...args),
    getCurrentUserProfile: () => mockGetCurrentUserProfile(),
  };
});
vi.mock("@/lib/data/admin", () => ({
  SUPER_ADMIN_TALUK_COOKIE: "infratrack_admin_taluk",
  recordAuditLog: (...args: unknown[]) => mockRecordAuditLog(...args),
}));
vi.mock("@/lib/data/notifications", () => ({
  createNotificationRecord: vi.fn(),
}));
const mockAuthGetUser = vi.fn();
const mockServerProfileSingle = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: () => mockAuthGetUser(),
    },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: () => mockServerProfileSingle(),
              eq: () => ({
                single: () => mockServerProfileSingle(),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            single: vi.fn(async () => ({
              data: {
                id: "c-1",
                code: "INF-2026-0001",
                status: "pending",
                citizen_id: "cit-1",
                taluk_id: "11111111-1111-4111-8111-111111111111",
              },
            })),
          }),
        }),
      };
    },
  })),
}));
vi.mock("@/lib/supabase/service", () => ({
  getMissingServiceRoleMessage: () => "Missing service role key",
  createServiceClient: () => ({
    auth: {
      admin: {
        createUser: (...args: unknown[]) => mockCreateUser(...args),
        deleteUser: (...args: unknown[]) => mockDeleteUser(...args),
        getUserById: vi.fn(async () => ({ data: { user: { user_metadata: {} } } })),
        updateUserById: vi.fn(async () => ({ error: null })),
      },
    },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: mockMaybeSingle,
                    neq: () => ({ maybeSingle: mockMaybeSingle }),
                  }),
                }),
              }),
              single: mockProfileSingle,
            }),
          }),
          update: () => ({
            eq: mockProfileUpdateEq,
          }),
        };
      }
      if (table === "complaints") {
        return {
          select: () => ({
            eq: () => ({
              eq: mockComplaintsCount,
            }),
          }),
        };
      }
      if (table === "taluks") {
        return {
          select: () => ({
            eq: () => ({
              single: mockTalukSingle,
            }),
          }),
        };
      }
      if (table === "notifications") {
        return {
          insert: mockNotificationsInsert,
        };
      }
      return {};
    },
  }),
}));

import { assignWorkerAction } from "@/app/admin/actions";
import {
  changeAdminTalukAction,
  createTalukAdminAction,
} from "@/app/super-admin/actions";
import { requireSuperAdmin } from "@/lib/data/profiles";

const HOSKOTE_ID = "11111111-1111-4111-8111-111111111111";
const ANEKAL_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";

describe("Narrowed super admin rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "super-1",
        fullName: "Super Admin",
        role: "admin",
        talukId: null,
        talukName: null,
        isSuperAdmin: true,
      },
    });
    mockProfileUpdateEq.mockResolvedValue({ error: null });
    mockComplaintsCount.mockResolvedValue({ count: 0 });
    mockTalukSingle.mockResolvedValue({ data: { name: "Hoskote" } });
    mockNotificationsInsert.mockResolvedValue({ error: null });
    mockServerProfileSingle.mockResolvedValue({
      data: {
        id: "55555555-5555-4555-8555-555555555555",
        full_name: "Worker",
        role: "worker",
        taluk_id: HOSKOTE_ID,
      },
    });
  });

  it("allows super admin to create an admin for Hoskote and notifies waiting reports", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null });
    mockCreateUser.mockResolvedValueOnce({
      data: { user: { id: ADMIN_ID } },
      error: null,
    });
    mockComplaintsCount.mockResolvedValueOnce({ count: 2 });

    const res = await createTalukAdminAction({
      fullName: "Hoskote Admin",
      email: "hoskote.admin@domain.com",
      phone: "+91 98450 11111",
      talukId: HOSKOTE_ID,
    });

    expect(res.ok).toBe(true);
    expect(mockNotificationsInsert).toHaveBeenCalledTimes(1);
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "create_taluk_admin",
        entityType: "taluk_admin",
      })
    );
  });

  it("blocks creating a second active admin for Hoskote", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { id: "existing-admin" } });

    const res = await createTalukAdminAction({
      fullName: "Second Admin",
      email: "second@domain.com",
      phone: "",
      talukId: HOSKOTE_ID,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("already has an active admin");
    }
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  it("blocks super admin from assigning complaints", async () => {
    const res = await assignWorkerAction({
      complaintId: "44444444-4444-4444-8444-444444444444",
      workerId: "55555555-5555-4555-8555-555555555555",
      priority: "medium",
      slaDueAt: "",
      internalNote: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("Super administrators cannot access");
    }
  });

  it("blocks a taluk admin from calling super admin actions", async () => {
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: true,
      profile: {
        id: ADMIN_ID,
        fullName: "Taluk Admin",
        role: "admin",
        talukId: HOSKOTE_ID,
        talukName: "Hoskote",
        isSuperAdmin: false,
      },
    });

    const res = await createTalukAdminAction({
      fullName: "Another Admin",
      email: "another@domain.com",
      phone: "",
      talukId: ANEKAL_ID,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("Super admin access required");
    }
  });

  it("redirects a taluk admin away from /super-admin via requireSuperAdmin", async () => {
    mockAuthGetUser.mockResolvedValueOnce({
      data: { user: { id: ADMIN_ID, email: "admin@domain.com", user_metadata: {} } },
    });
    mockServerProfileSingle.mockResolvedValueOnce({
      data: {
        id: ADMIN_ID,
        full_name: "Taluk Admin",
        phone: null,
        role: "admin",
        taluk_id: HOSKOTE_ID,
        is_super_admin: false,
        taluks: { name: "Hoskote" },
      },
      error: null,
    });

    await expect(requireSuperAdmin("/super-admin")).rejects.toThrow(
      "NEXT_REDIRECT:/admin"
    );
  });

  it("moves an admin to another taluk and notifies them of waiting pending reports", async () => {
    mockProfileSingle.mockResolvedValueOnce({
      data: {
        id: ADMIN_ID,
        full_name: "Hoskote Admin",
        role: "admin",
        taluk_id: HOSKOTE_ID,
        is_super_admin: false,
        is_active: true,
      },
    });
    mockMaybeSingle.mockResolvedValueOnce({ data: null });
    mockProfileUpdateEq.mockResolvedValueOnce({ error: null });
    mockComplaintsCount.mockResolvedValueOnce({ count: 3 });
    mockTalukSingle.mockResolvedValueOnce({ data: { name: "Anekal" } });

    const res = await changeAdminTalukAction({
      adminId: ADMIN_ID,
      talukId: ANEKAL_ID,
    });

    expect(res.ok).toBe(true);
    expect(mockNotificationsInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: ADMIN_ID,
        title: "3 waiting reports in Anekal",
      })
    );
    expect(mockRecordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "change_admin_taluk",
        entityType: "taluk_admin",
      })
    );
  });
});
