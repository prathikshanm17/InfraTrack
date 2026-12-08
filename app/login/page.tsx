import type { Metadata } from "next";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Login – InfraTrack",
  description: "Sign in to InfraTrack to submit or review infrastructure feedback.",
};

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const initialError =
    params.error === "auth_callback_failed"
      ? "Email confirmation failed or expired. Please try signing in or registering again."
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-brand-auth-surface">
      <NavbarServer />
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <LoginForm
          redirectTo={params.redirect}
          initialError={initialError}
        />
      </main>
      <Footer />
    </div>
  );
}
