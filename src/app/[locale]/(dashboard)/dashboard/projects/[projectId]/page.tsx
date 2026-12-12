import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getLocale, getTranslations } from "next-intl/server";
import {
  CalendarDays,
  CircleCheck,
  Clock3,
  FolderKanban,
  Globe,
  Lock,
  ListTodo,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import ProjectMembersManager from "@/features/projects/components/project-members-manager";
import ProjectJoinRequestsManager, {
  type ProjectJoinRequest,
} from "@/features/projects/components/project-join-requests-manager";
import ProjectSettings from "@/features/projects/components/project-settings";
import ProjectWorkspace from "@/features/projects/components/project-workspace";
import TaskBoard from "@/features/tasks/components/task-board";
import type { Task } from "@/features/tasks/schemas";
import type { TaskComment } from "@/features/tasks/comment-types";
import type { ProjectRole } from "@/features/projects/schemas";
import UserIdentity from "@/components/user-identity";
import ProjectRoleIndicator from "@/features/projects/components/project-role-indicator";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ task?: string | string[] }>;
};

type ProjectMember = {
  user_id: string;
  role: ProjectRole;
  created_at: string;
  profile: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
};

export default async function ProjectDetailsPage({
  params,
  searchParams,
}: ProjectPageProps) {
  const { projectId } = await params;
  const { task: requestedTask } = await searchParams;
  const locale = await getLocale();

  const t = await getTranslations("projects.details");
  const projectsT = await getTranslations("projects");
  const tasksT = await getTranslations("tasks");

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(
      "id, name, description, visibility, owner_id, created_at, updated_at",
    )
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) {
    console.error("Failed to load project:", projectError);
    notFound();
  }

  if (!project) {
    notFound();
  }

  const { data: membership, error: membershipError } = await supabase
    .from("project_members")
    .select("user_id")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Failed to verify project membership:", membershipError);
    notFound();
  }

  if (project.owner_id !== user.id && !membership) {
    notFound();
  }

  const { data: membersData, error: membersError } = await supabase
    .from("project_members")
    .select(
      `
      user_id,
      role,
      created_at,
      profile:profiles (
        full_name,
        avatar_url
      )
    `,
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });

  if (membersError) {
    console.error("Failed to load project members:", membersError);
  }

  const members = (membersData ?? []) as unknown as ProjectMember[];

  // Usernames are exposed through a scoped RPC, never direct profile selection.
  const { data: usernamesData, error: usernamesError } = await supabase.rpc(
    "get_project_member_usernames",
    { p_project_id: projectId },
  );

  if (usernamesError) {
    console.error("Failed to load project member usernames:", {
      message: usernamesError.message,
      code: usernamesError.code,
    });
  }

  const usernameMap = new Map<string, string>(
    (usernamesData ?? []).map(
      (row: { user_id: string; username: string | null }) =>
        [row.user_id, row.username] as [string, string | null],
    ),
  );

  const membersWithUsernames: ProjectMember[] = members.map((member) => ({
    ...member,
    profile: member.profile
      ? {
          ...member.profile,
          username: usernameMap.get(member.user_id) ?? null,
        }
      : null,
  }));

  const currentMemberIds = new Set([
    project.owner_id,
    ...members.map((member) => member.user_id),
  ]);

  const projectOwner = membersWithUsernames.find(
    (member) => member.user_id === project.owner_id,
  );

  const currentMembership = user
    ? (membersWithUsernames.find((member) => member.user_id === user.id) ??
      null)
    : null;

  // The project owner is authoritative even if their membership row is absent.
  const settingsRole: ProjectRole | null =
    user?.id === project.owner_id ? "owner" : (currentMembership?.role ?? null);

  const canManageSettings = settingsRole === "owner";
  const canLeaveProject = settingsRole !== null;
  const canManageJoinRequests =
    settingsRole === "owner" || currentMembership?.role === "admin";

  let joinRequests: ProjectJoinRequest[] = [];
  let pendingJoinRequestsCount = 0;

  if (canManageJoinRequests) {
    const [requestsResult, countResult] = await Promise.all([
      supabase.rpc("list_project_join_requests", {
        p_project_id: projectId,
      }),
      supabase.rpc("count_project_join_requests", {
        p_project_id: projectId,
      }),
    ]);

    if (requestsResult.error) {
      console.error("Failed to load project join requests:", {
        message: requestsResult.error.message,
        code: requestsResult.error.code,
      });
    } else {
      joinRequests = (requestsResult.data ?? []) as ProjectJoinRequest[];
    }

    if (countResult.error) {
      console.error("Failed to count project join requests:", {
        message: countResult.error.message,
        code: countResult.error.code,
      });
    } else {
      pendingJoinRequestsCount = countResult.data ?? 0;
    }
  }

  const settingsProject = canManageSettings
    ? { ...project, role: settingsRole }
    : null;

  const { data: tasksData, error: tasksError } = await supabase
    .from("tasks")
    .select(
      "id, project_id, title, description, created_by, creator_history_id, assignee_id, status, priority, created_at, updated_at",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (tasksError) {
    console.error("Failed to load project tasks:", tasksError);
  }

  const creatorIds = [
    ...new Set(
      (tasksData ?? [])
        .map((task) => task.created_by)
        .filter((id): id is string => id !== null),
    ),
  ];

  const creatorHistoryIds = [
    ...new Set(
      (tasksData ?? [])
        .map((task) => task.creator_history_id)
        .filter((id): id is string => id !== null),
    ),
  ];

  let creatorProfiles: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  }[] = [];

  if (creatorIds.length > 0) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", creatorIds);

    if (error) {
      console.error("Failed to load task creators:", {
        message: error.message,
        code: error.code,
      });
    } else {
      creatorProfiles = data ?? [];
    }
  }

  let creatorHistory: {
    id: string;
    user_id: string | null;
    full_name: string;
  }[] = [];

  if (creatorHistoryIds.length > 0) {
    const { data, error } = await supabase
      .from("project_member_history")
      .select("id, user_id, full_name")
      .in("id", creatorHistoryIds);

    if (error) {
      console.error("Failed to load task creator history:", {
        message: error.message,
        code: error.code,
      });
    } else {
      creatorHistory = data ?? [];
    }
  }

  const creatorProfilesMap = new Map(
    creatorProfiles.map((profile) => [profile.id, profile]),
  );

  const creatorHistoryMap = new Map(
    creatorHistory.map((record) => [record.id, record]),
  );

  const tasks: Task[] = (tasksData ?? []).map((task) => {
    const assignee = task.assignee_id
      ? membersWithUsernames.find(
          (member) => member.user_id === task.assignee_id,
        )
      : null;

    const creator = task.created_by
      ? creatorProfilesMap.get(task.created_by)
      : undefined;

    const historicalCreator = task.creator_history_id
      ? creatorHistoryMap.get(task.creator_history_id)
      : undefined;

    return {
      ...task,
      status: task.status as Task["status"],
      priority: task.priority as Task["priority"],
      assignee: assignee
        ? {
            full_name: assignee.profile?.full_name ?? null,
            avatar_url: assignee.profile?.avatar_url ?? null,
            username: assignee.profile?.username ?? null,
          }
        : null,
      creator: {
        user_id: creator?.id ?? historicalCreator?.user_id ?? null,
        full_name: creator?.full_name ?? historicalCreator?.full_name ?? null,
        avatar_url: creator?.avatar_url ?? null,
        username:
          usernameMap.get(creator?.id ?? historicalCreator?.user_id ?? "") ??
          null,
        isFormerMember:
          (task.created_by !== null &&
            !currentMemberIds.has(task.created_by)) ||
          historicalCreator?.user_id === null,
      },
    };
  });

  const taskIdSchema = z.string().uuid();

  const parsedTaskId =
    typeof requestedTask === "string"
      ? taskIdSchema.safeParse(requestedTask)
      : null;

  const initialSelectedTaskId =
    parsedTaskId?.success && tasks.some((task) => task.id === parsedTaskId.data)
      ? parsedTaskId.data
      : null;

  // Load all task comments in one query.
  const taskIds = tasks.map((task) => task.id);

  let comments: TaskComment[] = [];

  if (taskIds.length > 0) {
    const { data: commentsData, error: commentsError } = await supabase
      .from("task_comments")
      .select(
        "id, task_id, user_id, author_history_id, content, created_at, updated_at",
      )
      .in("task_id", taskIds)
      .order("created_at", { ascending: true });

    if (commentsError) {
      console.error("Failed to load task comments:", commentsError);
    } else {
      const commentUserIds = [
        ...new Set(
          (commentsData ?? [])
            .map((comment) => comment.user_id)
            .filter((id): id is string => id !== null),
        ),
      ];

      const commentHistoryIds = [
        ...new Set(
          (commentsData ?? [])
            .map((comment) => comment.author_history_id)
            .filter((id): id is string => id !== null),
        ),
      ];

      let commentProfiles: {
        id: string;
        full_name: string | null;
        avatar_url: string | null;
      }[] = [];

      if (commentUserIds.length > 0) {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", commentUserIds);

        if (error) {
          console.error("Failed to load comment authors:", {
            message: error.message,
            code: error.code,
          });
        } else {
          commentProfiles = data ?? [];
        }
      }

      let commentHistory: {
        id: string;
        user_id: string | null;
        full_name: string;
      }[] = [];

      if (commentHistoryIds.length > 0) {
        const { data, error } = await supabase
          .from("project_member_history")
          .select("id, user_id, full_name")
          .in("id", commentHistoryIds);

        if (error) {
          console.error("Failed to load comment author history:", {
            message: error.message,
            code: error.code,
          });
        } else {
          commentHistory = data ?? [];
        }
      }

      const commentProfilesMap = new Map(
        commentProfiles.map((profile) => [profile.id, profile]),
      );

      const commentHistoryMap = new Map(
        commentHistory.map((record) => [record.id, record]),
      );

      comments = (commentsData ?? []).map((comment) => {
        const author = comment.user_id
          ? commentProfilesMap.get(comment.user_id)
          : undefined;

        const historicalAuthor = comment.author_history_id
          ? commentHistoryMap.get(comment.author_history_id)
          : undefined;

        return {
          ...comment,
          author: {
            full_name: author?.full_name ?? historicalAuthor?.full_name ?? null,
            avatar_url: author?.avatar_url ?? null,
            username: usernameMap.get(comment.user_id ?? "") ?? null,
            isFormerMember:
              (comment.user_id !== null &&
                !currentMemberIds.has(comment.user_id)) ||
              historicalAuthor?.user_id === null,
          },
        };
      });
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG" : "en",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  );

  const isPublic = project.visibility === "public";

  const taskStats = {
    todo: tasks.filter((task) => task.status === "todo").length,
    inProgress: tasks.filter((task) => task.status === "in_progress").length,
    done: tasks.filter((task) => task.status === "done").length,
  };

  const totalTasks = tasks.length;
  const progress =
    totalTasks === 0 ? 0 : Math.round((taskStats.done / totalTasks) * 100);

  const memberRoleCounts = members.reduce(
    (counts, member) => {
      counts[member.role] += 1;
      return counts;
    },
    { owner: 0, admin: 0, member: 0 },
  );

  return (
    <main className="min-h-screen">
      <ProjectWorkspace
        projectId={projectId}
        projectName={project.name}
        canManageSettings={canManageSettings}
        canLeaveProject={canLeaveProject}
        canManageJoinRequests={canManageJoinRequests}
        pendingJoinRequestsCount={pendingJoinRequestsCount}
        requestsContent={
          canManageJoinRequests ? (
            <section className="min-w-0 space-y-5">
              <div>
                <p className="section-eyebrow">{t("teamEyebrow")}</p>
                <h2 className="mt-1 text-xl font-bold">
                  {t("workspaceRequests")}
                </h2>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  {t("joinRequestsDescription")}
                </p>
              </div>

              <ProjectJoinRequestsManager
                projectId={projectId}
                requests={joinRequests}
                locale={locale}
              />
            </section>
          ) : null
        }
        settingsContent={
          settingsProject ? <ProjectSettings project={settingsProject} /> : null
        }
        overviewContent={
          <section className="space-y-6">
            {/* Project header */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
                    <FolderKanban size={27} />
                  </div>

                  <div className="min-w-0">
                    <p className="section-eyebrow">{t("eyebrow")}</p>
                    <h1 className="mt-2 break-words text-2xl font-bold sm:text-3xl">
                      {project.name}
                    </h1>
                  </div>
                </div>

                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-secondary)] px-3 py-2 text-sm text-[var(--muted)]">
                  {isPublic ? <Globe size={16} /> : <Lock size={16} />}
                  {projectsT(project.visibility)}
                </span>
              </div>

              <p className="mt-6 whitespace-pre-wrap text-sm leading-8 text-[var(--muted)]">
                {project.description || projectsT("noDescription")}
              </p>

              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 border-t border-[var(--border)] pt-5 text-sm text-[var(--muted)]">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays size={16} />
                  {t("createdAt", {
                    date: dateFormatter.format(new Date(project.created_at)),
                  })}
                </span>

                <span className="inline-flex items-center gap-2">
                  <Clock3 size={16} />
                  {t("lastUpdated", {
                    date: dateFormatter.format(new Date(project.updated_at)),
                  })}
                </span>
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-xl bg-[var(--surface-secondary)] px-4 py-3">
                <div className="min-w-0">
                  <p className="mb-2 text-xs text-[var(--muted)]">
                    {t("projectOwner")}
                    <ProjectRoleIndicator
                      role="owner"
                      label={t("roles.owner")}
                      iconOnly
                      className="shrink-0"
                    />
                  </p>
                  <UserIdentity
                    userId={project.owner_id}
                    name={projectOwner?.profile?.full_name || t("unknownOwner")}
                    avatarUrl={projectOwner?.profile?.avatar_url ?? null}
                    username={projectOwner?.profile?.username ?? null}
                    size="md"
                  />
                </div>
              </div>

              {currentMembership ? (
                <div className="mt-5 rounded-xl bg-[var(--primary-soft)] px-4 py-3 text-sm">
                  <span className="text-[var(--muted)]">{t("yourRole")}: </span>
                  <ProjectRoleIndicator
                    role={currentMembership.role}
                    label={t(`roles.${currentMembership.role}`)}
                    className="text-sm"
                  />
                </div>
              ) : (
                <div className="mt-5 rounded-xl bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--muted)]">
                  {t("publicReadOnly")}
                </div>
              )}
            </div>

            {/* Task progress */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="section-eyebrow">{t("taskProgress")}</p>
                  <h2 className="mt-1 text-xl font-bold">
                    {t("tasksOverview")}
                  </h2>
                </div>

                <span
                  className="text-3xl font-bold text-[var(--primary-soft-foreground)]"
                  dir="ltr"
                >
                  {progress}%
                </span>
              </div>

              <div
                className="mt-5 h-3 overflow-hidden rounded-full bg-[var(--surface-secondary)]"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t("taskProgress")}
              >
                <div
                  className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-3 flex justify-between gap-3 text-sm text-[var(--muted)]">
                <span>{t("completedTasks", { count: taskStats.done })}</span>
                <span>{t("totalTasks", { count: totalTasks })}</span>
              </div>

              {tasksError ? (
                <p className="mt-5 rounded-xl bg-[var(--surface-secondary)] p-4 text-sm text-[var(--muted)]">
                  {t("tasksLoadError")}
                </p>
              ) : (
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {/* Todo */}
                  <div className="overflow-hidden rounded-2xl border border-blue-500/20 bg-[var(--surface-secondary)]">
                    <div className="h-1 bg-blue-500" />
                    <div className="p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-blue-500">
                        <span className="flex size-8 items-center justify-center rounded-full bg-blue-500/10">
                          <ListTodo size={17} />
                        </span>
                        {t("todoTasks")}
                      </div>

                      <p className="mt-3 text-2xl font-bold text-blue-500">
                        {taskStats.todo}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {tasksT("statuses.todo")}
                      </p>
                    </div>
                  </div>

                  {/* In Progress */}
                  <div className="overflow-hidden rounded-2xl border border-amber-500/20 bg-[var(--surface-secondary)]">
                    <div className="h-1 bg-amber-500" />
                    <div className="p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-amber-500">
                        <span className="flex size-8 items-center justify-center rounded-full bg-amber-500/10">
                          <Clock3 size={17} />
                        </span>
                        {t("inProgressTasks")}
                      </div>

                      <p className="mt-3 text-2xl font-bold text-amber-500">
                        {taskStats.inProgress}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {tasksT("statuses.in_progress")}
                      </p>
                    </div>
                  </div>

                  {/* Done */}
                  <div className="overflow-hidden rounded-2xl border border-green-500/20 bg-[var(--surface-secondary)]">
                    <div className="h-1 bg-green-500" />
                    <div className="p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-green-500">
                        <span className="flex size-8 items-center justify-center rounded-full bg-green-500/10">
                          <CircleCheck size={17} />
                        </span>
                        {t("doneTasks")}
                      </div>

                      <p className="mt-3 text-2xl font-bold text-green-500">
                        {taskStats.done}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {tasksT("statuses.done")}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!tasksError && totalTasks === 0 && (
                <p className="mt-4 text-sm text-[var(--muted)]">
                  {t("noTasks")}
                </p>
              )}
            </div>

            {/* Team overview */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <Users size={21} className="text-[var(--primary-soft-foreground)]" />
                <div>
                  <p className="section-eyebrow">{t("teamOverview")}</p>
                  <h2 className="mt-1 text-xl font-bold">
                    {t("membersTitle")}:{" "}
                    <span className="font-bold text-[var(--foreground)]">
                      {members.length}
                    </span>
                  </h2>
                </div>
              </div>

              {membersError ? (
                <p className="mt-5 text-sm text-[var(--muted)]">
                  {t("membersLoadError")}
                </p>
              ) : (
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[var(--surface-secondary)] p-4">
                    <ProjectRoleIndicator
                      role="owner"
                      label={t("roles.owner")}
                      className="text-sm"
                    />
                    <p className="mt-2 text-2xl font-bold">
                      {memberRoleCounts.owner}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[var(--surface-secondary)] p-4">
                    <ProjectRoleIndicator
                      role="admin"
                      label={t("roles.admin")}
                      className="text-sm"
                    />
                    <p className="mt-2 text-2xl font-bold">
                      {memberRoleCounts.admin}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[var(--surface-secondary)] p-4">
                    <ProjectRoleIndicator
                      role="member"
                      label={t("roles.member")}
                      className="text-sm"
                    />
                    <p className="mt-2 text-2xl font-bold">
                      {memberRoleCounts.member}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        }
        tasksContent={
          <section className="min-w-0 space-y-5">
            {tasksError ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
                {t("tasksLoadError")}
              </div>
            ) : (
              <TaskBoard
                projectName={project.name}
                projectId={projectId}
                tasks={tasks}
                comments={comments}
                members={membersWithUsernames}
                currentUserId={user?.id ?? null}
                currentRole={currentMembership?.role ?? null}
                initialSelectedTaskId={initialSelectedTaskId}
              />
            )}
          </section>
        }
        membersContent={
          <section className="min-w-0 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="section-eyebrow">{t("teamEyebrow")}</p>
                <h2 className="mt-1 text-xl font-bold">{t("membersTitle")}</h2>
              </div>

              <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-sm font-semibold text-[var(--muted)]">
                {members.length}
              </span>
            </div>

            {membersError ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
                {t("membersLoadError")}
              </div>
            ) : members.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center">
                <Users size={28} className="mx-auto text-[var(--muted)]" />
                <p className="mt-3 font-semibold">{t("noMembers")}</p>
              </div>
            ) : (
              <ProjectMembersManager
                projectId={projectId}
                currentRole={currentMembership?.role ?? null}
                members={membersWithUsernames}
              />
            )}
          </section>
        }
      />
    </main>
  );
}
