"use client";

import { useEffect } from "react";
import { CalendarDays, Pencil, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { Task, TaskStatus } from "../schemas";
import type { TaskComment } from "../comment-types";
import type { ProjectRole } from "@/features/projects/schemas";
import TaskComments from "./task-comments";

type Props = {
  projectId: string;
  task: Task;
  comments: TaskComment[];
  currentUserId: string | null;
  currentRole: ProjectRole | null;
  assigneeName: string;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onChangeStatus: (task: Task, status: TaskStatus) => void;
  isPending: boolean;
};

const statuses: TaskStatus[] = ["todo", "in_progress", "done"];

export default function TaskDetailsDialog({
  projectId,
  task,
  comments,
  currentUserId,
  currentRole,
  assigneeName,
  onClose,
  onEdit,
  onDelete,
  onChangeStatus,
  isPending,
}: Props) {
  const t = useTranslations("tasks");
  const locale = useLocale();

  const isManager =
    currentRole === "owner" || currentRole === "admin";

  const canEdit =
    Boolean(currentRole) &&
    (isManager || task.created_by === currentUserId);

  const canChangeStatus =
    Boolean(currentRole) &&
    (
      isManager ||
      task.created_by === currentUserId ||
      task.assignee_id === currentUserId
    );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <h2 className="font-bold">{t("details.title")}</h2>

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
              <p className="mt-1 text-sm font-medium">{assigneeName}</p>
            </div>

            <div>
              <p className="text-xs text-[var(--muted)]">
                {t("details.creator")}
              </p>
              <p className="mt-1 text-sm font-medium">
                {task.creator?.full_name || t("unknownMember")}
              </p>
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

          {canChangeStatus && (
            <div>
              <label
                htmlFor="task-details-status"
                className="mb-2 block text-sm font-semibold"
              >
                {t("moveTo")}
              </label>

              <select
                id="task-details-status"
                value={task.status}
                onChange={(event) =>
                  onChangeStatus(task, event.target.value as TaskStatus)
                }
                disabled={isPending}
                className="form-input w-full"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {t(`statuses.${status}`)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEdit(task)}
                disabled={isPending}
                className="secondary-button"
              >
                <Pencil size={15} />
                {t("editTask")}
              </button>

              <button
                type="button"
                onClick={() => onDelete(task)}
                disabled={isPending}
                className="rounded-xl border border-red-500/20 px-4 py-2 text-sm font-medium text-red-500 transition hover:bg-red-500/10 disabled:opacity-40"
              >
                <Trash2 size={15} />
                {t("deleteTask")}
              </button>
            </div>
          )}

          <TaskComments
            projectId={projectId}
            taskId={task.id}
            comments={comments}
            currentUserId={currentUserId}
            currentRole={currentRole}
          />
        </div>
      </section>
    </div>
  );
}
