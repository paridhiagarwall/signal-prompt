import { NextResponse } from "next/server";
import { isProviderConfigured } from "@/lib/ai/provider";

export async function GET() {
  return NextResponse.json({ configured: isProviderConfigured() });
}
