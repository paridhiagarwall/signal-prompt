"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Info, Trash2, Cloud, HardDrive, LogOut, Loader2, KeyRound } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DETAIL_LEVELS,
  DETAIL_LEVEL_LABELS,
  PROMPT_CATEGORIES,
  PROMPT_CATEGORY_LABELS,
  TARGET_MODELS,
  TARGET_MODEL_LABELS,
} from "@/lib/prompt-engine";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/storage/settings";
import { loadSettings, persistSettings } from "@/lib/settings-library";
import { useAuth } from "@/components/auth/auth-provider";
import { signOut } from "@/lib/supabase/auth-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { getByokStatus, removeByokKey, saveByokKey, type ByokProviderId, type ByokStatus } from "@/lib/supabase/byok-repo";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, loading: authLoading, configured } = useAuth();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [byokStatus, setByokStatus] = useState<ByokStatus | null>(null);
  const [byokLoading, setByokLoading] = useState(false);
  const [byokProvider, setByokProvider] = useState<ByokProviderId>("anthropic");
  const [byokKeyInput, setByokKeyInput] = useState("");
  const [byokSaving, setByokSaving] = useState(false);

  useEffect(() => {
    // Client-only mount flag, required before reading the theme (avoids hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    fetch("/api/provider-status")
      .then((res) => res.json())
      .then((data) => setProviderConfigured(Boolean(data.configured)))
      .catch(() => setProviderConfigured(false));
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    // Syncs React state with the storage backend (localStorage or Supabase) on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettingsLoading(true);
    loadSettings(user).then((loaded) => {
      if (cancelled) return;
      setSettings(loaded);
      setSettingsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setByokLoading(true);
    getByokStatus().then(({ data }) => {
      if (cancelled) return;
      if (data) {
        setByokStatus(data);
        if (data.provider) setByokProvider(data.provider);
      }
      setByokLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  async function handleSaveByokKey() {
    setByokSaving(true);
    const { data, error } = await saveByokKey(byokProvider, byokKeyInput);
    setByokSaving(false);
    if (error) {
      toast.error(error);
      return;
    }
    setByokStatus(data);
    setByokKeyInput("");
    toast.success("Your API key is saved.");
  }

  async function handleRemoveByokKey() {
    setByokSaving(true);
    const { data, error } = await removeByokKey();
    setByokSaving(false);
    if (error) {
      toast.error(error);
      return;
    }
    setByokStatus(data);
    toast.success("Your API key was removed.");
  }

  async function update(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    const error = await persistSettings(user, next);
    if (error) {
      toast.error(`Couldn't save settings: ${error}`);
      return;
    }
    toast.success("Settings saved.");
  }

  async function handleSignOut() {
    await signOut();
    // Full navigation, not router.push() — see app-sidebar.tsx's handleSignOut
    // for why: the browser's own Supabase client (AuthProvider) needs a real
    // page load to notice the server-side session is actually gone.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional, see comment above
    window.location.href = "/";
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-2xl px-5 py-16">
          <h1 className="font-heading text-4xl text-foreground">Settings</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Defaults for new prompts, synced to your account.
          </p>

          {providerConfigured === false && (
            <div className="mt-8 flex items-start gap-2 rounded-lg border border-border bg-stone/50 px-4 py-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Running in <strong className="font-medium text-foreground">demo mode</strong>. No
              shared AI provider is configured, so generation happens locally and never leaves
              your browser, unless you set your own key below.
            </div>
          )}

          {configured && (
            <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold text-foreground">Account</h2>
              {authLoading ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking session…
                </p>
              ) : user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{user.email}</p>
                    <p className="text-xs text-muted-foreground">Signed in</p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" className="shrink-0 gap-1.5">
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Sign out?</AlertDialogTitle>
                        <AlertDialogDescription>
                          You&apos;ll need to sign in again to reach your synced prompts.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleSignOut}>Sign out</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">Not signed in.</p>
                  <Button asChild size="sm">
                    <Link href="/login">Sign in</Link>
                  </Button>
                </div>
              )}
            </section>
          )}

          {user && (
            <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <KeyRound className="h-3.5 w-3.5" /> Your own AI provider key
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Optional. When set, your generations use your own account with the provider
                  below instead of SignalPrompt&apos;s shared one. The key is encrypted and never
                  shown again after you save it.
                </p>
              </div>

              {byokLoading ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking…
                </p>
              ) : (
                <>
                  {byokStatus?.provider && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-stone/50 px-3 py-2">
                      <p className="text-sm text-foreground">
                        Using your {byokStatus.provider === "anthropic" ? "Anthropic" : "Ollama"} key,
                        ending in <span className="font-mono">{byokStatus.last4}</span>
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={byokSaving}
                        onClick={handleRemoveByokKey}
                        className="shrink-0 gap-1.5 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="byok-provider">Provider</Label>
                    <Select
                      value={byokProvider}
                      onValueChange={(v) => setByokProvider(v as ByokProviderId)}
                    >
                      <SelectTrigger id="byok-provider" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="anthropic">Anthropic</SelectItem>
                        <SelectItem value="ollama">Ollama Cloud</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="byok-key">
                      {byokStatus?.provider ? "Replace API key" : "API key"}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="byok-key"
                        type="password"
                        autoComplete="off"
                        placeholder="sk-… or your Ollama key"
                        value={byokKeyInput}
                        onChange={(e) => setByokKeyInput(e.target.value)}
                      />
                      <Button
                        onClick={handleSaveByokKey}
                        disabled={byokSaving || byokKeyInput.trim().length === 0}
                        className="shrink-0"
                      >
                        {byokSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          <section className="mt-6 space-y-6 rounded-xl border border-border bg-card p-6">
            <h2 className="text-sm font-semibold text-foreground">Defaults</h2>

            <div className="space-y-1.5">
              <Label htmlFor="default-target-model">Default target model</Label>
              <Select
                disabled={settingsLoading}
                value={settings.defaultTargetModel}
                onValueChange={(v) => update({ defaultTargetModel: v as AppSettings["defaultTargetModel"] })}
              >
                <SelectTrigger id="default-target-model" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_MODELS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {TARGET_MODEL_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="default-category">Default category</Label>
              <Select
                disabled={settingsLoading}
                value={settings.defaultCategory}
                onValueChange={(v) => update({ defaultCategory: v as AppSettings["defaultCategory"] })}
              >
                <SelectTrigger id="default-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROMPT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {PROMPT_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="default-detail">Default output detail</Label>
              <Select
                disabled={settingsLoading}
                value={settings.defaultDetail}
                onValueChange={(v) => update({ defaultDetail: v as AppSettings["defaultDetail"] })}
              >
                <SelectTrigger id="default-detail" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DETAIL_LEVELS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {DETAIL_LEVEL_LABELS[d]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </section>

          <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
            <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
            <div className="space-y-1.5">
              <Label htmlFor="theme">Theme</Label>
              <Select value={mounted ? (theme ?? "system") : "system"} onValueChange={setTheme}>
                <SelectTrigger id="theme" className="w-full">
                  <SelectValue placeholder="System" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
            <h2 className="text-sm font-semibold text-foreground">Data & storage</h2>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              {user ? (
                <>
                  <Cloud className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Saved prompts and these settings are stored in your account and sync
                  across any browser you sign into.
                </>
              ) : (
                <>
                  <HardDrive className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Saved prompts and these settings live in this browser&apos;s local
                  storage. They&apos;re device-specific, not synced across browsers or
                  devices, and clearing your browser data removes them.
                  {configured && (
                    <>
                      {" "}
                      <Link href="/login" className="font-medium text-primary">
                        Sign in
                      </Link>{" "}
                      to sync instead.
                    </>
                  )}
                </>
              )}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              AI provider status:{" "}
              {providerConfigured === null
                ? "Checking…"
                : providerConfigured
                  ? "Configured"
                  : "Not configured, running in demo mode"}
            </p>
            {!user && (
              <Button
                variant="outline"
                className="gap-2 text-destructive hover:text-destructive"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.localStorage.removeItem("signalprompt:v1:saved-prompts");
                    toast.success("Local prompt library cleared.");
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear local prompt library
              </Button>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
