"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Check,
  Circle,
  CircleDashed,
  ClipboardList,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import {
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
  updateTaskStatusAction,
  type TaskActionResult,
} from "../actions";
import type {
  Task,
  TaskPriority,
  TaskStatus,
} from "../schemas";
import type { ProjectRole } from "@/features/projects/schemas";

type Member = {
  user_id: string;
  role: ProjectRole;
  created_at: string;
  profile: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

type Props = {
  projectId: string;
  tasks: Task[];
  members: Member[];
  currentUserId: string | null;
  currentRole: ProjectRole | null;
};

type FormState = {
  title: string;
  description: string;
  assigneeId: string;
  priority: TaskPriority;
};

const initialForm: FormState = {
  title: "",
  description: "",
  assigneeId: "",
  priority: "medium",
};

const columns: {
  status: TaskStatus;
  icon: typeof Circle;
}[] = [
  { status: "todo", icon: Circle },
  { status: "in_progress", icon: CircleDashed },
  { status: "done", icon: Check },
];

export default function TaskBoard({
  projectId,
  tasks,
  members,
  currentUserId,
  currentRole,
}: Props) {
  const t = useTranslations("tasks");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [isCreating, setIsCreating] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<FormState>(initialForm);
  const [feedback, setFeedback] = useState<TaskActionResult | null>(null);

  const isManager =
    currentRole === "owner" || currentRole === "admin";

  const memberNames = useMemo(
    () =>
      new Map(
        members.map((member) => [
          member.user_id,
          member.profile?.full_name || t("unknownMember"),
        ]),
      ),
    [members, t],
  );

  function canEditDetails(task: Task) {
    if (!currentRole) return false;

    return isManager || task.created_by === currentUserId;
  }

  function canChangeStatus(task: Task) {
    if (!currentRole) return false;

    return (
      isManager ||
      task.created_by === currentUserId ||
      task.assignee_id === currentUserId
    );
  }

  function canDelete(task: Task) {
    if (!currentRole) return false;

    return isManager || task.created_by === currentUserId;
  }

  function resetForm() {
    setForm(initialForm);
    setEditingTask(null);
    setIsCreating(false);
  }

  function runAction(action: () => Promise<TaskActionResult>) {
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await action();
        setFeedback(result);

        if (result.status === "success") {
          resetForm();
          router.refresh();
        }
      } catch {
        setFeedback({
          status: "error",
          message: "taskOperationFailed",
        });
      }
    });
  }

  function openCreate() {
    setFeedback(null);
    setEditingTask(null);
    setForm({
      ...initialForm,
      assigneeId: isManager ? "" : (currentUserId ?? ""),
    });
    setIsCreating(true);
  }

  function openEdit(task: Task) {
    setFeedback(null);
    setIsCreating(false);
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description ?? "",
      assigneeId: task.assignee_id ?? "",
      priority: task.priority,
    });
  }

  function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload = {
      projectId,
      title: form.title,
      description: form.description,
      assigneeId: form.assigneeId || null,
      priority: form.priority,
    };

    if (editingTask) {
      runAction(() =>
        updateTaskAction({
          ...payload,
          taskId: editingTask.id,
        }),
      );
    } else {
      runAction(() => createTaskAction(payload));
    }
  }

  function changeStatus(task: Task, status: TaskStatus) {
    if (task.status === status || !canChangeStatus(task)) return;

    runAction(() =>
      updateTaskStatusAction({
        projectId,
        taskId: task.id,
        status,
      }),
    );
  }

  function removeTask(task: Task) {
    if (!canDelete(task)) return;
    if (!window.confirm(t("confirmDelete", { title: task.title }))) return;

    runAction(() =>
      deleteTaskAction({
        projectId,
        taskId: task.id,
      }),
    );
  }

  const formVisible = isCreating || editingTask !== null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="section-eyebrow">{t("eyebrow")}</p>
          <h2 className="mt-1 text-xl font-bold">{t("title")}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("description")}
          </p>
        </div>

        {currentRole && (
          <button
            type="button"
            onClick={openCreate}
            disabled={isPending || formVisible}
            className="primary-button"
          >
            <Plus size={17} />
            {t("createTask")}
          </button>
        )}
      </div>

      {feedback && (
        <p
          role={feedback.status === "error" ? "alert" : "status"}
          className={`rounded-xl px-4 py-3 text-sm ${
            feedback.status === "error"
              ? "border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
              : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {t.has(feedback.message)
            ? t(feedback.message)
            : t("taskOperationFailed")}
        </p>
      )}

      {formVisible && (
        <form
          onSubmit={submitForm}
          className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">
              {editingTask ? t("editTask") : t("newTask")}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              disabled={isPending}
              className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-[var(--surface-secondary)]"
              aria-label={t("cancel")}
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 sm:col-span-2">
              <span className="text-sm font-medium">{t("taskTitle")}</span>
              <input
                required
                maxLength={150}
                autoFocus
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder={t("titlePlaceholder")}
                className="form-input w-full"
                disabled={isPending}
              />
            </label>

            <label className="space-y-2 sm:col-span-2">
              <span className="text-sm font-medium">{t("taskDescription")}</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder={t("descriptionPlaceholder")}
                className="form-input w-full resize-y"
                disabled={isPending}
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium">{t("assignee")}</span>
              <select
                value={form.assigneeId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    assigneeId: event.target.value,
                  }))
                }
                className="form-input w-full"
                disabled={isPending || !isManager}
              >
                <option value="">{t("unassigned")}</option>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.profile?.full_name || t("unknownMember")}
                  </option>
                ))}
              </select>
              {!isManager && (
                <span className="block text-xs text-[var(--muted)]">
                  {t("assignmentAutoAssigned")}
                </span>
              )}
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium">{t("priority")}</span>
              <select
                value={form.priority}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    priority: event.target.value as TaskPriority,
                  }))
                }
                className="form-input w-full"
                disabled={isPending}
              >
                <option value="low">{t("priorities.low")}</option>
                <option value="medium">{t("priorities.medium")}</option>
                <option value="high">{t("priorities.high")}</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isPending || !form.title.trim()}
              className="primary-button"
            >
              {isPending ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Check size={17} />
              )}
              {editingTask ? t("saveChanges") : t("createTask")}
            </button>

            <button
              type="button"
              onClick={resetForm}
              disabled={isPending}
              className="secondary-button"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {columns.map(({ status, icon: StatusIcon }) => {
          const columnTasks = tasks.filter(
            (task) => task.status === status,
          );

          return (
            <section
              key={status}
              className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 sm:p-4"
            >
              <div className="mb-4 flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2">
                  <StatusIcon size={18} className="text-[var(--primary)]" />
                  <h3 className="font-semibold">{t(`statuses.${status}`)}</h3>
                </div>

                <span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)]">
                  {columnTasks.length}
                </span>
              </div>

              <div className="space-y-3">
                {columnTasks.map((task) => (
                  <article
                    key={task.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="min-w-0 break-words text-sm font-semibold leading-6">
                        {task.title}
                      </h4>

                      <span
                        className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${
                          task.priority === "high"
                            ? "bg-red-500/10 text-red-600 dark:text-red-400"
                            : task.priority === "low"
                              ? "bg-[var(--surface-secondary)] text-[var(--muted)]"
                              : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {t(`priorities.${task.priority}`)}
                      </span>
                    </div>

                    {task.description && (
                      <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-6 text-[var(--muted)]">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3">
                      <p className="truncate text-xs text-[var(--muted)]">
                        {t("createdBy", {
                          name: task.creator?.full_name || t("unknownMember"),
                        })}
                      </p>

                      <p className="truncate text-xs text-[var(--muted)]">
                        {task.assignee_id
                          ? t("assignedTo", {
                              name:
                                task.assignee?.full_name ||
                                memberNames.get(task.assignee_id) ||
                                t("unknownMember"),
                            })
                          : t("unassigned")}
                      </p>

                      <div className="flex items-center gap-1">
                        {canEditDetails(task) && (
                          <button
                            type="button"
                            onClick={() => openEdit(task)}
                            disabled={isPending || formVisible}
                            className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary)] disabled:opacity-40"
                            aria-label={t("editTask")}
                            title={t("editTask")}
                          >
                            <Pencil size={15} />
                          </button>
                        )}

                        {canDelete(task) && (
                          <button
                            type="button"
                            onClick={() => removeTask(task)}
                            disabled={isPending}
                            className="rounded-lg p-2 text-red-500 transition hover:bg-red-500/10 disabled:opacity-40"
                            aria-label={t("deleteTask")}
                            title={t("deleteTask")}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {canChangeStatus(task) && (
                      <label className="mt-3 block space-y-1">
                        <span className="text-[11px] text-[var(--muted)]">
                          {t("moveTo")}
                        </span>
                        <select
                          value={task.status}
                          onChange={(event) =>
                            changeStatus(
                              task,
                              event.target.value as TaskStatus,
                            )
                          }
                          disabled={isPending}
                          className="form-input w-full !py-2 text-xs"
                          aria-label={t("moveTo")}
                        >
                          {columns.map((column) => (
                            <option key={column.status} value={column.status}>
                              {t(`statuses.${column.status}`)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </article>
                ))}

                {columnTasks.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[var(--border)] px-3 py-8 text-center">
                    <ClipboardList
                      size={23}
                      className="mx-auto text-[var(--muted)]"
                    />
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      {t("emptyColumn")}
                    </p>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {!currentRole && (
        <p className="text-xs text-[var(--muted)]">
          {t("publicReadOnly")}
        </p>
      )}
    </div>
  );
}
