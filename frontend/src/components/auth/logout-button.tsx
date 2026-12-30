"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

type LogoutButtonProps = {
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
  label?: string;
  className?: string;
};

export function LogoutButton({
  variant = "outline",
  size = "sm",
  label = "Sign out",
  className,
}: LogoutButtonProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope: "global" });
      if (error) {
        // Fallback to clearing the current browser session if global sign-out fails.
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
    } catch {
      // Attempt local session cleanup if global sign-out threw (e.g., network failure).
      try {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Always navigate away from protected routes safely.
      }
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleSignOut}
      disabled={signingOut}
      className={className}
    >
      {signingOut ? "Signing out…" : label}
    </Button>
  );
}
