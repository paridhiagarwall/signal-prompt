import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = {
  title: "Create an account — SignalPrompt",
};

export default function SignUpPage() {
  return (
    <AuthShell title="Create an account" subtitle="Free. Sync your prompts across devices.">
      <SignUpForm />
    </AuthShell>
  );
}
