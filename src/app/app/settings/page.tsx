"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Info, Trash2, Cloud, HardDrive, LogOut, Loader2, KeyRound, Lock, TriangleAlert, CreditCard, ChevronRight } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DETAIL_LEVELS,
  DETAIL_LEVEL_LABELS,
  PROMPT_CATEGORY_GROUPS,
  PROMPT_CATEGORY_LABELS,
} from "@/lib/prompt-engine";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/storage/settings";
import { ProviderModelPicker } from "@/components/app/provider-model-picker";
import { loadSettings, persistSettings } from "@/lib/settings-library";
import { useAuth } from "@/components/auth/auth-provider";
import { signOut, updatePassword, deleteAccount } from "@/lib/supabase/auth-actions";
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

const BYOK_PROVIDER_LABELS: Record<ByokProviderId, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  openrouter: "OpenRouter",
  groq: "Groq",
  ollama: "Ollama Cloud",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  xai: "xAI",
};

/** Fixed display order for the per-provider key list — same order the old
 * single-provider picker used. */
const BYOK_PROVIDER_ORDER: ByokProviderId[] = [
  "anthropic",
  "openai",
  "google",
  "groq",
  "openrouter",
  "ollama",
  "mistral",
  "deepseek",
  "xai",
];

/** Providers with a real no-credit-card free tier as of 2026-10 — shown as a
 * hint since "is anything free" is the single most common question about
 * bringing your own key. */
