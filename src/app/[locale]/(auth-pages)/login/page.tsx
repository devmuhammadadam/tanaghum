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
    title: t("loginTitle"),
  };
}

export default async function LoginPage() {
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
            {t("loginTitle")}
          </h1>

          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
            {t("loginDescription")}
          </p>

          <div className="mt-8">
            <AuthForm mode="login" locale={locale as "en" | "ar"} />
          </div>

          <p className="mt-7 text-center text-sm text-[var(--muted)]">
            {t("noAccount")}{" "}
            <Link
              href="/register"
              className="font-semibold text-[var(--primary)] hover:underline"
            >
              {t("registerLink")}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
