"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";

/** Small client island so the surrounding page (template/provider detail
 * pages) can stay a server component — only this button's destination
 * depends on auth state. */
export function AuthAwareCta({
  signedInHref,
  signedOutHref,
  label,
  className,
}: {
  signedInHref: string;
  signedOutHref: string;
  label: string;
  className?: string;
}) {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  return (
    <Button asChild size="lg" className={className}>
      <Link href={signedIn ? signedInHref : signedOutHref}>{label}</Link>
    </Button>
  );
}
