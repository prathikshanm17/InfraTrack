import { describe, expect, it } from "vitest";
import {
  workerCompleteTaskSchema,
  workerPhotoUploadSchema,
  workerStartTaskSchema,
} from "@/lib/validations/worker";

describe("worker validation schemas", () => {
  it("validates start task and requires completion notes", () => {
    expect(
      workerStartTaskSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
      }).success
    ).toBe(true);

    expect(
      workerCompleteTaskSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        workNotes: "done",
      }).success
    ).toBe(false);

    expect(
      workerCompleteTaskSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        workNotes: "Patched pothole with cold-mix asphalt and compacted.",
      }).success
    ).toBe(true);
  });

  it("restricts worker photo upload kind to before or after", () => {
    expect(
      workerPhotoUploadSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        kind: "after",
      }).success
    ).toBe(true);

    expect(
      workerPhotoUploadSchema.safeParse({
        complaintId: "a1000000-0000-0000-0000-000000000001",
        kind: "report",
      }).success
    ).toBe(false);
  });
});
