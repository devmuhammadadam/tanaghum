import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  CalendarDays,
  FolderKanban,
  Globe,
  Lock,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import ProjectMembersManager from "@/features/projects/components/project-members-manager";
import TaskBoard from "@/features/tasks/components/task-board";
import type { Task } from "@/features/tasks/schemas";
import type { TaskComment } from "@/features/tasks/comment-types";
import type { ProjectRole } from "@/features/projects/schemas";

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

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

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
  const currentMembership = user
    ? members.find((member) => member.user_id === user.id) ?? null
    : null;

  const { data: tasksData, error: tasksError } = await supabase
    .from("tasks")
    .select(
      "id, project_id, title, description, created_by, assignee_id, status, priority, created_at, updated_at",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (tasksError) {
    console.error("Failed to load project tasks:", tasksError);
  }

  const creatorIds = [
    ...new Set((tasksData ?? []).map((task) => task.created_by)),
  ];

  let creatorProfiles: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  }[] = [];

  if (creatorIds.length > 0) {
    const { data: profilesData, error: profilesError } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", creatorIds);

    if (profilesError) {
      console.error("Failed to load task creators:", profilesError);
    } else {
      creatorProfiles = profilesData ?? [];
    }
  }

  const creatorProfilesMap = new Map(
    creatorProfiles.map((profile) => [profile.id, profile]),
  );

  const tasks: Task[] = (tasksData ?? []).map((task) => {
    const assignee = task.assignee_id
      ? members.find((member) => member.user_id === task.assignee_id)
      : null;

    const creator = creatorProfilesMap.get(task.created_by);

    return {
      ...task,
      status: task.status as Task["status"],
      priority: task.priority as Task["priority"],
      assignee: assignee
        ? {
            full_name: assignee.profile?.full_name ?? null,
            avatar_url: assignee.profile?.avatar_url ?? null,
          }
        : null,
      creator: creator
        ? {
            full_name: creator.full_name,
            avatar_url: creator.avatar_url,
          }
        : null,
    };
  });

  const taskIdSchema = z.string().uuid();

  const parsedTaskId =
    typeof requestedTask === "string"
      ? taskIdSchema.safeParse(requestedTask)
      : null;

  const initialSelectedTaskId =
    parsedTaskId?.success &&
    tasks.some((task) => task.id === parsedTaskId.data)
      ? parsedTaskId.data
      : null;

  // Load all task comments in one query.
  const taskIds = tasks.map((task) => task.id);

  let comments: TaskComment[] = [];

  if (taskIds.length > 0) {
    const { data: commentsData, error: commentsError } = await supabase
      .from("task_comments")
      .select("id, task_id, user_id, content, created_at, updated_at")
      .in("task_id", taskIds)
      .order("created_at", { ascending: true });

    if (commentsError) {
      console.error("Failed to load task comments:", commentsError);
    } else {
      const commentUserIds = [
        ...new Set((commentsData ?? []).map((comment) => comment.user_id)),
      ];

      let commentProfiles: {
        id: string;
        full_name: string | null;
        avatar_url: string | null;
      }[] = [];

      if (commentUserIds.length > 0) {
        const { data: profilesData, error: commentProfilesError } =
          await supabase
            .from("profiles")
            .select("id, full_name, avatar_url")
            .in("id", commentUserIds);

        if (commentProfilesError) {
          console.error(
            "Failed to load comment authors:",
            commentProfilesError,
          );
        } else {
          commentProfiles = profilesData ?? [];
        }
      }

      const commentProfilesMap = new Map(
        commentProfiles.map((profile) => [profile.id, profile]),
      );

      comments = (commentsData ?? []).map((comment) => {
        const author = commentProfilesMap.get(comment.user_id);

        return {
          ...comment,
          author: author
            ? {
                full_name: author.full_name,
                avatar_url: author.avatar_url,
              }
            : null,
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

  return (
    <main className="page-container min-h-screen py-10 sm:py-14">
      <div className="mx-auto max-w-5xl space-y-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--muted)] transition hover:text-[var(--primary)]"
        >
          <ArrowLeft size={17} />
          {t("backToDashboard")}
        </Link>

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <FolderKanban size={24} />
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
              <Users size={16} />
              {t("memberCount", { count: members.length })}
            </span>
          </div>

          {currentMembership ? (
            <div className="mt-5 rounded-xl bg-[var(--primary-soft)] px-4 py-3 text-sm">
              <span className="text-[var(--muted)]">{t("yourRole")}: </span>
              <span className="font-semibold text-[var(--primary)]">
                {t(`roles.${currentMembership.role}`)}
              </span>
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--muted)]">
              {t("publicReadOnly")}
            </div>
          )}
        </section>

        <section className="space-y-5">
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
              members={members}
            />
          )}
        </section>

        <section className="space-y-5">
          {tasksError ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
              {t("tasksLoadError")}
            </div>
          ) : (
            <TaskBoard
              projectId={projectId}
              tasks={tasks}
              comments={comments}
              members={members}
              currentUserId={user?.id ?? null}
              currentRole={currentMembership?.role ?? null}
              initialSelectedTaskId={initialSelectedTaskId}
            />
          )}
        </section>
      </div>
    </main>
  );
}
