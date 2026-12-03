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

  if (!code) {
    return NextResponse.redirect(
      new URL(`/${locale}/login?error=callback`, request.url),
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(`/${locale}/login?error=callback`, request.url),
    );
  }

  return NextResponse.redirect(
    new URL(`/${locale}/dashboard`, request.url),
  );
}
