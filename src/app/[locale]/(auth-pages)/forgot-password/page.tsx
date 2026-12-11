import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { AppBrand } from "@/components/app-brand";
import ForgotPasswordForm from "@/features/auth/components/forgot-password-form";

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  const t = await getTranslations("auth");

  return (
    <main className="page-container flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-md space-y-8">
        <AppBrand size="lg" alignment="center" />
        <header className="space-y-3 text-center">
          <h1 className="text-3xl font-bold">
            {t("forgotPassword.title")}
          </h1>

          <p className="text-sm leading-7 text-[var(--muted)]">
            {t("forgotPassword.description")}
          </p>
        </header>

        <ForgotPasswordForm locale={locale as "en" | "ar"} />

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
