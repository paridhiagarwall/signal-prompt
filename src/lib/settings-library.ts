import type { User } from "@supabase/supabase-js";
import { getSettings as getLocalSettings, saveSettings as saveLocalSettings, type AppSettings } from "@/lib/storage/settings";
import { getCloudPreferences, upsertCloudPreferences } from "@/lib/supabase/preferences-repo";

export async function loadSettings(user: User | null): Promise<AppSettings> {
  if (user) {
    const { data } = await getCloudPreferences();
    return data ?? getLocalSettings();
  }
  return getLocalSettings();
}

export async function persistSettings(user: User | null, settings: AppSettings): Promise<string | null> {
  if (user) {
    const { error } = await upsertCloudPreferences(settings);
    return error;
  }
  saveLocalSettings(settings);
  return null;
}
