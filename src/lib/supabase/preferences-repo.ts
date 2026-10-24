"use server";

import { createClient } from "./server";
import type { AppSettings } from "@/lib/storage/settings";
import { DEFAULT_SETTINGS } from "@/lib/storage/settings";
import type { CloudResult } from "./prompts-repo";

type PreferencesRow = {
  user_id: string;
  default_target_model: string;
  default_category: string;
  default_detail: string;
  theme: string;
  updated_at: string;
};

function rowToSettings(row: PreferencesRow): AppSettings {
  return {
    defaultTargetModel: row.default_target_model as AppSettings["defaultTargetModel"],
    defaultCategory: row.default_category as AppSettings["defaultCategory"],
    defaultDetail: row.default_detail as AppSettings["defaultDetail"],
    theme: row.theme as AppSettings["theme"],
  };
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, authError: "Not signed in." };
  return { supabase, user, authError: null };
}

export async function getCloudPreferences(): Promise<CloudResult<AppSettings>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: DEFAULT_SETTINGS, error: null };
  return { data: rowToSettings(data as PreferencesRow), error: null };
}

export async function upsertCloudPreferences(settings: AppSettings): Promise<CloudResult<AppSettings>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: user.id,
        default_target_model: settings.defaultTargetModel,
        default_category: settings.defaultCategory,
        default_detail: settings.defaultDetail,
        theme: settings.theme,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToSettings(data as PreferencesRow), error: null };
}
