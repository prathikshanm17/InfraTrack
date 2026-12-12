"use client";

import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  return (
    <form action={logoutAction} className="mt-2">
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        className="w-full justify-start px-2 text-xs text-muted-foreground hover:text-foreground"
      >
        <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Sign out</span>
      </Button>
    </form>
  );
}
