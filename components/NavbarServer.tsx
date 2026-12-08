import { getCurrentUserSummary } from "@/lib/supabase/auth";
import { Navbar } from "@/components/Navbar";

export async function NavbarServer() {
  const user = await getCurrentUserSummary();
  return <Navbar user={user} />;
}
