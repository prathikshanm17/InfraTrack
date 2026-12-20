"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";
import {
  citizenReopenComplaintAction,
  rateComplaintAction,
} from "@/app/citizen/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getAllowedTransitions } from "@/lib/status";
import type { ComplaintRating, ComplaintStatus } from "@/types/domain";

const RATING_LABELS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 1, text: "1 Poor" },
  { value: 2, text: "2 Fair" },
  { value: 3, text: "3 Good" },
  { value: 4, text: "4 Very good" },
  { value: 5, text: "5 Excellent" },
];

export function ComplaintCitizenActions({
  complaintId,
  status,
  existingRating,
}: {
  complaintId: string;
  status: ComplaintStatus;
  existingRating: ComplaintRating | null;
}) {
  const router = useRouter();
  const allowed = getAllowedTransitions(status, "citizen");
  const canReopen = allowed.some((r) => r.to === "pending");
  const isClosed = status === "closed";

  const [reopenReason, setReopenReason] = React.useState("");
  const [showReopenBox, setShowReopenBox] = React.useState(false);
  const [score, setScore] = React.useState(5);
  const [comment, setComment] = React.useState("");
  const [pending, setPending] = React.useState(false);

  async function handleReopen(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await citizenReopenComplaintAction({
      complaintId,
      reason: reopenReason,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    setShowReopenBox(false);
    setReopenReason("");
    router.refresh();
  }

  async function handleRate(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await rateComplaintAction({
      complaintId,
      score,
      comment,
    });
    setPending(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(res.data.message);
    router.refresh();
  }

  if (!canReopen && !isClosed) {
    return null;
  }

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      {canReopen && showReopenBox ? (
        <form
          onSubmit={handleReopen}
          className="space-y-3 rounded-[4px] border border-border bg-card p-4"
        >
          <Label htmlFor="reopen-reason">
            Reason for reopening (within 7 days of closure)
          </Label>
          <Textarea
            id="reopen-reason"
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="Explain what remains unresolved on site..."
            rows={3}
            className="text-base"
            required
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={pending}
              className="min-h-[44px]"
            >
              {pending ? "Reopening..." : "Submit reopen request"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setShowReopenBox(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {isClosed && existingRating ? (
        <div className="space-y-2 rounded-[4px] border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Your repair rating
            </h3>
            <span className="font-mono text-xs font-semibold text-foreground">
              {existingRating.score} of 5
            </span>
          </div>
          {existingRating.comment ? (
            <p className="text-sm text-foreground">{existingRating.comment}</p>
          ) : null}
          <p className="font-mono text-xs text-muted-foreground">
            Submitted on{" "}
            {new Date(existingRating.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </p>
        </div>
      ) : null}

      {isClosed && !existingRating ? (
        <form
          id="rate-repair"
          onSubmit={handleRate}
          className="space-y-3 rounded-[4px] border border-border bg-card p-5"
        >
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Rate this repair
            </h3>
            <p className="text-xs text-muted-foreground">
              Select a score from 1 Poor to 5 Excellent.
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
            role="group"
            aria-label="Rating score"
          >
            {RATING_LABELS.map((item) => {
              const selected = score === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setScore(item.value)}
                  aria-pressed={selected}
                  className={
                    selected
                      ? "flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border border-primary bg-primary/10 px-2 py-2 text-xs font-semibold text-primary"
                      : "flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border border-border bg-background px-2 py-2 text-xs font-medium text-foreground hover:border-primary"
                  }
                >
                  <Star
                    className={
                      item.value <= score
                        ? "h-3.5 w-3.5 fill-primary text-primary"
                        : "h-3.5 w-3.5 text-muted-foreground"
                    }
                    strokeWidth={1.75}
                  />
                  <span>{item.text}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="rating-comment">Comment (optional)</Label>
              <span className="font-mono text-xs text-muted-foreground">
                {comment.length}/500
              </span>
            </div>
            <Textarea
              id="rating-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Was the repair completed properly?"
              className="text-base"
            />
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={pending}
            className="min-h-[44px] w-full sm:w-auto"
          >
            {pending ? "Submitting..." : "Submit rating"}
          </Button>
        </form>
      ) : null}

      {canReopen && !showReopenBox ? (
        <div className="fixed inset-x-0 bottom-14 z-30 border-t border-border bg-card px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:static sm:rounded-[4px] sm:border sm:p-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowReopenBox(true)}
            className="min-h-[44px] w-full"
          >
            Reopen issue
          </Button>
        </div>
      ) : null}
    </div>
  );
}
