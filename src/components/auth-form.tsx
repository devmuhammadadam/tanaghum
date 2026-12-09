"use client";

import { useActionState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

import {
  signInAction,
  signUpAction,
  type AuthActionState,
} from "@/lib/auth/actions";

type AuthFormProps = {
  mode: "login" | "register";
  locale: "en" | "ar";
};

const initialState: AuthActionState = {
  error: null,
  success: null,
};

export function AuthForm({ mode, locale }: AuthFormProps) {
  const t = useTranslations("auth");
  const isRegister = mode === "register";

  const [state, formAction, pending] = useActionState(
    isRegister ? signUpAction : signInAction,
    initialState,
  );

  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />

      {isRegister && (
        <div className="space-y-2">
          <label htmlFor="fullName" className="form-label">
            {t("fullName")}
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            placeholder={t("fullNamePlaceholder")}
            className="form-input"
          />
        </div>
      )}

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
          placeholder={t("emailPlaceholder")}
          className="form-input"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="form-label">
          {t("password")}
        </label>

        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={isRegister ? 8 : 1}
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

        {isRegister && (
          <p className="text-xs text-[var(--muted)]">
            {t("passwordHint")}
          </p>
        )}
      </div>

      {!isRegister && (
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-[var(--primary)] transition hover:opacity-80"
          >
            {t("forgotPassword.link")}
          </Link>
        </div>
      )}

      {isRegister && (
        <div className="space-y-2">
          <label htmlFor="confirmPassword" className="form-label">
            {t("confirmPassword")}
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder={t("confirmPasswordPlaceholder")}
            className="form-input"
          />
        </div>
      )}

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
        >
          {t(`errors.${state.error}`)}
        </p>
      )}

      {state.success === "checkEmail" && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
        >
          {t("checkEmail")}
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
          t(isRegister ? "createAccount" : "loginButton")
        )}
      </button>
    </form>
  );
}
