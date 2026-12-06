"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Circle,
  CircleDashed,
  ClipboardList,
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
import TaskDetailsDialog from "./task-details-dialog";
import type { TaskComment } from "../comment-types";
import { LoadingIndicator } from "@/components/loading";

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
  comments: TaskComment[];
  members: Member[];
  currentUserId: string | null;
  currentRole: ProjectRole | null;
  initialSelectedTaskId?: string | null;
};

type FormState = {
  title: string;
  description: string;
  assigneeId: string;
  priority: TaskPriority;
};

type OptimisticTaskUpdate =
  | { type: "status"; taskId: string; status: TaskStatus }
  | { type: "update"; taskId: string; changes: Partial<Task> }
  | { type: "delete"; taskId: string }
  | { type: "create"; task: Task };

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
  comments,
  members,
  currentUserId,
  currentRole,
  initialSelectedTaskId = null,
}: Props) {
  const t = useTranslations("tasks");
  const tl = useTranslations("loading");
  const locale = useLocale();
  const isRTL = locale === "ar";

  const boardScrollerRef = useRef<HTMLDivElement>(null);
  const boardScrollbarRef = useRef<HTMLDivElement>(null);
  const [scrollContentWidth, setScrollContentWidth] = useState(0);
  const [scrollIndicators, setScrollIndicators] = useState({
    start: false,
    end: false,
  });

  useEffect(() => {
    const scroller = boardScrollerRef.current;
    const topScrollbar = boardScrollbarRef.current;

    if (!scroller || !topScrollbar) return;

    const updateIndicators = () => {
      const maxScroll = scroller.scrollWidth - scroller.clientWidth;
      const logicalScroll = isRTL
        ? -scroller.scrollLeft
        : scroller.scrollLeft;

      setScrollContentWidth((current) =>
        current === scroller.scrollWidth ? current : scroller.scrollWidth,
      );

      setScrollIndicators({
        start: logicalScroll > 1,
        end: logicalScroll < maxScroll - 1,
      });

      if (topScrollbar.scrollLeft !== scroller.scrollLeft) {
        topScrollbar.scrollLeft = scroller.scrollLeft;
      }
    };

    updateIndicators();

    const handleBoardScroll = () => {
      updateIndicators();

      if (topScrollbar.scrollLeft !== scroller.scrollLeft) {
        topScrollbar.scrollLeft = scroller.scrollLeft;
      }

      if (Math.abs(scroller.scrollLeft) > 1) {
      }
    };

    const handleTopScrollbarScroll = () => {
      if (scroller.scrollLeft !== topScrollbar.scrollLeft) {
        scroller.scrollLeft = topScrollbar.scrollLeft;
      }
    };

    scroller.addEventListener("scroll", handleBoardScroll, {
      passive: true,
    });

    topScrollbar.addEventListener("scroll", handleTopScrollbarScroll, {
      passive: true,
    });

    const resizeObserver = new ResizeObserver(updateIndicators);
    resizeObserver.observe(scroller);

    if (scroller.firstElementChild) {
      resizeObserver.observe(scroller.firstElementChild);
    }

    return () => {
      scroller.removeEventListener("scroll", handleBoardScroll);
      topScrollbar.removeEventListener("scroll", handleTopScrollbarScroll);
      resizeObserver.disconnect();
    };
  }, [isRTL]);
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const [isCreating, setIsCreating] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    initialSelectedTaskId,
  );

  const [form, setForm] = useState<FormState>(initialForm);
  const [feedback, setFeedback] = useState<TaskActionResult | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] =
    useState<Task | null>(null);

  const [optimisticTasks, setOptimisticTasks] = useOptimistic(
    tasks,
    (currentTasks, update: OptimisticTaskUpdate): Task[] => {
      switch (update.type) {
        case "status":
          return currentTasks.map((task) =>
            task.id === update.taskId
              ? { ...task, status: update.status }
              : task,
          );

        case "update":
          return currentTasks.map((task) =>
            task.id === update.taskId
              ? { ...task, ...update.changes }
              : task,
          );

        case "delete":
          return currentTasks.filter(
            (task) => task.id !== update.taskId,
          );

        case "create":
          return [update.task, ...currentTasks];

        default:
          return currentTasks;
      }
    },
  );

  const selectedTask =
    optimisticTasks.find((task) => task.id === selectedTaskId) ?? null;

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

  function canChangeStatus(task: Task) {
    if (!currentRole) return false;

    return (
      isManager ||
      task.created_by === currentUserId ||
      task.assignee_id === currentUserId
    );
  }

  function canEdit(task: Task) {
    if (!currentRole) return false;

    return isManager || task.created_by === currentUserId;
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

  function runAction(
    action: () => Promise<TaskActionResult>,
    optimisticUpdate?: OptimisticTaskUpdate,
    onFailure?: () => void,
  ) {
    if (isPending) return;

    setFeedback(null);

    startTransition(async () => {
      if (optimisticUpdate) {
        setOptimisticTasks(optimisticUpdate);
      }

      try {
        const result = await action();
        setFeedback(result);

        if (result.status === "success") {
          resetForm();
          router.refresh();
        } else {
          onFailure?.();
        }
      } catch {
        setFeedback({
          status: "error",
          message: "taskOperationFailed",
        });
        onFailure?.();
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
    setSelectedTaskId(null);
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

    if (isPending || !currentUserId) return;

    const payload = {
      projectId,
      title: form.title.trim(),
      description: form.description.trim(),
      assigneeId: form.assigneeId || null,
      priority: form.priority,
    };

    const taskToUpdate = editingTask;
    const now = new Date().toISOString();

    const assigneeMember = members.find(
      (member) => member.user_id === payload.assigneeId,
    );

    const assignee = assigneeMember?.profile
      ? {
          full_name: assigneeMember.profile.full_name,
          avatar_url: assigneeMember.profile.avatar_url,
        }
      : null;

    if (taskToUpdate) {
      const optimisticUpdate: OptimisticTaskUpdate = {
        type: "update",
        taskId: taskToUpdate.id,
        changes: {
          title: payload.title,
          description: payload.description || null,
          assignee_id: payload.assigneeId,
          assignee,
          priority: payload.priority,
          updated_at: now,
        },
      };

      setIsCreating(false);
      setEditingTask(null);

      runAction(
        () =>
          updateTaskAction({
            ...payload,
            taskId: taskToUpdate.id,
          }),
        optimisticUpdate,
        () => {
          setEditingTask(taskToUpdate);
          setIsCreating(false);
        },
      );
    } else {
      const creatorMember = members.find(
        (member) => member.user_id === currentUserId,
      );

      const optimisticTask: Task = {
        id: `optimistic-${Date.now()}`,
        project_id: projectId,
        title: payload.title,
        description: payload.description || null,
        created_by: currentUserId,
        assignee_id: payload.assigneeId,
        status: "todo",
        priority: payload.priority,
        created_at: now,
        updated_at: now,
        assignee,
        creator: creatorMember?.profile
          ? {
              full_name: creatorMember.profile.full_name,
              avatar_url: creatorMember.profile.avatar_url,
            }
          : null,
      };

      setIsCreating(false);
      setEditingTask(null);

      runAction(
        () => createTaskAction(payload),
        {
          type: "create",
          task: optimisticTask,
        },
        () => {
          setEditingTask(null);
          setIsCreating(true);
        },
      );
    }
  }

  function changeStatus(task: Task, status: TaskStatus) {
    if (task.status === status || !canChangeStatus(task) || isPending) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      setOptimisticTasks({
        type: "status",
        taskId: task.id,
        status,
      });

      try {
        const result = await updateTaskStatusAction({
          projectId,
          taskId: task.id,
          status,
        });

        setFeedback(result);

        if (result.status === "success") {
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

  function removeTask(task: Task) {
    if (!canDelete(task) || isPending) return;
    setTaskPendingDelete(task);
  }

  function confirmDeleteTask() {
    const task = taskPendingDelete;

    if (!task || !canDelete(task) || isPending) return;

    setFeedback(null);
    setTaskPendingDelete(null);

    startTransition(async () => {
      setOptimisticTasks({
        type: "delete",
        taskId: task.id,
      });

      try {
        const result = await deleteTaskAction({
          projectId,
          taskId: task.id,
        });

        setFeedback(result);

        if (result.status === "success") {
          setSelectedTaskId(null);
          router.refresh();
        } else {
          setTaskPendingDelete(task);
        }
      } catch {
        setFeedback({
          status: "error",
          message: "taskOperationFailed",
        });
        setTaskPendingDelete(task);
      }
    });
  }

  const formVisible = isCreating || editingTask !== null;

  useEffect(() => {
    if (!formVisible && !taskPendingDelete) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        if (formVisible) resetForm();
        setTaskPendingDelete(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [formVisible, taskPendingDelete, isPending]);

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
            {isPending ? (
              <LoadingIndicator label={tl("creating")} size="sm" />
            ) : (
              <>
                <Plus size={17} />
                {t("createTask")}
              </>
            )}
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
            className="relative my-auto w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
            onClick={(event) => event.stopPropagation()}
          >
            <form
              onSubmit={submitForm}
              className="space-y-5"
            >
          <div className="mb-6 flex items-center justify-between gap-3 pe-10">
            <h3 id="task-form-title" className="text-xl font-bold">
              {editingTask ? t("editTask") : t("newTask")}
            </h3>

            <button
              type="button"
              onClick={resetForm}
              disabled={isPending}
              className="absolute end-5 top-5 flex size-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)] disabled:opacity-50"
              aria-label={t("cancel")}
            >
              <X size={20} />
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
                <LoadingIndicator
                  label={tl(editingTask ? "updating" : "creating")}
                  size="sm"
                />
              ) : (
                <>
                  <Check size={17} />
                  {editingTask ? t("saveChanges") : t("createTask")}
                </>
              )}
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
          </div>
        </div>
      )}

      <div className="relative w-full min-w-0">
        {(scrollIndicators.start || scrollIndicators.end) && (
          <p className="mb-2 text-center text-xs font-medium text-[var(--muted)]">
            {t("scrollHint")}
          </p>
        )}

        <div
          ref={boardScrollbarRef}
          aria-label={isRTL ? "شريط تمرير لوحة المهام" : "Task board scrollbar"}
          aria-hidden={!scrollIndicators.start && !scrollIndicators.end}
          className={`mb-3 h-3 w-full overflow-x-auto overflow-y-hidden rounded-full [scrollbar-color:var(--primary)_var(--surface-secondary)] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--primary)] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-[var(--surface-secondary)] ${
            scrollIndicators.start || scrollIndicators.end
              ? "opacity-100"
              : "pointer-events-none h-0 overflow-hidden opacity-0"
          }`}
        >
          <div
            aria-hidden="true"
            style={{ width: `${scrollContentWidth}px`, height: "1px" }}
          />
        </div>

        <div
          ref={boardScrollerRef}
          className="w-full overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="grid w-full min-w-[51rem] grid-flow-col auto-cols-fr items-start gap-4">
        {columns.map(({ status, icon: StatusIcon }) => {
          const columnTasks = optimisticTasks.filter(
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
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="min-w-0 [overflow-wrap:anywhere] text-sm font-semibold leading-6">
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

                    <p className="mt-2 truncate text-xs text-[var(--muted)]">
                      <span className="font-medium">
                        {t("details.assigneeLabel")}
                      </span>{" "}
                      {task.assignee?.full_name ||
                        memberNames.get(task.assignee_id ?? "") ||
                        "—"}
                    </p>

                    <div className="mt-3 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--muted)]">
                          {t("comments.title")} (
                          {comments.filter(
                            (comment) => comment.task_id === task.id,
                          ).length}
                          )
                        </span>

                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="text-xs font-semibold text-[var(--primary)] transition hover:underline"
                        >
                          {t("details.view")}
                        </button>
                      </div>

                      {currentRole && (
                        <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
                          {canChangeStatus(task) && (
                            <label className="block w-full min-w-0">
                              <select
                                aria-label={t("moveTo")}
                                value={task.status}
                                onChange={(event) =>
                                  changeStatus(
                                    task,
                                    event.target.value as TaskStatus,
                                  )
                                }
                                disabled={isPending}
                                className="form-input block w-full min-w-0 !py-2 text-xs"
                              >
                                {columns.map(({ status }) => (
                                  <option key={status} value={status}>
                                    {t(`statuses.${status}`)}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            {canEdit(task) && (
                              <button
                                type="button"
                                onClick={() => openEdit(task)}
                                disabled={isPending}
                                className="secondary-button !px-3 !py-2 text-xs"
                              >
                                <Pencil size={14} />
                                {t("editTask")}
                              </button>
                            )}

                            {canDelete(task) && (
                              <button
                                type="button"
                                onClick={() => removeTask(task)}
                                disabled={isPending}
                                aria-label={t("deleteTask")}
                                title={t("deleteTask")}
                                className="rounded-xl border border-red-500/20 p-2 text-red-500 transition hover:bg-red-500/10 disabled:opacity-40"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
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
        </div>

        {scrollIndicators.start && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 start-0 z-10 flex w-10 items-center justify-center ${
              isRTL
                ? "bg-gradient-to-l from-[var(--background)] to-transparent"
                : "bg-gradient-to-r from-[var(--background)] to-transparent"
            }`}
          />
        )}

        {scrollIndicators.end && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 end-0 z-10 w-10 ${
              isRTL
                ? "bg-gradient-to-r from-[var(--background)] to-transparent"
                : "bg-gradient-to-l from-[var(--background)] to-transparent"
            }`}
          />
        )}

      </div>

      {taskPendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!isPending) setTaskPendingDelete(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            aria-describedby="delete-task-description"
            className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
                <Trash2 size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <h3
                  id="delete-task-title"
                  className="text-lg font-bold"
                >
                  {t("deleteTask")}
                </h3>

                <p
                  id="delete-task-description"
                  className="mt-2 break-words text-sm leading-6 text-[var(--muted)]"
                >
                  {t("confirmDelete", {
                    title: taskPendingDelete.title,
                  })}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setTaskPendingDelete(null)}
                disabled={isPending}
                className="secondary-button"
              >
                {t("cancel")}
              </button>

              <button
                type="button"
                onClick={confirmDeleteTask}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? (
                  <LoadingIndicator label={tl("deleting")} size="sm" />
                ) : (
                  <>
                    <Trash2 size={16} />
                    {t("deleteTask")}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedTask && (
        <TaskDetailsDialog
          projectId={projectId}
          task={selectedTask}
          comments={comments.filter(
            (comment) => comment.task_id === selectedTask.id,
          )}
          currentUserId={currentUserId}
          currentUserProfile={
            members.find((member) => member.user_id === currentUserId)?.profile ?? null
          }
          currentRole={currentRole}
          assigneeName={
            selectedTask.assignee_id
              ? selectedTask.assignee?.full_name ||
                memberNames.get(selectedTask.assignee_id) ||
                t("unknownMember")
              : t("unassigned")
          }
          onClose={() => {
            setSelectedTaskId(null);

            if (initialSelectedTaskId) {
              router.replace(pathname, { scroll: false });
            }
          }}
        />
      )}

      {!currentRole && (
        <p className="text-xs text-[var(--muted)]">
          {t("publicReadOnly")}
        </p>
      )}
    </div>
  );
}