const BYOK_FREE_TIER: Partial<Record<ByokProviderId, true>> = { google: true, groq: true };

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, loading: authLoading, configured } = useAuth();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [byokStatus, setByokStatus] = useState<ByokStatus | null>(null);
  const [byokLoading, setByokLoading] = useState(false);
  const [editingProvider, setEditingProvider] = useState<ByokProviderId | null>(null);
  const [byokKeyInput, setByokKeyInput] = useState("");
  const [savingProvider, setSavingProvider] = useState<ByokProviderId | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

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
      if (data) setByokStatus(data);
      setByokLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  async function handleSaveByokKey(provider: ByokProviderId) {
    setSavingProvider(provider);
    const { data, error } = await saveByokKey(provider, byokKeyInput);
    setSavingProvider(null);
    if (error) {
      toast.error(error);
      return;
    }
    if (data) {
      setByokStatus((prev) => ({
        keys: [...(prev?.keys.filter((k) => k.provider !== provider) ?? []), data],
      }));
    }
    setByokKeyInput("");
    setEditingProvider(null);
    toast.success(`Your ${BYOK_PROVIDER_LABELS[provider]} key is saved.`);
  }

  async function handleRemoveByokKey(provider: ByokProviderId) {
    setSavingProvider(provider);
    const { error } = await removeByokKey(provider);
    setSavingProvider(null);
    if (error) {
      toast.error(error);
      return;
    }
    setByokStatus((prev) => ({ keys: prev?.keys.filter((k) => k.provider !== provider) ?? [] }));
    toast.success(`Your ${BYOK_PROVIDER_LABELS[provider]} key was removed.`);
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

  async function handleChangePassword() {
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords don't match.");
      return;
    }
    setPasswordSaving(true);
    const { error } = await updatePassword(newPassword);
    setPasswordSaving(false);
    if (error) {
      setPasswordError(error);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated.");
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    const { error } = await deleteAccount();
    if (error) {
      setDeleting(false);
      toast.error(`Couldn't delete your account: ${error}`);
      return;
    }
    // Full navigation — same reason as handleSignOut above.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional, see comment above
    window.location.href = "/";
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <h1 className="font-heading text-3xl text-foreground">Settings</h1>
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
        <Link
          href="/app/billing"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <CreditCard className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-foreground">Billing & usage</span>
              <span className="block text-xs text-muted-foreground">
                Your plan, generation costs, and payment history
              </span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      {configured && (
        <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-semibold text-foreground">Account</h2>
          {authLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking session…
            </p>
          ) : user ? (
            <>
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

              <div className="space-y-3 border-t border-border pt-4">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Lock className="h-3.5 w-3.5" /> Password
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {user.app_metadata?.provider === "google"
                      ? "You signed in with Google. Set a password here if you'd also like to sign in with your email."
                      : "Set a new password for signing in."}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-password">New password</Label>
                    <PasswordInput
                      id="new-password"
                      autoComplete="new-password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirm-password">Confirm password</Label>
                    <PasswordInput
                      id="confirm-password"
                      autoComplete="new-password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>
                {passwordError && (
                  <p role="alert" className="text-xs text-destructive">
                    {passwordError}
                  </p>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={passwordSaving || newPassword.length === 0 || confirmPassword.length === 0}
                  onClick={handleChangePassword}
                  className="gap-1.5"
                >
                  {passwordSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {passwordSaving ? "Updating…" : "Update password"}
                </Button>
              </div>
            </>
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
            <p className="text-xs text-muted-foreground">
              A generation uses whichever of these matches the target model you picked for
              it — e.g. picking a Mistral target model uses your Mistral key below, not
              whichever provider you saved last. No matching key saved falls back to
              SignalPrompt&apos;s shared provider.
            </p>
          )}

          {!byokLoading && (
            <div className="divide-y divide-border rounded-lg border border-border">
              {BYOK_PROVIDER_ORDER.map((provider) => {
                const entry = byokStatus?.keys.find((k) => k.provider === provider);
                const isEditing = editingProvider === provider;
                const isSaving = savingProvider === provider;

                return (
                  <div key={provider} className="px-3 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-foreground">{BYOK_PROVIDER_LABELS[provider]}</p>
                        {entry ? (
                          <p className="text-xs text-muted-foreground">
                            Key ending in <span className="font-mono">{entry.last4}</span>
                          </p>
                        ) : (
                          BYOK_FREE_TIER[provider] && (
                            <p className="text-xs text-muted-foreground">Free tier available, no card required.</p>
                          )
                        )}
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        {entry && !isEditing && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSaving}
                            onClick={() => handleRemoveByokKey(provider)}
                            className="gap-1.5 text-destructive hover:text-destructive"
                          >
                            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                            Remove
                          </Button>
                        )}
                        {!isEditing && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingProvider(provider);
                              setByokKeyInput("");
                            }}
                          >
                            {entry ? "Replace" : "Add key"}
                          </Button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-2 flex gap-2">
                        <div className="flex-1">
                          <PasswordInput
                            autoComplete="off"
                            autoFocus
                            placeholder={`Paste your ${BYOK_PROVIDER_LABELS[provider]} API key`}
                            value={byokKeyInput}
                            onChange={(e) => setByokKeyInput(e.target.value)}
                          />
                        </div>
                        <Button
                          onClick={() => handleSaveByokKey(provider)}
                          disabled={isSaving || byokKeyInput.trim().length === 0}
                          className="shrink-0"
                        >
                          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={isSaving}
                          onClick={() => setEditingProvider(null)}
                          className="shrink-0"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="mt-6 space-y-6 rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold text-foreground">Defaults</h2>

        <div className="space-y-1.5">
          <Label>Default target model</Label>
          <ProviderModelPicker
            disabled={settingsLoading}
            value={settings.defaultTargetModel}
            onChange={(v) => update({ defaultTargetModel: v })}
          />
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
              {PROMPT_CATEGORY_GROUPS.map((group) => (
                <SelectGroup key={group.label}>
                  <SelectLabel>{group.label}</SelectLabel>
                  {group.categories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {PROMPT_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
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

      {configured && user && (
        <section className="mt-6 space-y-3 rounded-xl border border-destructive/40 bg-card p-6">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
            <TriangleAlert className="h-3.5 w-3.5" /> Danger zone
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Deleting your account permanently removes your saved prompts, projects, and
            settings. This can&apos;t be undone.
          </p>
          <AlertDialog onOpenChange={(open) => !open && setDeleteConfirmText("")}>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="gap-2 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
                Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes {user.email} and every prompt, project, and
                  setting tied to it. There&apos;s no way to undo this.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="delete-confirm">
                  Type <span className="font-mono font-semibold text-foreground">DELETE</span> to
                  confirm
                </Label>
                <Input
                  id="delete-confirm"
                  autoComplete="off"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteConfirmText !== "DELETE" || deleting}
                  onClick={handleDeleteAccount}
                  className="gap-1.5 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {deleting ? "Deleting…" : "Delete account"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}
    </div>
  );
}
