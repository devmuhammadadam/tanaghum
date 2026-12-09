"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  resetPasswordAction,
  type ResetPasswordActionState,
} from "@/lib/auth/actions";

type ResetPasswordFormProps = {
  locale: "en" | "ar";
};

const initialState: ResetPasswordActionState = {
  error: null,
};

export default function ResetPasswordForm({
  locale,
}: ResetPasswordFormProps) {
  const t = useTranslations("auth");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [state, formAction, pending] = useActionState(
    resetPasswordAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />

      <div className="space-y-2">
        <label htmlFor="password" className="form-label">
          {t("password")}
        </label>

        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder={t("passwordPlaceholder")}
            className="form-input pe-12"
          />

          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? t("hidePassword") : t("showPassword")}
            className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-[var(--muted)] transition hover:text-[var(--foreground)]"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <p className="text-xs text-[var(--muted)]">
          {t("passwordHint")}
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="confirmPassword" className="form-label">
          {t("confirmPassword")}
        </label>

        <div className="relative">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder={t("confirmPasswordPlaceholder")}
            className="form-input pe-12"
          />

          <button
            type="button"
            onClick={() => setShowConfirmPassword((value) => !value)}
            aria-label={
              showConfirmPassword ? t("hidePassword") : t("showPassword")
            }
            className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-[var(--muted)] transition hover:text-[var(--foreground)]"
          >
            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-7 text-red-600 dark:text-red-400"
        >
          {t(`resetPassword.errors.${state.error}`)}
        </p>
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
          t("resetPassword.submit")
        )}
      </button>
    </form>
  );
}
