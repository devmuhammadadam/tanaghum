"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

export function SiteFooter() {
  const pathname = usePathname();
  const t = useTranslations("landing");
  const app = useTranslations("app");

  const isAuthPage =
    /^\/(ar|en)\/(login|register|forgot-password|reset-password)$/.test(
      pathname,
    );

  if (isAuthPage) return null;

  const currentYear = new Date().getFullYear();

  return (
    <footer className="flex justify-center items-center border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="py-6 text-center text-xs text-[var(--muted)] sm:text-start">
        © {currentYear} {app("name")}. {t("copyright")}
      </div>
    </footer>
  );
}
