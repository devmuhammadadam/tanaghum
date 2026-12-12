import type { Metadata } from "next";

import { Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import enMessages from "../../../messages/en.json";
import arMessages from "../../../messages/ar.json";
import { notFound } from "next/navigation";

import { Providers } from "@/components/providers";
import { NavigationLoadingProvider } from "@/components/loading";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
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

const arabicFont = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm-plex-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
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

  const title = isArabic ? "تناغم" : "Tanaghum";
  const description = isArabic
    ? "حيث تعمل الفرق بتناغم. نظّم المشاريع والمهام وتعاون مع فريقك في مساحة عمل واحدة."
    : "Where teams work in harmony. Organize projects, manage tasks, and collaborate with your team in one workspace.";

  const siteUrl = process.env.SITE_URL?.trim() || "https://tanaghum-cloud.vercel.app";
  const image = isArabic ? "/images/hero-ar.webp" : "/images/hero-en.webp";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: isArabic ? "%s | تناغم" : "%s | Tanaghum",
    },
    description,
    applicationName: title,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        ar: "/ar",
      },
    },
    openGraph: {
      type: "website",
      siteName: title,
      title,
      description,
      url: `/${locale}`,
      locale: isArabic ? "ar_EG" : "en_US",
      alternateLocale: isArabic ? ["en_US"] : ["ar_EG"],
      images: [
        {
          url: image,
          width: 1440,
          height: 800,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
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

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let currentUser: {
    id: string;
    username: string | null;
    fullName: string | null;
    avatarUrl: string | null;
  } | null = null;

  if (user) {
    const { data: profile, error: profileError } = await supabase.rpc(
      "get_my_profile_settings_with_username",
    );

    if (profileError) {
      console.error("Failed to load current user profile:", {
        code: profileError.code,
        message: profileError.message,
      });
    }

    const metadataName = user.user_metadata?.full_name;
    const metadataAvatar = user.user_metadata?.avatar_url;

    const fullName =
      profile?.full_name ??
      (typeof metadataName === "string" ? metadataName : null);

    const username =
      typeof profile?.username === "string" ? profile.username : null;

    const rawAvatar =
      profile?.avatar_url ??
      (typeof metadataAvatar === "string" ? metadataAvatar : null);

    let avatarUrl: string | null = null;

    if (typeof rawAvatar === "string") {
      try {
        const parsedUrl = new URL(rawAvatar);

        if (parsedUrl.protocol === "https:") {
          avatarUrl = parsedUrl.toString();
        }
      } catch {
        avatarUrl = null;
      }
    }

    currentUser = {
      id: user.id,
      username,
      fullName,
      avatarUrl,
    };
  }

  return (
    <html
      lang={locale}
      dir={direction}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${arabicFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <NavigationLoadingProvider>
              <div className="flex min-h-screen flex-col">
                <SiteHeader
                  locale={locale as "en" | "ar"}
                  currentUser={currentUser}
                />

                <div className="flex-1">{children}</div>

                <SiteFooter />
              </div>
            </NavigationLoadingProvider>
          </NextIntlClientProvider>
        </Providers>
      </body>
    </html>
  );
}
