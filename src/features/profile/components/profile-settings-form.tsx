"use client";

import { useState, useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { LoadingIndicator } from "@/components/loading";

import {
  updateProfileAction,
  checkUsernameAvailabilityAction,
  updateUsernameAction,
} from "@/features/profile/actions";
import AvatarUpload from "@/features/profile/components/avatar-upload";
import type { ExternalLink } from "@/features/profile/types";

const initialState = {
  status: "idle" as const,
  message: "",
};

type ProfileSettingsFormProps = {
  username: string;
  usernameChangedAt: string | null;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  contactEmail: string | null;
  phone: string | null;
  externalLinks: ExternalLink[];
};

export default function ProfileSettingsForm({
  username: initialUsername,
  usernameChangedAt,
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

  const [externalLinks, setExternalLinks] =
    useState<ExternalLink[]>(initialExternalLinks);

  const [username, setUsername] = useState(initialUsername);
  const [savedUsername, setSavedUsername] = useState(initialUsername);
  const [usernameAvailability, setUsernameAvailability] = useState<
    "idle" | "checking" | "available" | "unavailable" | "invalid" | "error"
  >("idle");
  const [usernamePending, setUsernamePending] = useState(false);
  const [usernameMessage, setUsernameMessage] = useState("");

  const nextUsernameChangeAt = usernameChangedAt
    ? new Date(new Date(usernameChangedAt).getTime() + 7 * 24 * 60 * 60 * 1000)
    : null;

  const normalizedUsername = username.trim().toLowerCase();
  const usernamePattern = /^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/;
  const usernameIsValid = usernamePattern.test(normalizedUsername);
  const usernameChanged = normalizedUsername !== savedUsername;

  useEffect(() => {
    let cancelled = false;

    setUsernameMessage("");

    if (!usernameChanged) {
      setUsernameAvailability("idle");
      return;
    }

    if (!usernameIsValid) {
      setUsernameAvailability("invalid");
      return;
    }

    setUsernameAvailability("checking");

    const timeout = setTimeout(async () => {
      const result = await checkUsernameAvailabilityAction(normalizedUsername);

      if (!cancelled) {
        setUsernameAvailability(result);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [normalizedUsername, usernameChanged, usernameIsValid]);

  async function handleUsernameSave() {
    if (
      !usernameChanged ||
      !usernameIsValid ||
      usernameAvailability !== "available" ||
      usernamePending
    ) {
      return;
    }

    setUsernamePending(true);
    setUsernameMessage("");

    try {
      const result = await updateUsernameAction(normalizedUsername);

      setUsernameMessage(result.message);

      if (result.status === "success") {
        setSavedUsername(normalizedUsername);
        setUsername(normalizedUsername);
        setUsernameAvailability("idle");
      }
    } catch {
      setUsernameMessage("usernameUpdateFailed");
    } finally {
      setUsernamePending(false);
    }
  }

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
          <p className="text-xs text-[var(--muted)]">{t("bioHint")}</p>
        </div>

        <div className="space-y-4 border-b border-[var(--border)] pb-6">
          <div>
            <h3 className="text-base font-bold">{t("username")}</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
              {t("usernameDescription")}
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="username" className="block text-sm font-semibold">
              {t("username")}
            </label>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                minLength={3}
                maxLength={20}
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                aria-describedby="username-hint username-status"
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none transition focus:border-[var(--primary)]"
              />

              <button
                type="button"
                onClick={handleUsernameSave}
                disabled={
                  !usernameChanged ||
                  !usernameIsValid ||
                  usernameAvailability !== "available" ||
                  usernamePending
                }
                className="rounded-xl bg-[var(--primary)] px-5 py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {usernamePending ? (
                  <LoadingIndicator label={tl("saving")} size="sm" />
                ) : (
                  t("saveUsername")
                )}
              </button>
            </div>

            <p
              id="username-hint"
              className="text-xs leading-6 text-[var(--muted)]"
            >
              {t("usernameHint")}
            </p>

            {nextUsernameChangeAt &&
              nextUsernameChangeAt.getTime() > Date.now() && (
                <p className="text-xs leading-6 text-[var(--muted)]">
                  {t("usernameNextChangeAt", {
                    date: new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(nextUsernameChangeAt),
                  })}
                </p>
              )}

            <p
              id="username-status"
              role="status"
              aria-live="polite"
              className={`text-sm ${
                usernameAvailability === "available"
                  ? "text-green-600"
                  : usernameAvailability === "unavailable" ||
                      usernameAvailability === "invalid" ||
                      usernameAvailability === "error"
                    ? "text-red-600"
                    : "text-[var(--muted)]"
              }`}
            >
              {usernameMessage
                ? t(usernameMessage)
                : usernameAvailability === "idle"
                  ? ""
                  : t(
                      `username${usernameAvailability.charAt(0).toUpperCase()}${usernameAvailability.slice(1)}`,
                    )}
            </p>
          </div>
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
          <label htmlFor="contactEmail" className="block text-sm font-semibold">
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
          <p className="text-xs text-[var(--muted)]">{t("contactEmailHint")}</p>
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
            value={JSON.stringify(
              externalLinks.filter((link) => link.url.trim().length > 0),
            )}
          />

          {externalLinks.map((link, index) => (
            <div key={index} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor={`external-link-${index}`} className="sr-only">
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
