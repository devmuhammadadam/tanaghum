import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { createClient } from "@/lib/supabase/server";
import ProfileSettingsForm from "@/features/profile/components/profile-settings-form";
import DeleteAccountSection from "@/features/account/components/delete-account-section";

export default async function SettingsPage() {
  const locale = await getLocale();
  const t = await getTranslations("profile");

  const supabase = await createClient();

  // Verify the authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  // Load the user's profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to load user profile:", profileError);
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
            fullName={fullName}
            email={email}
            avatarUrl={profile?.avatar_url ?? null}
          />
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <DeleteAccountSection />
        </div>
      </div>
    </main>
  );
}
