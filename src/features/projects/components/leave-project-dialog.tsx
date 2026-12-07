"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, LogOut, X } from "lucide-react";

import { LoadingIndicator } from "@/components/loading";
import { leaveProjectAction } from "../actions";

export default function LeaveProjectDialog({
  projectId,
  isCollapsed,
  isOwner,
}: {
  projectId: string;
  isCollapsed: boolean;
  isOwner: boolean;
}) {
  const t = useTranslations("projects");
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleLeave() {
    if (isOwner) return;

    setError("");

    startTransition(async () => {
      const result = await leaveProjectAction(projectId);

      if (result.status === "error") {
        setError(result.message);
        return;
      }

      setIsOpen(false);
      router.push("/dashboard");
    });
  }

  function closeModal() {
    if (!isPending) {
      setIsOpen(false);
      setError("");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`flex w-full rounded-xl font-medium text-red-500 transition hover:bg-red-500/10 disabled:opacity-50 ${
          isCollapsed
            ? "h-10 items-center justify-center px-2"
            : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
        }`}
        aria-label={t("leaveProject")}
        title={t("leaveProject")}
      >
        <LogOut size={isCollapsed ? 17 : 19} className="shrink-0" />
        {!isCollapsed && (
          <span className="min-w-0 max-w-full whitespace-normal break-words text-center sm:text-start">
            {t("leaveProject")}
          </span>
        )}
      </button>

      {isOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-project-title"
            className="relative w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={closeModal}
              disabled={isPending}
              aria-label={t("cancel")}
              className="absolute end-5 top-5 flex size-9 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-secondary)] disabled:opacity-50"
            >
              <X size={20} />
            </button>

            <div className="flex size-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
              <AlertTriangle size={24} />
            </div>

            <h2
              id="leave-project-title"
              className="mt-5 text-xl font-bold"
            >
              {isOwner
                ? t("ownerCannotLeaveTitle")
                : t("leaveTitle")}
            </h2>

            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              {isOwner
                ? t("ownerCannotLeaveDescription")
                : t("leaveDescription")}
            </p>

            {!isOwner && (
              <p className="mt-2 text-sm font-medium leading-7 text-red-500">
                {t("leaveWarning")}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
              >
                {t.has(error) ? t(error) : t("projectLeaveFailed")}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              {!isOwner && (
                <button
                  type="button"
                  onClick={handleLeave}
                  disabled={isPending}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? (
                    <LoadingIndicator label={t("leaving")} size="sm" />
                  ) : (
                    <>
                      <LogOut size={16} />
                      {t("confirmLeaveButton")}
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={closeModal}
                disabled={isPending}
                className="secondary-button disabled:opacity-50"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
