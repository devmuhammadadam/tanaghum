import { useTranslations } from "next-intl";

export function SiteFooter() {
  const t = useTranslations("landing");
  const app = useTranslations("app");

  const currentYear = new Date().getFullYear();

  return (
    <footer className="flex justify-center items-center border-t border-[var(--border)] bg-[var(--surface)]">
      {/* Copyright */}
      <div className="py-6 text-center text-xs text-[var(--muted)] sm:text-start">
        © {currentYear} {app("name")}. {t("copyright")}
      </div>
    </footer>
  );
}
