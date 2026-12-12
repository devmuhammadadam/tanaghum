"use client";

import {
  useEffect,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil, X } from "lucide-react";

import { LoadingIndicator } from "@/components/loading";
import {
  updateProjectAction,
  type ProjectActionState,
} from "../actions";
import type { Project } from "../types";

const initialState: ProjectActionState = {
  status: "idle",
  message: "",
};

export default function EditProjectDialog({
  project,
}: {
  project: Project;
}) {
  const t = useTranslations("projects");
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [state, setState] = useState<ProjectActionState>(initialState);
  const [isPending, startTransition] = useTransition();

  const updateAction = updateProjectAction.bind(null, project.id);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await updateAction(state, formData);
      setState(result);

      if (result.status !== "success") return;

      setIsOpen(false);
      router.refresh();
    });
  }

  useEffect(() => {
    if (!isOpen || isPending) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isPending]);

  function closeModal() {
    if (!isPending) setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState(initialState);
          setIsOpen(true);
        }}
        className="flex size-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary-soft-foreground)]"
        aria-label={t("editProject")}
        title={t("editProject")}
      >
        <Pencil size={16} />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-project-title"
            className="relative my-auto w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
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

            <div className="mb-6 flex items-center gap-3 pe-10">
              <div className="flex size-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
                <Pencil size={21} />
              </div>
              <div>
                <h2 id="edit-project-title" className="text-xl font-bold">
                  {t("editTitle")}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t("editDescription")}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor={`edit-name-${project.id}`} className="form-label">
                  {t("nameLabel")}
                </label>
                <input
                  id={`edit-name-${project.id}`}
                  name="name"
                  type="text"
                  required
                  maxLength={100}
                  defaultValue={project.name}
                  className="form-input"
                  disabled={isPending}
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor={`edit-description-${project.id}`} className="form-label">
                  {t("descriptionLabel")}
                </label>
                <textarea
                  id={`edit-description-${project.id}`}
                  name="description"
                  rows={3}
                  maxLength={1000}
                  defaultValue={project.description ?? ""}
                  className="form-input min-h-28 resize-y"
                  disabled={isPending}
                />
              </div>

              <div>
                <label htmlFor={`edit-visibility-${project.id}`} className="form-label">
                  {t("visibilityLabel")}
                </label>
                <select
                  id={`edit-visibility-${project.id}`}
                  name="visibility"
                  defaultValue={project.visibility}
                  className="form-input"
                  disabled={isPending}
                >
                  <option value="public">{t("public")}</option>
                  <option value="private">{t("private")}</option>
                </select>
              </div>

              {state.status === "error" && (
                <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                  {t.has(state.message) ? t(state.message) : t("updateFailed")}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="primary-button flex-1 disabled:opacity-60"
                >
                  {isPending ? (
                    <LoadingIndicator label={t("updating")} size="sm" />
                  ) : (
                    <>{t("saveChanges")}</>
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
            </form>
          </div>
        </div>
      )}
    </>
  );
}
