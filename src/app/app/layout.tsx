import type { Metadata } from "next";
import { AppSidebar } from "@/components/app/app-sidebar";
import { AppHeader } from "@/components/app/app-header";
import { TrialBanner } from "@/components/app/trial-banner";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh w-full">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader />
        <TrialBanner />
        <main className="flex-1 bg-background">{children}</main>
      </div>
    </div>
  );
}
