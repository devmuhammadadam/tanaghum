import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { AppBrand } from "@/components/app-brand";
import { createClient } from "@/lib/supabase/server";
import ResetPasswordForm from "@/features/auth/components/reset-password-form";

export default async function ResetPasswordPage() {
  const locale = await getLocale();
  const t = await getTranslations("auth");

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect(`/${locale}/forgot-password?error=expired`);
  }

  // Only a verified password-recovery session may access this page.
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  const amr = claimsData?.claims?.amr;
  const isRecoverySession =
    !claimsError &&
    Array.isArray(amr) &&
    amr.some((entry) =>
      typeof entry === "string"
        ? entry === "recovery"
        : typeof entry === "object" &&
          entry !== null &&
          "method" in entry &&
          entry.method === "recovery",
    );

  if (!isRecoverySession) {
    redirect(`/${locale}/forgot-password?error=expired`);
  }

  return (
    <main className="page-container flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-md space-y-8">
        <AppBrand size="lg" alignment="center" />
        <header className="space-y-3 text-center">
          <h1 className="text-3xl font-bold">
            {t("resetPassword.title")}
          </h1>

          <p className="text-sm leading-7 text-[var(--muted)]">
            {t("resetPassword.description")}
          </p>
        </header>

        <ResetPasswordForm locale={locale as "en" | "ar"} />

        <p className="text-center text-sm">
          <Link
            href="/login"
            className="font-semibold text-[var(--primary)] transition hover:opacity-80"
          >
            {t("forgotPassword.backToLogin")}
          </Link>
        </p>
      </div>
    </main>
  );
}
