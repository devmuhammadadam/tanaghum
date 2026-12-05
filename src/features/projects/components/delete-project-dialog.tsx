"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, Trash2, X } from "lucide-react";

import { LoadingIndicator } from "@/components/loading";
import { deleteProjectAction } from "../actions";

export default function DeleteProjectDialog({
  projectId,
  projectName,
  variant = "icon",
}: {
  projectId: string;
  projectName: string;
  variant?: "icon" | "button";
}) {
  const t = useTranslations("projects");
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    setError("");

    startTransition(async () => {
      const result = await deleteProjectAction(projectId);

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
        className={
          variant === "button"
            ? "inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
            : "flex size-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-500"
        }
        aria-label={t("deleteProject")}
        title={t("deleteProject")}
      >
        <Trash2 size={16} />
        {variant === "button" && t("deleteProject")}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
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

            <h2 id="delete-project-title" className="mt-5 text-xl font-bold">
              {t("deleteTitle")}
            </h2>

            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              {t("confirmDelete", { name: projectName })}
            </p>

            <p className="mt-2 text-sm font-medium text-red-500">
              {t("deleteWarning")}
            </p>

            {error && (
              <p role="alert" className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                {t.has(error) ? t(error) : t("deletionFailed")}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDelete}
                disabled={isPending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <LoadingIndicator label={t("deleting")} size="sm" />
                ) : (
                  <>
                    <Trash2 size={16} />
                    {t("confirmDeleteButton")}
                  </>
                )}
              </button>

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
        </div>
      )}
    </>
  );
}
