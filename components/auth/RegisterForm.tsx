"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { registerAction } from "@/app/auth/actions";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { cn } from "@/lib/utils";

export function RegisterForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const result = await registerAction(values);

    if (!result.success) {
      if (result.fieldErrors) {
        Object.entries(result.fieldErrors).forEach(([field, messages]) => {
          if (messages && messages.length > 0) {
            setError(field as keyof RegisterInput, {
              type: "server",
              message: messages[0],
            });
          }
        });
      }
      setServerError(result.message);
      toast.error(result.message);
      return;
    }

    toast.success(result.message);

    if (result.requiresEmailConfirmation) {
      setConfirmationSent(true);
      return;
    }

    router.push(result.redirectTo ?? "/feedback");
    router.refresh();
  };

  if (confirmationSent) {
    return (
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-card sm:p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-brand-navy">
          Check your email
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          We sent a confirmation link to your email address. Please confirm your
          account, then sign in to start submitting infrastructure feedback.
        </p>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-brand-blue px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-dark"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">
          Create Account
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Join InfraTrack to monitor and improve public infrastructure
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="register-full-name"
            className="mb-1.5 block text-sm font-semibold text-brand-ink"
          >
            Full Name
          </label>
          <input
            id="register-full-name"
            type="text"
            autoComplete="name"
            placeholder="Enter your full name"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={
              errors.fullName ? "register-full-name-error" : undefined
            }
            className={cn(
              "w-full rounded-lg border px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
              errors.fullName
                ? "border-red-500 focus:ring-red-200"
                : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
            )}
            {...register("fullName")}
          />
          {errors.fullName && (
            <p
              id="register-full-name-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-sm font-semibold text-brand-ink"
          >
            Email Address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            className={cn(
              "w-full rounded-lg border px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
              errors.email
                ? "border-red-500 focus:ring-red-200"
                : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
            )}
            {...register("email")}
          />
          {errors.email && (
            <p
              id="register-email-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-phone"
            className="mb-1.5 block text-sm font-semibold text-brand-ink"
          >
            Phone Number
          </label>
          <input
            id="register-phone"
            type="tel"
            autoComplete="tel"
            placeholder="e.g. +1 555 234 5678"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "register-phone-error" : undefined}
            className={cn(
              "w-full rounded-lg border px-3.5 py-2.5 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
              errors.phone
                ? "border-red-500 focus:ring-red-200"
                : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
            )}
            {...register("phone")}
          />
          {errors.phone && (
            <p
              id="register-phone-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.phone.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-sm font-semibold text-brand-ink"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "register-password-error" : undefined
              }
              className={cn(
                "w-full rounded-lg border px-3.5 py-2.5 pr-10 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
                errors.password
                  ? "border-red-500 focus:ring-red-200"
                  : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
              )}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-brand-navy"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p
              id="register-password-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-1.5 block text-sm font-semibold text-brand-ink"
          >
            Confirm Password
          </label>
          <div className="relative">
            <input
              id="register-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "register-confirm-password-error"
                  : undefined
              }
              className={cn(
                "w-full rounded-lg border px-3.5 py-2.5 pr-10 text-sm text-brand-ink placeholder:text-slate-400 focus:outline-none focus:ring-2",
                errors.confirmPassword
                  ? "border-red-500 focus:ring-red-200"
                  : "border-slate-300 focus:border-brand-blue focus:ring-brand-blue/20"
              )}
              {...register("confirmPassword")}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-brand-navy"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p
              id="register-confirm-password-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-blue px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {isSubmitting ? "Creating Account..." : "Create Account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-brand-blue hover:text-brand-blue-dark hover:underline"
        >
          Login here
        </Link>
      </p>
    </div>
  );
}
