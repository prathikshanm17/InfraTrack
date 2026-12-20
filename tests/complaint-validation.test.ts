import { describe, expect, it } from "vitest";
import { haversineMeters } from "@/lib/data/complaints";
import {
  rateComplaintSchema,
  reopenComplaintSchema,
  submitComplaintSchema,
  validatePhotoFile,
} from "@/lib/validations/complaints";

describe("complaint validation & geospatial helpers", () => {
  it("validates a valid taluk complaint submission", () => {
    const res = submitComplaintSchema.safeParse({
      talukSlug: "yelahanka",
      category: "road",
      title: "Deep pothole near 100ft Road signal",
      description:
        "Large water-filled pothole blocking the left lane near CMH Road junction.",
      area: "Indiranagar, Ward 80",
      lat: 12.9784,
      lng: 77.6408,
    });
    expect(res.success).toBe(true);
  });

  it("rejects short titles, invalid coordinates, and bad ratings", () => {
    expect(
      submitComplaintSchema.safeParse({
        category: "road",
        title: "Short",
        description: "Too short",
        area: "A",
        lat: 120,
        lng: 77,
      }).success
    ).toBe(false);

    expect(
      rateComplaintSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        score: 6,
      }).success
    ).toBe(false);

    expect(
      reopenComplaintSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        reason: "short",
      }).success
    ).toBe(false);
  });

  it("rejects oversized or non-image photo uploads", () => {
    const badMime = new File(["hello"], "doc.pdf", { type: "application/pdf" });
    expect(validatePhotoFile(badMime)).toMatch(/Unsupported file type/);

    const huge = new File([new Uint8Array(6 * 1024 * 1024)], "big.jpg", {
      type: "image/jpeg",
    });
    expect(validatePhotoFile(huge)).toMatch(/exceeds the 5 MB limit/);

    const valid = new File([new Uint8Array(1024)], "ok.png", {
      type: "image/png",
    });
    expect(validatePhotoFile(valid)).toBeNull();
  });

  it("computes haversine distance accurately for nearby Bengaluru points", () => {
    const d = haversineMeters(12.9784, 77.6408, 12.9794, 77.6418);
    expect(d).toBeGreaterThan(120);
    expect(d).toBeLessThan(200);
  });
});
