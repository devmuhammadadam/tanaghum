"use client";

import { useState, useActionState } from "react";
import { useTranslations } from "next-intl";
import { LoadingIndicator } from "@/components/loading";

import { updateProfileAction } from "@/features/profile/actions";
import AvatarUpload from "@/features/profile/components/avatar-upload";
import type { ExternalLink } from "@/features/profile/types";

const initialState = {
  status: "idle" as const,
  message: "",
};

type ProfileSettingsFormProps = {
  fullName: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  contactEmail: string | null;
  phone: string | null;
  externalLinks: ExternalLink[];
};

export default function ProfileSettingsForm({
  fullName,
  email,
  avatarUrl,
  bio,
  contactEmail,
  phone,
  externalLinks: initialExternalLinks,
}: ProfileSettingsFormProps) {
  const t = useTranslations("profile");
  const tl = useTranslations("loading");

  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState,
  );

  const [externalLinks, setExternalLinks] = useState<ExternalLink[]>(
    initialExternalLinks,
  );

  function updateExternalLink(index: number, url: string) {
    setExternalLinks((current) =>
      current.map((link, currentIndex) =>
        currentIndex === index ? { url } : link,
      ),
    );
  }

  function addExternalLink() {
    setExternalLinks((current) =>
      current.length < 10 ? [...current, { url: "" }] : current,
    );
  }

  function removeExternalLink(index: number) {
    setExternalLinks((current) =>
      current.filter((_, currentIndex) => currentIndex !== index),
    );
  }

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

      <form action={formAction} className="space-y-6">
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

        <div className="space-y-2">
          <label htmlFor="bio" className="block text-sm font-semibold">
            {t("bio")}
          </label>
          <textarea
            id="bio"
            name="bio"
            defaultValue={bio ?? ""}
            maxLength={500}
            rows={4}
            placeholder={t("bioPlaceholder")}
            className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
          />
          <p className="text-xs text-[var(--muted)]">
            {t("bioHint")}
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="contactEmail"
            className="block text-sm font-semibold"
          >
            {t("contactEmail")}
          </label>
          <input
            id="contactEmail"
            name="contactEmail"
            type="email"
            defaultValue={contactEmail ?? ""}
            maxLength={254}
            autoComplete="email"
            placeholder={t("contactEmailPlaceholder")}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
          />
          <p className="text-xs text-[var(--muted)]">
            {t("contactEmailHint")}
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="block text-sm font-semibold">
            {t("phone")}
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={phone ?? ""}
            maxLength={30}
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
          />
        </div>

        <div className="space-y-4 border-t border-[var(--border)] pt-6">
          <div>
            <h3 className="text-base font-bold">{t("externalLinks")}</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
              {t("externalLinksHint")}
            </p>
          </div>

          <input
            type="hidden"
            name="externalLinks"
            value={JSON.stringify(externalLinks.filter((link) => link.url.trim().length > 0))}
          />

          {externalLinks.map((link, index) => (
            <div key={index} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`external-link-${index}`}
                  className="sr-only"
                >
                  {t("externalLinkNumber", { number: index + 1 })}
                </label>
                <input
                  id={`external-link-${index}`}
                  type="url"
                  value={link.url}
                  onChange={(event) =>
                    updateExternalLink(index, event.target.value)
                  }
                  placeholder="https://"
                  maxLength={2048}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
                />
              </div>

              <button
                type="button"
                onClick={() => removeExternalLink(index)}
                aria-label={t("removeExternalLink")}
                className="rounded-xl border border-[var(--border)] px-3 py-3 text-sm transition hover:bg-[var(--surface-secondary)]"
              >
                {t("remove")}
              </button>
            </div>
          ))}

          {externalLinks.length < 10 && (
            <button
              type="button"
              onClick={addExternalLink}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface-secondary)]"
            >
              + {t("addExternalLink")}
            </button>
          )}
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
