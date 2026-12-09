import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";

type CallbackContext = {
  params: Promise<{ locale: string }>;
};

export async function GET(
  request: NextRequest,
  { params }: CallbackContext,
) {
  const { locale: requestedLocale } = await params;

  const locale = routing.locales.includes(
    requestedLocale as (typeof routing.locales)[number],
  )
    ? requestedLocale
    : routing.defaultLocale;

  const url = request.nextUrl.clone();
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");

  const isPasswordReset = next === "password-reset";

  const failurePath = isPasswordReset
    ? `/${locale}/forgot-password?error=callback`
    : `/${locale}/login?error=callback`;

  if (!code) {
    return NextResponse.redirect(new URL(failurePath, request.url));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("[AUTH_CALLBACK_ERROR]", {
      message: error.message,
      status: error.status,
      code: error.code,
    });

    return NextResponse.redirect(new URL(failurePath, request.url));
  }

  return NextResponse.redirect(
    new URL(
      isPasswordReset
        ? `/${locale}/reset-password`
        : `/${locale}/dashboard`,
      request.url,
    ),
  );
}
