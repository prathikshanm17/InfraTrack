import { describe, expect, it } from "vitest";
import {
  assetUpsertSchema,
  assignWorkerSchema,
  createWorkerSchema,
  rejectComplaintSchema,
  verifyComplaintSchema,
} from "@/lib/validations/admin";

describe("admin validation schemas", () => {
  it("validates verifyComplaintSchema and assignWorkerSchema", () => {
    expect(
      verifyComplaintSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        priority: "high",
        slaDueAt: "2026-12-10T10:00",
        internalNote: "Check culvert drainage",
      }).success
    ).toBe(true);

    expect(
      assignWorkerSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        workerId: "not-a-uuid",
        priority: "medium",
        slaDueAt: "2026-12-10T10:00",
      }).success
    ).toBe(false);
  });

  it("requires meaningful rejection reason", () => {
    expect(
      rejectComplaintSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        reason: "no",
      }).success
    ).toBe(false);
  });

  it("normalizes asset codes to uppercase and validates conditionScore", () => {
    const parsed = assetUpsertSchema.safeParse({
      code: "ast-blr-021",
      name: "100ft Road Junction",
      category: "road",
      ward: "Indiranagar",
      conditionScore: 72,
      lat: 12.9784,
      lng: 77.6408,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe("AST-BLR-021");
    }
  });

  it("validates createWorkerSchema", () => {
    expect(
      createWorkerSchema.safeParse({
        fullName: "Manjunath K",
        email: "manjunath@infratrack.in",
        phone: "+91 98450 22334",
        assignedCategories: ["road", "streetlight"],
        assignedArea: "Indiranagar",
      }).success
    ).toBe(true);
  });
});
