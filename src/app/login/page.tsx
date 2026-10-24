import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = {
  title: "Sign in — SignalPrompt",
};

export default function LoginPage() {
  return (
    <AuthShell title="Sign in" subtitle="Sync your prompts across devices.">
      <SignInForm />
    </AuthShell>
  );
}
