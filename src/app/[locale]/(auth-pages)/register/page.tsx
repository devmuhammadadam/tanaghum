import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "@/features/auth/components/auth-form";
import { AppBrand } from "@/components/app-brand";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");

  return {
    title: t("registerTitle"),
  };
}

export default async function RegisterPage() {
  const locale = await getLocale();
  const t = await getTranslations("auth");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(`/${locale}/dashboard`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <AppBrand size="lg" alignment="center" />
        </div>

        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-xl shadow-black/5 sm:p-9">
          <h1 className="text-3xl font-bold tracking-tight">
            {t("registerTitle")}
          </h1>

          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
            {t("registerDescription")}
          </p>

          <div className="mt-8">
            <AuthForm mode="register" locale={locale as "en" | "ar"} />
          </div>

          <p className="mt-7 text-center text-sm text-[var(--muted)]">
            {t("haveAccount")}{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--primary)] hover:underline"
            >
              {t("loginLink")}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
