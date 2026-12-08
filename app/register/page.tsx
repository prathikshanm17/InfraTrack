import type { Metadata } from "next";
import { NavbarServer } from "@/components/NavbarServer";
import { Footer } from "@/components/Footer";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Register – InfraTrack",
  description: "Create your InfraTrack citizen account to report infrastructure issues.",
};

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-auth-surface">
      <NavbarServer />
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <RegisterForm />
      </main>
      <Footer />
    </div>
  );
}
