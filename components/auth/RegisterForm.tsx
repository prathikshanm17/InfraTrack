"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { registerAction } from "@/app/auth/actions";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setFieldErrors({});
    setPending(true);

    const res = await registerAction({
      fullName,
      email,
      phone,
      password,
      confirmPassword,
    });
    setPending(false);

    if (!res.ok) {
      setError(res.error);
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }

    if (res.data.requiresEmailConfirmation) {
      setSuccessMsg(res.data.message);
      toast.success("Confirmation email sent");
      return;
    }

    toast.success("Account created");
    router.push(res.data.redirectTo ?? "/citizen");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div
            role="alert"
            className="rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          >
            {error}
          </div>
        ) : null}

        {successMsg ? (
          <div
            role="status"
            className="rounded-[4px] border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary"
          >
            {successMsg}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="reg-name">Full name</Label>
          <Input
            id="reg-name"
            name="fullName"
            autoComplete="name"
            placeholder="Your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          {fieldErrors.fullName?.[0] ? (
            <p className="text-xs text-destructive">{fieldErrors.fullName[0]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Email</Label>
          <Input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {fieldErrors.email?.[0] ? (
            <p className="text-xs text-destructive">{fieldErrors.email[0]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-phone">Phone (optional)</Label>
          <Input
            id="reg-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98450 12345"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          {fieldErrors.phone?.[0] ? (
            <p className="text-xs text-destructive">{fieldErrors.phone[0]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-password">Password</Label>
          <Input
            id="reg-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {fieldErrors.password?.[0] ? (
            <p className="text-xs text-destructive">{fieldErrors.password[0]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-confirm">Confirm password</Label>
          <Input
            id="reg-confirm"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          {fieldErrors.confirmPassword?.[0] ? (
            <p className="text-xs text-destructive">
              {fieldErrors.confirmPassword[0]}
            </p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Creating account..." : "Create citizen account"}
        </Button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 text-xs text-muted-foreground">or</span>
        <div className="flex-grow border-t border-border" />
      </div>

      <GoogleSignInButton nextPath="/citizen" />

      <p className="text-center text-xs text-muted-foreground">
        Already registered?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center font-medium text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
