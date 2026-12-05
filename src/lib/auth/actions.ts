"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "./schemas";

export type AuthActionState = {
  error:
    | "invalidInput"
    | "invalidCredentials"
    | "registrationFailed"
    | "unexpected"
    | null;
  success: "checkEmail" | null;
};

const initialState: AuthActionState = {
  error: null,
  success: null,
};

function getLocale(formData: FormData) {
  const locale = formData.get("locale");
  return locale === "ar" ? "ar" : "en";
}

async function getOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");

  if (origin) {
    return origin;
  }

  const referer = requestHeaders.get("referer");

  if (referer) {
    return new URL(referer).origin;
  }

  return "http://localhost:3000";
}

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = getLocale(formData);

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { ...initialState, error: "invalidInput" };
  }

  try {
    const supabase = await createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      return { ...initialState, error: "invalidCredentials" };
    }

    redirect(`/${locale}/dashboard`);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }

    return { ...initialState, error: "unexpected" };
  }
}

export async function signUpAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = getLocale(formData);

  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      ...initialState,
      error: "invalidInput",
    };
  }

  try {
    const supabase = await createClient();
    const origin = await getOrigin();

    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.fullName,
        },
        emailRedirectTo: `${origin}/${locale}/auth/callback`,
      },
    });

    if (error || !data.user) {
      console.error("[SIGN_UP_ERROR]", {
        message: error?.message,
        status: error?.status,
        code: error?.code,
        hasUser: Boolean(data.user),
      });

      return { ...initialState, error: "registrationFailed" };
    }

    // The database trigger creates the profile automatically.
    // When email confirmation is enabled, the user must verify
    // the email before receiving an authenticated session.
    if (!data.session) {
      return {
        ...initialState,
        success: "checkEmail",
      };
    }

    redirect(`/${locale}/dashboard`);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }

    return { ...initialState, error: "unexpected" };
  }
}

export async function signOutAction(formData: FormData) {
  const locale = getLocale(formData);
  const returnToHome = formData.get("returnTo") === "home";
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect(returnToHome ? `/${locale}` : `/${locale}/login`);
}
