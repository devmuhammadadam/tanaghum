"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

type Locale = "en" | "ar";

type LocalePreferenceSyncProps = {
  locale: Locale;
};

function getBrowserLocale(): Locale {
  const languages = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  for (const language of languages) {
    const baseLanguage = language.toLowerCase().split("-")[0];

    if (baseLanguage === "ar" || baseLanguage === "en") {
      return baseLanguage;
    }
  }

  return "en";
}

export function LocalePreferenceSync({
  locale,
}: LocalePreferenceSyncProps) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    function handleLanguageChange() {
      const preferredLocale = getBrowserLocale();

      if (preferredLocale !== locale) {
        router.replace(pathname, { locale: preferredLocale });
      }
    }

    window.addEventListener("languagechange", handleLanguageChange);

    return () => {
      window.removeEventListener("languagechange", handleLanguageChange);
    };
  }, [locale, pathname, router]);

  return null;
}
