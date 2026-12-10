"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  CircleCheck,
  Clock3,
  ClipboardList,
  ListTodo,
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
import UserIdentity from "@/components/user-identity";

type Member = {
  user_id: string;
  role: ProjectRole;
  created_at: string;
  profile: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
};

type Props = {
  projectName: string;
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
  icon: typeof ListTodo;
  accent: string;
  soft: string;
  text: string;
  border: string;
}[] = [
  {
    status: "todo",
    icon: ListTodo,
    accent: "bg-blue-500",
    soft: "bg-blue-500/10",
    text: "text-blue-600 dark:text-blue-400",
    border: "border-blue-500/20",
  },
  {
    status: "in_progress",
    icon: Clock3,
    accent: "bg-amber-500",
    soft: "bg-amber-500/10",
    text: "text-amber-700 dark:text-amber-400",
    border: "border-amber-500/20",
  },
  {
    status: "done",
    icon: CircleCheck,
    accent: "bg-emerald-600",
    soft: "bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-500/20",
  },
];

export default function TaskBoard({
  projectName,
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
  const [scrollIndicators, setScrollIndicators] = useState({
    start: false,
    end: false,
  });

  useEffect(() => {
    const scroller = boardScrollerRef.current;
    if (!scroller) return;

    const updateIndicators = () => {
      const maxScroll = scroller.scrollWidth - scroller.clientWidth;
      const logicalScroll = isRTL
        ? -scroller.scrollLeft
        : scroller.scrollLeft;

      const start = logicalScroll > 1;
      const end = logicalScroll < maxScroll - 1;

      setScrollIndicators((current) => {
        if (current.start === start && current.end === end) {
          return current;
        }
        return { start, end };
      });
    };

    updateIndicators();

    scroller.addEventListener("scroll", updateIndicators, {
      passive: true,
    });

    const resizeObserver = new ResizeObserver(updateIndicators);
    resizeObserver.observe(scroller);

    if (scroller.firstElementChild) {
      resizeObserver.observe(scroller.firstElementChild);
    }

    return () => {
      scroller.removeEventListener("scroll", updateIndicators);
      resizeObserver.disconnect();
    };
  }, [isRTL]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedTaskId = searchParams.get("task");
  const focusComments = searchParams.get("focus") === "comments";
  const [isPending, startTransition] = useTransition();

  const [isCreating, setIsCreating] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    initialSelectedTaskId,
  );

  useEffect(() => {
    setSelectedTaskId(requestedTaskId);
  }, [requestedTaskId, tasks]);

  const [form, setForm] = useState<FormState>(initialForm);
  const [feedback, setFeedback] = useState<TaskActionResult | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] =
    useState<Task | null>(null);

  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [creatorFilter, setCreatorFilter] = useState("all");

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

  const creatorOptions = useMemo(() => {
    const options = new Map<string, string>();

    for (const task of optimisticTasks) {
      const key = getCreatorFilterKey(task);
      if (!key || options.has(key)) continue;

      const userId = task.creator?.user_id ?? task.created_by;
      const name =
        task.creator?.full_name ||
        memberNames.get(userId ?? "") ||
        t("unknownMember");

      const label = task.creator?.isFormerMember
        ? `${name} (${t("formerMember")})`
        : name;

      options.set(key, label);
    }

    return Array.from(options, ([value, label]) => ({ value, label }));
  }, [optimisticTasks, memberNames, t]);

  const filteredTasks = useMemo(
    () =>
      optimisticTasks.filter((task) => {
        const matchesPriority =
          priorityFilter === "all" || task.priority === priorityFilter;

        const matchesAssignee =
          assigneeFilter === "all" ||
          (assigneeFilter === "unassigned"
            ? task.assignee_id === null
            : task.assignee_id === assigneeFilter);

        const matchesCreator =
          creatorFilter === "all" ||
          getCreatorFilterKey(task) === creatorFilter;

        return matchesPriority && matchesAssignee && matchesCreator;
      }),
    [optimisticTasks, priorityFilter, assigneeFilter, creatorFilter],
  );

  const hasActiveFilters =
    priorityFilter !== "all" ||
    assigneeFilter !== "all" ||
    creatorFilter !== "all";

  function resetFilters() {
    setPriorityFilter("all");
    setAssigneeFilter("all");
    setCreatorFilter("all");
  }

  function getCreatorFilterKey(task: Task): string | null {
    const userId = task.creator?.user_id ?? task.created_by;

    if (userId) return `user:${userId}`;
    if (task.creator_history_id) {
      return `history:${task.creator_history_id}`;
    }

    return null;
  }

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
          username: assigneeMember.profile.username,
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
        creator_history_id: null,
        assignee_id: payload.assigneeId,
        status: "todo",
        priority: payload.priority,
        created_at: now,
        updated_at: now,
        assignee,
        creator: creatorMember?.profile
          ? {
              full_name: creatorMember.profile.full_name,
              user_id: currentUserId,
              avatar_url: creatorMember.profile.avatar_url,
              username: creatorMember.profile.username,
              isFormerMember: false,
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

      <details className="group rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{t("filters")}</h3>

            {hasActiveFilters && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--primary)]/10 px-1.5 text-xs font-semibold text-[var(--primary)]">
                {
                  [
                    priorityFilter !== "all",
                    assigneeFilter !== "all",
                    creatorFilter !== "all",
                  ].filter(Boolean).length
                }
              </span>
            )}
          </div>

          <svg
            className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>

        <div className="border-t border-[var(--border)] p-4">
          <div className="mb-3 flex items-center justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[var(--primary)] transition hover:underline"
              >
                {t("clearFilters")}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                {t("priority")}
              </span>
              <select
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(event.target.value as TaskPriority | "all")
                }
                className="form-input block w-full min-w-0"
              >
                <option value="all">{t("all")}</option>
                <option value="high">{t("priorities.high")}</option>
                <option value="medium">{t("priorities.medium")}</option>
                <option value="low">{t("priorities.low")}</option>
              </select>
            </label>

            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                {t("assignee")}
              </span>
              <select
                value={assigneeFilter}
                onChange={(event) => setAssigneeFilter(event.target.value)}
                className="form-input block w-full min-w-0"
              >
                <option value="all">{t("all")}</option>
                <option value="unassigned">{t("unassigned")}</option>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.profile?.full_name || t("unknownMember")}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                {t("details.creator")}
              </span>
              <select
                value={creatorFilter}
                onChange={(event) => setCreatorFilter(event.target.value)}
                className="form-input block w-full min-w-0"
              >
                <option value="all">{t("all")}</option>
                {creatorOptions.map((creator) => (
                  <option key={creator.value} value={creator.value}>
                    {creator.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </details>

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
          ref={boardScrollerRef}
          className="w-full overflow-x-auto overflow-y-hidden pb-3 [transform:scaleY(-1)] [scrollbar-color:var(--primary)_var(--surface-secondary)] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-[var(--surface-secondary)] [&::-webkit-scrollbar-thumb]:bg-[var(--primary)] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-[var(--surface-secondary)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--primary-hover)]"
        >
          <div className="grid w-full min-w-[51rem] grid-flow-col auto-cols-fr items-start gap-4 [transform:scaleY(-1)]">
        {columns.map(({ status, icon: StatusIcon, accent, soft, text, border }) => {
          const columnTasks = filteredTasks.filter(
            (task) => task.status === status,
          );

          return (
            <section
              key={status}
              className={`relative min-w-0 overflow-hidden rounded-2xl border ${border} bg-[var(--surface-secondary)] p-3 pt-4 sm:p-4 sm:pt-5`}
            >
              <div
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-1 ${accent}`}
              />

              <div className="mb-4 flex items-center justify-between gap-3 px-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${soft} ${text}`}
                  >
                    <StatusIcon size={19} strokeWidth={2.2} />
                  </span>
                  <h3 className={`font-semibold ${text}`}>
                    {t(`statuses.${status}`)}
                  </h3>
                </div>

                <span
                  className={`rounded-full border ${border} ${soft} px-2.5 py-1 text-xs font-bold tabular-nums ${text}`}
                >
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

                    <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-[var(--muted)]">
                      <span className="shrink-0 font-medium">
                        {t("details.assigneeLabel")}
                      </span>
                      {task.assignee_id ? (
                        <UserIdentity
                          userId={task.assignee_id}
                          name={
                            task.assignee?.full_name ||
                            memberNames.get(task.assignee_id) ||
                            t("unknownMember")
                          }
                          avatarUrl={
                            task.assignee?.avatar_url ??
                            members.find((member) => member.user_id === task.assignee_id)?.profile?.avatar_url ??
                            null
                          }
                          username={task.assignee?.username ?? null}
                          size="xs"
                        />
                      ) : (
                        <span>—</span>
                      )}
                    </div>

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
                      {t(hasActiveFilters ? "noFilteredTasks" : "emptyColumn")}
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
          projectName={projectName}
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
          focusComments={focusComments}
          onClose={() => {
            setSelectedTaskId(null);

            if (initialSelectedTaskId) {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("task");
              params.delete("focus");

              const query = params.toString();
              router.replace(
                query ? `${pathname}?${query}` : pathname,
                { scroll: false },
              );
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
