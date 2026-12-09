"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  forgotPasswordAction,
  type ForgotPasswordActionState,
} from "@/lib/auth/actions";

type ForgotPasswordFormProps = {
  locale: "en" | "ar";
};

const initialState: ForgotPasswordActionState = {
  error: null,
  success: null,
};

export default function ForgotPasswordForm({
  locale,
}: ForgotPasswordFormProps) {
  const t = useTranslations("auth");

  const [state, formAction, pending] = useActionState(
    forgotPasswordAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />

      <div className="space-y-2">
        <label htmlFor="email" className="form-label">
          {t("email")}
        </label>

        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder={t("emailPlaceholder")}
          className="form-input"
        />
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
        >
          {t(`forgotPassword.errors.${state.error}`)}
        </p>
      )}

      {state.success === "emailSent" && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm leading-7 text-emerald-700 dark:text-emerald-400"
        >
          {t("forgotPassword.emailSent")}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="primary-button w-full"
      >
        {pending ? (
          <>
            <LoaderCircle size={18} className="animate-spin" />
            {t("processing")}
          </>
        ) : (
          t("forgotPassword.submit")
        )}
      </button>
    </form>
  );
}
