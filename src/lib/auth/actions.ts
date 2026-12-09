"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./schemas";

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

function getOrigin() {
  const siteUrl = process.env.SITE_URL?.trim();

  if (!siteUrl) {
    throw new Error("SITE_URL environment variable is missing.");
  }

  try {
    const url = new URL(siteUrl);

    if (
      url.protocol !== "http:" &&
      url.protocol !== "https:"
    ) {
      throw new Error("SITE_URL must use HTTP or HTTPS.");
    }

    return url.origin;
  } catch {
    throw new Error("SITE_URL must be a valid absolute URL.");
  }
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
    const origin = getOrigin();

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


export type ForgotPasswordActionState = {
  error: "invalidInput" | "unexpected" | null;
  success: "emailSent" | null;
};

export async function forgotPasswordAction(
  _previousState: ForgotPasswordActionState,
  formData: FormData,
): Promise<ForgotPasswordActionState> {
  const locale = getLocale(formData);

  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: "invalidInput", success: null };
  }

  try {
    const supabase = await createClient();
    const origin = getOrigin();

    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${origin}/${locale}/auth/callback?next=password-reset`,
      },
    );

    if (error) {
      console.error("[PASSWORD_RESET_REQUEST_ERROR]", {
        message: error.message,
        status: error.status,
        code: error.code,
      });
    }

    // Keep the response generic to avoid revealing whether an account exists.
    return { error: null, success: "emailSent" };
  } catch (error) {
    console.error("[PASSWORD_RESET_REQUEST_ERROR]", error);

    return { error: "unexpected", success: null };
  }
}


export type ResetPasswordActionState = {
  error: "invalidInput" | "updateFailed" | "unexpected" | null;
};

export async function resetPasswordAction(
  _previousState: ResetPasswordActionState,
  formData: FormData,
): Promise<ResetPasswordActionState> {
  const locale = getLocale(formData);

  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: "invalidInput" };
  }

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { error: "updateFailed" };
    }

    // Enforce recovery-session authorization on the server action itself.
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();

    const amr = claimsData?.claims?.amr;
    const isRecoverySession =
      !claimsError &&
      Array.isArray(amr) &&
      amr.some((entry) =>
        typeof entry === "string"
          ? entry === "recovery"
          : typeof entry === "object" &&
            entry !== null &&
            "method" in entry &&
            entry.method === "recovery",
      );

    if (!isRecoverySession) {
      return { error: "updateFailed" };
    }

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      console.error("[RESET_PASSWORD_ERROR]", {
        message: error.message,
        status: error.status,
        code: error.code,
      });

      return { error: "updateFailed" };
    }

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      console.error("[RESET_PASSWORD_SIGN_OUT_ERROR]", {
        message: signOutError.message,
        status: signOutError.status,
        code: signOutError.code,
      });
    }

    redirect(`/${locale}/login?passwordReset=success`);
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

    console.error("[RESET_PASSWORD_ERROR]", error);
    return { error: "unexpected" };
  }
}
