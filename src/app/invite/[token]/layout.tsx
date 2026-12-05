import type { Metadata } from "next";

// Each URL here embeds a single-use team-invite token — never indexable.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
