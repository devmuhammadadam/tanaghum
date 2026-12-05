"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { LoadingIndicator } from "@/components/loading";

import { updateProfileAction } from "@/features/profile/actions";
import AvatarUpload from "@/features/profile/components/avatar-upload";

const initialState = {
  status: "idle" as const,
  message: "",
};

type ProfileSettingsFormProps = {
  fullName: string;
  email: string;
  avatarUrl: string | null;
};

export default function ProfileSettingsForm({
  fullName,
  email,
  avatarUrl,
}: ProfileSettingsFormProps) {
  const t = useTranslations("profile");
  const tl = useTranslations("loading");

  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState,
  );

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{t("personalInformation")}</h2>
        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
          {t("personalInformationDescription")}
        </p>
      </div>

      <div className="border-b border-[var(--border)] pb-6">
        <AvatarUpload avatarUrl={avatarUrl} fullName={fullName} />
      </div>

      <form action={formAction} className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="fullName" className="block text-sm font-semibold">
            {t("fullName")}
          </label>

          <input
            id="fullName"
            name="fullName"
            type="text"
            defaultValue={fullName}
            required
            maxLength={100}
            autoComplete="name"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-semibold">
            {t("email")}
          </label>

          <input
            id="email"
            type="email"
            value={email}
            readOnly
            disabled
            className="w-full cursor-not-allowed rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-[var(--muted)]"
          />

          <p className="text-xs leading-6 text-[var(--muted)]">
            {t("emailReadOnly")}
          </p>
        </div>

        {state.status !== "idle" && (
          <p
            role="status"
            aria-live="polite"
            className={`text-sm ${
              state.status === "success" ? "text-green-600" : "text-red-600"
            }`}
          >
            {t(state.message)}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-[var(--primary)] px-5 py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <LoadingIndicator label={tl("saving")} size="sm" />
          ) : (
            t("saveChanges")
          )}
        </button>
      </form>
    </section>
  );
}
