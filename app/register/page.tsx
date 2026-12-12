import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Register",
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create a citizen account"
      description="Report potholes, streetlight outages, or water leaks and track municipal repairs."
      showRoles
    >
      <RegisterForm />
    </AuthShell>
  );
}
