"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";

import { LoadingIndicator } from "@/components/loading";
import {
  createProjectAction,
  type ProjectActionState,
} from "../actions";

const initialState: ProjectActionState = {
  status: "idle",
  message: "",
};

export default function CreateProjectForm() {
  const t = useTranslations("projects");
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const [state, setState] = useState<ProjectActionState>(initialState);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await createProjectAction(state, formData);
      setState(result);

      if (result.status !== "success") return;

      formRef.current?.reset();
      setIsOpen(false);
      router.refresh();
    });
  }

  useEffect(() => {
    if (!isOpen || isPending) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isPending]);

  function closeModal() {
    if (isPending) return;
    setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState(initialState);
          setIsOpen(true);
        }}
        className="primary-button"
      >
        <Plus size={18} />
        {t("createButton")}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-project-title"
            className="relative my-auto w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={closeModal}
              disabled={isPending}
              aria-label={t("cancel")}
              className="absolute end-5 top-5 flex size-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X size={20} />
            </button>

            <div className="mb-6 flex items-center gap-3 pe-10">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
                <Plus size={22} />
              </div>

              <div>
                <h2
                  id="create-project-title"
                  className="text-xl font-bold"
                >
                  {t("createTitle")}
                </h2>

                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t("createDescription")}
                </p>
              </div>
            </div>

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <div>
                <label htmlFor="project-name" className="form-label">
                  {t("nameLabel")}
                </label>

                <input
                  id="project-name"
                  name="name"
                  type="text"
                  required
                  maxLength={100}
                  placeholder={t("namePlaceholder")}
                  className="form-input"
                  disabled={isPending}
                  autoFocus
                />
              </div>

              <div>
                <label
                  htmlFor="project-description"
                  className="form-label"
                >
                  {t("descriptionLabel")}
                </label>

                <textarea
                  id="project-description"
                  name="description"
                  rows={3}
                  maxLength={1000}
                  placeholder={t("descriptionPlaceholder")}
                  className="form-input min-h-28 resize-y"
                  disabled={isPending}
                />
              </div>

              <div>
                <label
                  htmlFor="project-visibility"
                  className="form-label"
                >
                  {t("visibilityLabel")}
                </label>

                <select
                  id="project-visibility"
                  name="visibility"
                  defaultValue="public"
                  className="form-input"
                  disabled={isPending}
                >
                  <option value="public">{t("public")}</option>
                  <option value="private">{t("private")}</option>
                </select>
              </div>

              {state.status === "error" && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
                >
                  {t.has(state.message)
                    ? t(state.message)
                    : t("creationFailed")}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="primary-button flex-1 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? (
                    <LoadingIndicator label={t("creating")} size="sm" />
                  ) : (
                    <>
                      <Plus size={17} />
                      {t("createButton")}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isPending}
                  className="secondary-button disabled:cursor-not-allowed disabled:opacity-50"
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
