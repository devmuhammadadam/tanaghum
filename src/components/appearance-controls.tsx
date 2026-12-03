"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTheme } from "@teispace/next-themes";
import { Check, ChevronDown, Globe2, Moon, Sun } from "lucide-react";

type LocaleOption = "en" | "ar";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function AppearanceControls() {
  const locale = useLocale() as LocaleOption;
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("appearance");
  const { theme, setTheme } = useTheme<"light" | "dark">();

  const [languageOpen, setLanguageOpen] = useState(false);
  const languageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!languageOpen) return;

    function handleOutsideClick(event: MouseEvent) {
      if (
        languageMenuRef.current &&
        !languageMenuRef.current.contains(event.target as Node)
      ) {
        setLanguageOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLanguageOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [languageOpen]);

  const mounted = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  function openLanguageMenu() {
    const nextLocale: LocaleOption = locale === "en" ? "ar" : "en";

    // تحميل الصفحة باللغة الأخرى مسبقًا
    router.prefetch(pathname, { locale: nextLocale });

    setLanguageOpen(true);
  }

  function switchLanguage(nextLocale: LocaleOption) {
    if (nextLocale === locale) {
      setLanguageOpen(false);
      return;
    }

    const secure = window.location.protocol === "https:" ? "; Secure" : "";

    document.cookie = `NEXT_LOCALE=${nextLocale}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`;

    setLanguageOpen(false);
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div className="flex items-center gap-2 max-[600px]:gap-1.5">
      {/* Language selector */}
      <div ref={languageMenuRef} className="relative z-20">
        <button
          type="button"
          className="relative z-20 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-primary/20 bg-transparent px-3 text-sm font-semibold text-foreground transition duration-200 hover:border-primary/45 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary max-[600px]:min-h-9 max-[600px]:gap-1.5 max-[600px]:px-2 max-[600px]:text-xs max-[390px]:min-h-8 max-[390px]:px-1.5"
          onClick={() => {
            if (languageOpen) {
              setLanguageOpen(false);
            } else {
              openLanguageMenu();
            }
          }}
          aria-expanded={languageOpen}
          aria-haspopup="menu"
          aria-label={t("switchLanguage")}
        >
          <Globe2 size={19} aria-hidden="true" />

          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${
              languageOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {languageOpen && (
          <>
            <div
              className="absolute start-1/2 top-[calc(100%+0.65rem)] z-20 w-[13.5rem] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 text-foreground shadow-[0_14px_35px_rgba(20,20,50,0.14)] rtl:translate-x-1/2"
              role="menu"
            >
              <button
                type="button"
                role="menuitem"
                className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-sm transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                onClick={() => switchLanguage("en")}
              >
                <span>English</span>
                {locale === "en" && (
                  <Check size={17} className="text-primary" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-sm transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                onClick={() => switchLanguage("ar")}
              >
                <span>العربية</span>
                {locale === "ar" && (
                  <Check size={17} className="text-primary" />
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Theme toggle */}
      <div
        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 p-1 max-[600px]:min-h-9 max-[390px]:min-h-8"
        role="group"
        aria-label={t("theme")}
      >
        <button
          type="button"
          className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[0_3px_9px_color-mix(in_srgb,var(--primary)_25%,transparent)] transition duration-200 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 max-[600px]:size-7 max-[390px]:size-6"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          disabled={!mounted}
          aria-label={theme === "dark" ? t("light") : t("dark")}
          title={theme === "dark" ? t("light") : t("dark")}
        >
          {mounted && theme === "dark" ? (
            <Sun size={18} aria-hidden="true" />
          ) : (
            <Moon size={18} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
