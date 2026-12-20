import { beforeEach, describe, expect, it, vi } from "vitest";

const mockVerifyActionRole = vi.fn();
const mockCreateUser = vi.fn();
const mockDeleteUser = vi.fn();
const mockProfilesUpsert = vi.fn();
const mockRecordAuditLog = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined, set: vi.fn() })),
}));
vi.mock("@/lib/data/profiles", () => ({
  verifyActionRole: (...args: unknown[]) => mockVerifyActionRole(...args),
}));
vi.mock("@/lib/data/admin", () => ({
  SUPER_ADMIN_TALUK_COOKIE: "infratrack_admin_taluk",
  recordAuditLog: (...args: unknown[]) => mockRecordAuditLog(...args),
}));
vi.mock("@/lib/data/notifications", () => ({
  createNotificationRecord: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({})),
}));
vi.mock("@/lib/supabase/service", () => ({
  getMissingServiceRoleMessage: () => "Missing service role key",
  createServiceClient: () => ({
    auth: {
      admin: {
        createUser: (...args: unknown[]) => mockCreateUser(...args),
        deleteUser: (...args: unknown[]) => mockDeleteUser(...args),
      },
    },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          upsert: (...args: unknown[]) => mockProfilesUpsert(...args),
        };
      }
      return {};
    },
  }),
}));

import { createWorkerAction } from "@/app/admin/actions";

const ADMIN_TALUK_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_TALUK_ID = "22222222-2222-4222-8222-222222222222";
const WORKER_ID = "33333333-3333-4333-8333-333333333333";

describe("createWorkerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyActionRole.mockResolvedValue({
      ok: true,
      profile: {
        id: "admin-1",
        fullName: "Yelahanka Admin",
        role: "admin",
        talukId: ADMIN_TALUK_ID,
        talukName: "Yelahanka",
        isSuperAdmin: false,
      },
    });
    mockCreateUser.mockResolvedValue({
      data: { user: { id: WORKER_ID } },
      error: null,
    });
    mockDeleteUser.mockResolvedValue({ error: null });
    mockProfilesUpsert.mockResolvedValue({ error: null });
  });

  it("creates a worker in the admin's taluk and sets active/password flags", async () => {
    const res = await createWorkerAction({
      fullName: "Ramesh Kumar",
      email: "ramesh@worker.com",
      phone: "+91 98450 22222",
      assignedCategories: ["road"],
      assignedArea: "Yelahanka New Town",
    });

    expect(res.ok).toBe(true);
    expect(mockProfilesUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: WORKER_ID,
        role: "worker",
        taluk_id: ADMIN_TALUK_ID,
        is_active: true,
        must_change_password: true,
      }),
      { onConflict: "id" }
    );
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("rolls back by deleting the auth user if profile upsert fails", async () => {
    mockProfilesUpsert.mockResolvedValueOnce({
      error: { message: "Database constraint error" },
    });

    const res = await createWorkerAction({
      fullName: "Ramesh Kumar",
      email: "ramesh@worker.com",
      phone: "",
      assignedCategories: [],
      assignedArea: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("Could not create worker, nothing was saved");
    }
    expect(mockDeleteUser).toHaveBeenCalledWith(WORKER_ID);
    expect(mockRecordAuditLog).not.toHaveBeenCalled();
  });

  it("ignores client talukId and always uses the verified admin's talukId", async () => {
    const res = await createWorkerAction({
      fullName: "Ramesh Kumar",
      email: "ramesh@worker.com",
      phone: "",
      assignedCategories: [],
      assignedArea: "",
      talukId: OTHER_TALUK_ID,
    });

    expect(res.ok).toBe(true);
    expect(mockProfilesUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        taluk_id: ADMIN_TALUK_ID,
      }),
      { onConflict: "id" }
    );
  });

  it("rejects non-admin callers", async () => {
    mockVerifyActionRole.mockResolvedValueOnce({
      ok: false,
      error: "You do not have permission to perform this action.",
    });

    const res = await createWorkerAction({
      fullName: "Ramesh Kumar",
      email: "ramesh@worker.com",
      phone: "",
      assignedCategories: [],
      assignedArea: "",
    });

    expect(res.ok).toBe(false);
    expect(mockCreateUser).not.toHaveBeenCalled();
  });
});
