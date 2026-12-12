"use client";

import * as React from "react";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);

    const res = await forgotPasswordAction({ email });
    setPending(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setMessage(res.data.message);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? (
        <div
          role="alert"
          className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          {error}
        </div>
      ) : null}

      {message ? (
        <div
          role="status"
          className="rounded-[4px] border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary"
        >
          {message}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Registered email</Label>
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending link..." : "Send password reset link"}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center font-medium text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
