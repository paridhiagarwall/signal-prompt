import { Scan } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND_NAME } from "@/lib/brand";

export function Logo({ className, markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foreground text-background">
        <Scan className="h-[18px] w-[18px]" strokeWidth={2.25} />
      </span>
      {!markOnly && (
        <span className="font-sans text-lg font-bold tracking-tight text-foreground">
          {BRAND_NAME}
        </span>
      )}
    </span>
  );
}
