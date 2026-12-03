import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight, Layers3 } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "@/components/auth-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");

  return {
    title: t("registerTitle"),
  };
}

export default async function RegisterPage() {
  const locale = await getLocale();
  const t = await getTranslations("auth");
  const app = await getTranslations("app");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(`/${locale}/dashboard`);
  }

  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-sm text-[var(--muted)] transition hover:text-[var(--foreground)]"
        >
          <BackIcon size={17} />
          {t("backHome")}
        </Link>

        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
            <Layers3 size={24} />
          </span>
          <span className="text-2xl font-bold">{app("name")}</span>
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
