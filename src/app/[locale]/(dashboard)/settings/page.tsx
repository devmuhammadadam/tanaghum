import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { createClient } from "@/lib/supabase/server";
import ProfileSettingsForm from "@/features/profile/components/profile-settings-form";
import DeleteAccountSection from "@/features/account/components/delete-account-section";
import type { MyProfileSettings } from "@/features/profile/types";

function parseProfileSettings(value: unknown): MyProfileSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const profile = value as Record<string, unknown>;

  if (
    typeof profile.id !== "string" ||
    typeof profile.username !== "string" ||
    !(profile.full_name === null || typeof profile.full_name === "string") ||
    !(profile.avatar_url === null || typeof profile.avatar_url === "string") ||
    !(profile.bio === null || typeof profile.bio === "string") ||
    !(
      profile.contact_email === null ||
      typeof profile.contact_email === "string"
    ) ||
    !(profile.phone === null || typeof profile.phone === "string") ||
    !Array.isArray(profile.external_links) ||
    !profile.external_links.every(
      (link) =>
        link !== null &&
        typeof link === "object" &&
        !Array.isArray(link) &&
        typeof (link as Record<string, unknown>).url === "string",
    )
  ) {
    return null;
  }

  return profile as unknown as MyProfileSettings;
}

export default async function SettingsPage() {
  const locale = await getLocale();
  const t = await getTranslations("profile");

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  const { data, error: profileError } = await supabase.rpc(
    "get_my_profile_settings_with_username",
  );

  if (profileError) {
    console.error("Failed to load user profile settings:", profileError);
  }

  const profile = parseProfileSettings(data);

  if (data && !profile) {
    console.error("Invalid profile settings response.");
  }

  const fullName = profile?.full_name || user.user_metadata?.full_name || "";

  const email = user.email ?? "";

  return (
    <main className="page-container min-h-screen py-12 sm:py-16">
      <div className="mx-auto max-w-3xl space-y-10">
        <header>
          <p className="section-eyebrow">{t("eyebrow")}</p>

          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t("title")}</h1>

          <p className="mt-3 max-w-2xl leading-8 text-[var(--muted)]">
            {t("description")}
          </p>
        </header>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <ProfileSettingsForm
            username={profile?.username ?? ""}
            usernameChangedAt={profile?.username_changed_at ?? null}
            fullName={fullName}
            email={email}
            avatarUrl={profile?.avatar_url ?? null}
            bio={profile?.bio ?? null}
            contactEmail={profile?.contact_email ?? null}
            phone={profile?.phone ?? null}
            externalLinks={profile?.external_links ?? []}
          />
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <DeleteAccountSection />
        </div>
      </div>
    </main>
  );
}
