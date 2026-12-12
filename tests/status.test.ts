import { describe, expect, it } from "vitest";
import {
  canTransitionStatus,
  getAllowedTransitions,
  getWhoHasItText,
  STEPPER_STEPS,
} from "@/lib/status";

describe("complaint status transition rules", () => {
  it("exposes 5 visible stepper steps ending in Fixed and Closed", () => {
    expect(STEPPER_STEPS.map((s) => s.label)).toEqual([
      "Reported",
      "Assigned",
      "In progress",
      "Fixed",
      "Closed",
    ]);
  });

  it("allows admin to assign or reject directly from pending and reassign when assigned", () => {
    expect(canTransitionStatus("pending", "assigned", "admin")).toBe(true);
    expect(canTransitionStatus("pending", "rejected", "admin")).toBe(true);
    expect(canTransitionStatus("verified", "assigned", "admin")).toBe(true);
    expect(canTransitionStatus("assigned", "assigned", "admin")).toBe(true);
    expect(canTransitionStatus("pending", "completed", "admin")).toBe(false);
    expect(canTransitionStatus("pending", "closed", "admin")).toBe(false);
  });

  it("blocks citizens and workers from admin-only transitions", () => {
    expect(canTransitionStatus("pending", "assigned", "citizen")).toBe(false);
    expect(canTransitionStatus("pending", "assigned", "worker")).toBe(false);
    expect(canTransitionStatus("assigned", "assigned", "worker")).toBe(false);
    expect(canTransitionStatus("completed", "closed", "worker")).toBe(false);
    expect(canTransitionStatus("completed", "closed", "citizen")).toBe(false);
  });

  it("allows assigned worker to move assigned -> in_progress -> completed, never closed", () => {
    expect(canTransitionStatus("assigned", "in_progress", "worker")).toBe(true);
    expect(canTransitionStatus("in_progress", "completed", "worker")).toBe(true);
    expect(canTransitionStatus("assigned", "closed", "worker")).toBe(false);
    expect(canTransitionStatus("in_progress", "closed", "worker")).toBe(false);
    expect(canTransitionStatus("completed", "in_progress", "worker")).toBe(false);
  });

  it("allows admin to close completed or send back to in_progress", () => {
    expect(canTransitionStatus("completed", "closed", "admin")).toBe(true);
    expect(canTransitionStatus("completed", "in_progress", "admin")).toBe(true);
    expect(canTransitionStatus("in_progress", "completed", "admin")).toBe(false);
  });

  it("allows citizen to reopen closed complaints back to pending within 7 days", () => {
    expect(canTransitionStatus("closed", "pending", "citizen")).toBe(true);
    expect(canTransitionStatus("closed", "verified", "citizen")).toBe(false);
    expect(getAllowedTransitions("closed", "worker")).toHaveLength(0);
    expect(getAllowedTransitions("rejected", "citizen")).toHaveLength(0);
  });

  it("builds accurate With and Next text for every status", () => {
    expect(getWhoHasItText({ status: "pending" })).toBe(
      "With: Admin. Next: review and assign a worker."
    );
    expect(
      getWhoHasItText({ status: "assigned", workerName: "Ramesh" })
    ).toBe("With: Worker (Ramesh). Next: start the repair.");
    expect(
      getWhoHasItText({ status: "in_progress", workerName: "Ramesh" })
    ).toBe("With: Worker (Ramesh). Next: repair and upload after photos.");
    expect(getWhoHasItText({ status: "completed" })).toBe(
      "With: Admin. Next: check the repair and close the issue."
    );
    expect(
      getWhoHasItText({
        status: "closed",
        closedAt: "2026-12-10T10:00:00.000Z",
      })
    ).toContain("Closed on");
    expect(
      getWhoHasItText({ status: "rejected", rejectionReason: "Duplicate" })
    ).toBe("Rejected. Reason: Duplicate");
  });
});
