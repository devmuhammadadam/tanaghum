import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import enMessages from "../../../messages/en.json";
import arMessages from "../../../messages/ar.json";
import { notFound } from "next/navigation";

import { LocalePreferenceSync } from "@/components/locale-preference-sync";
import { Providers } from "@/components/providers";
import { routing } from "@/i18n/routing";

import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === "ar";

  return {
    title: {
      default: isArabic ? "تناغم" : "Tanaghum",
      template: isArabic ? "%s | تناغم" : "%s | Tanaghum",
    },
    description: isArabic
      ? "حيث تعمل الفرق بتناغم"
      : "Where teams work in harmony",
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = locale === "ar" ? arMessages : enMessages;
  const direction = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={direction}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <LocalePreferenceSync locale={locale} />
            {children}
          </NextIntlClientProvider>
        </Providers>
      </body>
    </html>
  );
}
