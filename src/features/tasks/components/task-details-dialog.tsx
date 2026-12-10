"use client";

import { FolderKanban } from "lucide-react";

import { useEffect, useRef } from "react";
import { CalendarDays, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { Task } from "../schemas";
import type { TaskComment } from "../comment-types";
import type { ProjectRole } from "@/features/projects/schemas";
import TaskComments from "./task-comments";
import UserIdentity from "@/components/user-identity";

type Props = {
  projectName: string;
  projectId: string;
  task: Task;
  comments: TaskComment[];
  currentUserId: string | null;
  currentUserProfile: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
  currentRole: ProjectRole | null;
  assigneeName: string;
  onClose: () => void;
  focusComments?: boolean;
};

export default function TaskDetailsDialog({
  projectName,
  projectId,
  task,
  comments,
  currentUserId,
  currentUserProfile,
  currentRole,
  assigneeName,
  onClose,
  focusComments = false,
}: Props) {
  const t = useTranslations("tasks");
  const locale = useLocale();
  const commentsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!focusComments) return;

    requestAnimationFrame(() => {
      commentsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [focusComments, task.id]);

  const createdAt = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(task.created_at));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-details-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        <header className="relative flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-bold">{t("details.title")}</h2>
          </div>
          <div className="pointer-events-none absolute left-1/2 flex max-w-[55%] -translate-x-1/2 items-center justify-center gap-2">
            <FolderKanban
              size={18}
              className="shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <p className="truncate text-center text-base font-bold text-[var(--foreground)]">
              {projectName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-[var(--surface-secondary)]"
            aria-label={t("cancel")}
          >
            <X size={19} />
          </button>
        </header>

        <div className="min-h-0 space-y-6 overflow-y-auto p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  task.priority === "high"
                    ? "bg-red-500/10 text-red-600 dark:text-red-400"
                    : task.priority === "low"
                      ? "bg-[var(--surface-secondary)] text-[var(--muted)]"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                }`}
              >
                {t(`priorities.${task.priority}`)}
              </span>

              <span className="rounded-full bg-[var(--surface-secondary)] px-2.5 py-1 text-xs text-[var(--muted)]">
                {t(`statuses.${task.status}`)}
              </span>
            </div>

            <h3
              id="task-details-title"
              className="mt-4 break-words text-xl font-bold"
            >
              {task.title}
            </h3>

            <div className="mt-4">
              <p className="mb-1 text-sm font-semibold">
                {t("taskDescription")}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--muted)]">
                {task.description || t("details.noDescription")}
              </p>
            </div>
          </div>

          <div className="grid gap-4 rounded-xl bg-[var(--surface-secondary)] p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--muted)]">{t("assignee")}</p>
              <div className="mt-2">
                {task.assignee_id ? (
                  <UserIdentity
                    userId={task.assignee_id}
                    name={assigneeName}
                    avatarUrl={task.assignee?.avatar_url ?? null}
                    username={task.assignee?.username ?? null}
                    size="sm"
                  />
                ) : (
                  <p className="text-sm font-medium">{assigneeName}</p>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs text-[var(--muted)]">
                {t("details.creator")}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <UserIdentity
                  userId={task.creator?.user_id ?? null}
                  name={task.creator?.full_name || t("unknownMember")}
                  avatarUrl={task.creator?.avatar_url ?? null}
                  username={task.creator?.username ?? null}
                  size="sm"
                />
                {task.creator?.isFormerMember && (
                  <span className="text-xs font-normal text-[var(--muted)]">
                    ({t("formerMember")})
                  </span>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <p className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <CalendarDays size={14} />
                {t("details.createdAt")}
              </p>
              <time
                dateTime={task.created_at}
                className="mt-1 block text-sm font-medium"
              >
                {createdAt}
              </time>
            </div>
          </div>

          <div ref={commentsRef}>
            <TaskComments
              projectId={projectId}
            taskId={task.id}
            comments={comments}
            currentUserId={currentUserId}
            currentUserProfile={currentUserProfile}
              currentRole={currentRole}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
