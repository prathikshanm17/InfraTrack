import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { mapAuthCallbackErrorMessage } from "@/lib/auth/errors";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackError = mapAuthCallbackErrorMessage(params.error);

  return (
    <AuthShell
      title="Sign in to InfraTrack"
      description="Access your citizen, worker, or municipal administrator workspace."
      showRoles
    >
      {callbackError ? (
        <p
          role="alert"
          className="mb-4 rounded-[4px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          {callbackError}
        </p>
      ) : null}
      <LoginForm redirectTo={params.redirect} />
    </AuthShell>
  );
}
