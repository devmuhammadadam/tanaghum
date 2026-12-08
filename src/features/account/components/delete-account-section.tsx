"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import { LoadingIndicator } from "@/components/loading";
import { deleteAccountAction } from "@/features/account/actions";

const initialState = {
  status: "idle" as const,
  message: "" as const,
};

export default function DeleteAccountSection() {
  const t = useTranslations("profile");

  const [state, formAction, isPending] = useActionState(
    deleteAccountAction,
    initialState,
  );

  return (
    <section className="space-y-6 border-t border-red-500/30 pt-8">
      <div>
        <h2 className="text-xl font-bold text-red-600">
          {t("deleteAccount")}
        </h2>

        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
          {t("deleteAccountDescription")}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-5">
        <h3 className="font-semibold">
          {t("deleteAccountWarningTitle")}
        </h3>

        <p className="text-sm leading-7 text-[var(--muted)]">
          {t("deleteAccountWarning")}
        </p>
      </div>

      <form action={formAction} className="space-y-5">
        <label
          htmlFor="delete-account-confirmation"
          className="flex cursor-pointer items-start gap-3 text-sm leading-7"
        >
          <input
            id="delete-account-confirmation"
            name="confirmation"
            type="checkbox"
            value="on"
            required
            disabled={isPending}
            className="mt-1 size-4 shrink-0 accent-red-600"
          />

          <span>{t("deleteAccountConfirmation")}</span>
        </label>

        {state.status === "error" && (
          <p
            role="alert"
            aria-live="assertive"
            className="text-sm font-medium text-red-600"
          >
            {t(state.message)}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <LoadingIndicator label={t("deletingAccount")} size="sm" />
          ) : (
            t("deleteAccountButton")
          )}
        </button>
      </form>
    </section>
  );
}
