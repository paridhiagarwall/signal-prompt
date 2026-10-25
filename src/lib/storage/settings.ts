import type { DetailLevel, PromptCategory, TargetModel } from "@/lib/prompt-engine";
import { readLocal, writeLocal } from "./local-store";

const KEY = "signalprompt:v1:settings";

export interface AppSettings {
  defaultTargetModel: TargetModel;
  defaultCategory: PromptCategory;
  defaultDetail: DetailLevel;
  theme: "light" | "dark" | "system";
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultTargetModel: "anthropic/claude-sonnet-5.5",
  defaultCategory: "general",
  defaultDetail: "standard",
  theme: "system",
};

export function getSettings(): AppSettings {
  return readLocal<AppSettings>(KEY, DEFAULT_SETTINGS);
}

export function saveSettings(settings: AppSettings): void {
  writeLocal(KEY, settings);
}
