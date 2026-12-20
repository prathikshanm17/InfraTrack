import { describe, expect, it } from "vitest";
import { canInitiateTransfer, validateTransferInput } from "@/lib/transfer";
import { transferComplaintSchema } from "@/lib/validations/admin";

const ANEKAL_ID = "11111111-1111-4111-8111-111111111111";
const HOSKOTE_ID = "22222222-2222-4222-8222-222222222222";
const COMPLAINT_ID = "33333333-3333-4333-8333-333333333333";

describe("Taluk complaint transfer rules", () => {
  it("allows an Anekal admin to transfer an Anekal pending report to Hoskote", () => {
    const res = validateTransferInput({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      status: "pending",
      transferCount: 0,
      toTalukId: HOSKOTE_ID,
      reason: "GPS coordinates fall inside Hoskote taluk boundary.",
    });
    expect(res.allowed).toBe(true);
  });

  it("allows an Anekal admin to transfer an Anekal assigned report", () => {
    const res = canInitiateTransfer({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      status: "assigned",
      transferCount: 1,
    });
    expect(res.allowed).toBe(true);
  });

  it("blocks an Anekal admin from transferring a Hoskote report", () => {
    const res = canInitiateTransfer({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: HOSKOTE_ID,
      status: "pending",
      transferCount: 0,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("own taluk");
  });

  it("blocks a taluk admin from transferring an in_progress report", () => {
    const res = canInitiateTransfer({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      status: "in_progress",
      transferCount: 0,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("In-progress");
  });

  it("blocks transferring without a valid reason (min 10 characters)", () => {
    const res = validateTransferInput({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      status: "pending",
      transferCount: 0,
      toTalukId: HOSKOTE_ID,
      reason: "too short",
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("10 characters");

    const parsed = transferComplaintSchema.safeParse({
      complaintId: COMPLAINT_ID,
      toTalukId: HOSKOTE_ID,
      reason: "short",
    });
    expect(parsed.success).toBe(false);
  });

  it("blocks a third transfer for everyone when transfer_count is already 2", () => {
    const res = canInitiateTransfer({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      complaintTalukName: "Anekal",
      status: "pending",
      transferCount: 2,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain(
      "This report cannot be transferred again. Handle it in Anekal."
    );
  });

  it("blocks super admins from transferring complaints", () => {
    const res = validateTransferInput({
      callerRole: "admin",
      isSuperAdmin: true,
      callerTalukId: null,
      complaintTalukId: ANEKAL_ID,
      complaintTalukName: "Anekal",
      status: "pending",
      transferCount: 0,
      toTalukId: HOSKOTE_ID,
      reason: "Attempting transfer as super admin.",
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("Only taluk administrators");
  });

  it("blocks a taluk admin from transferring a closed report", () => {
    const res = canInitiateTransfer({
      callerRole: "admin",
      isSuperAdmin: false,
      callerTalukId: ANEKAL_ID,
      complaintTalukId: ANEKAL_ID,
      status: "closed",
      transferCount: 0,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("closed");
  });
});
