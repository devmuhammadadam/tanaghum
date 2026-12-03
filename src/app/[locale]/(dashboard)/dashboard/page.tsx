import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Layers3 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPlaceholder() {
  const locale = await getLocale();
  const t = await getTranslations("dashboard");
  const app = await getTranslations("app");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const fullName =
    user.user_metadata?.full_name || user.email || t("welcomeFallback");

  return (
    <main className="page-container flex min-h-screen flex-col justify-center py-20">
      <div className="mx-auto w-full max-w-2xl">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 sm:p-12">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
            <Layers3 size={27} />
          </div>

          <p className="mt-8 text-sm font-semibold text-[var(--primary)]">
            {app("name")}
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            {t("welcome", { name: fullName })}
          </h1>

          <p className="mt-4 leading-8 text-[var(--muted)]">
            {t("placeholderDescription")}
          </p>
        </div>
      </div>
    </main>
  );
}
