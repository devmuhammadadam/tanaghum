import { notFound } from "next/navigation";
import { z } from "zod";
import {
  CalendarDays,
  FolderKanban,
  Users,
  Clock3,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { createClient } from "@/lib/supabase/server";
import UserIdentity from "@/components/user-identity";
import ProjectJoinRequestPanel from "@/features/projects/components/project-join-request-panel";
import ProjectRoleIndicator from "@/features/projects/components/project-role-indicator";

type Props = {
  params: Promise<{ projectId: string }>;
};

type PublicProject = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  members_count: number;
  owner: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    username: string;
  };
};

const projectIdSchema = z.string().uuid();

function parsePublicProject(value: unknown): PublicProject | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const project = value as Record<string, unknown>;
  const owner = project.owner;

  if (
    typeof project.id !== "string" ||
    typeof project.name !== "string" ||
    !(project.description === null || typeof project.description === "string") ||
    typeof project.created_at !== "string" ||
    typeof project.updated_at !== "string" ||
    typeof project.members_count !== "number" ||
    !Number.isInteger(project.members_count) ||
    project.members_count < 0 ||
    !owner ||
    typeof owner !== "object" ||
    Array.isArray(owner)
  ) {
    return null;
  }

  const ownerData = owner as Record<string, unknown>;

  if (
    typeof ownerData.id !== "string" ||
    typeof ownerData.username !== "string" ||
    !/^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/.test(ownerData.username) ||
    !(ownerData.full_name === null || typeof ownerData.full_name === "string") ||
    !(ownerData.avatar_url === null || typeof ownerData.avatar_url === "string")
  ) {
    return null;
  }

  return project as unknown as PublicProject;
}

export default async function PublicProjectPage({ params }: Props) {
  const { projectId } = await params;

  if (!projectIdSchema.safeParse(projectId).success) {
    notFound();
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("get_public_project", {
    p_project_id: projectId,
  });

  if (error) {
    console.error("Failed to load public project:", {
      code: error.code,
      message: error.message,
    });
    throw new Error("Failed to load public project.");
  }

  if (!data) notFound();

  const project = parsePublicProject(data);

  if (!project) {
    console.error("Invalid public project response.");
    throw new Error("Invalid public project response.");
  }

  const locale = await getLocale();
  const t = await getTranslations("publicProject");
  const dateLocale = locale === "ar" ? "ar-EG" : "en";

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    console.error("Failed to verify visitor authentication:", authError);
    throw new Error("Failed to verify visitor authentication.");
  }

  let hasAccess = false;
  let joinRequestStatus: "pending" | "rejected" | "none" | null = null;

  if (user) {
    if (user.id === project.owner.id) {
      hasAccess = true;
    } else {
      const { data: membership, error: membershipError } = await supabase
        .from("project_members")
        .select("user_id")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (membershipError) {
        console.error("Failed to verify project membership:", membershipError);
        throw new Error("Failed to verify project membership.");
      }

      if (membership) {
        hasAccess = true;
      } else {
        const { data: requestStatus, error: requestStatusError } =
          await supabase.rpc("get_my_project_join_request_status", {
            p_project_id: projectId,
          });

        if (requestStatusError) {
          console.error("Failed to load project join request status:", {
            code: requestStatusError.code,
            message: requestStatusError.message,
          });
          throw new Error("Failed to load project join request status.");
        }

        if (
          requestStatus !== "pending" &&
          requestStatus !== "rejected" &&
          requestStatus !== "none"
        ) {
          console.error("Unexpected project join request status:", requestStatus);
          throw new Error("Invalid project join request status.");
        }

        joinRequestStatus = requestStatus;
      }
    }
  }

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(dateLocale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(value));

  const ownerName = project.owner.full_name?.trim() || t("unnamedOwner");

  return (
    <main className="page-container min-h-screen py-12 sm:py-16">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <p className="section-eyebrow">{t("eyebrow")}</p>
          <h1 className="mt-2 break-words text-3xl font-bold sm:text-4xl">
            {project.name}
          </h1>
          {project.description && (
            <p className="mt-4 whitespace-pre-wrap text-base leading-8 text-[var(--muted)]">
              {project.description}
            </p>
          )}
        </header>

        <ProjectJoinRequestPanel
          projectId={projectId}
          status={joinRequestStatus}
          hasAccess={hasAccess}
          locale={locale}
        />

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-9">
          <h2 className="text-lg font-bold">{t("owner")}</h2>

          <div className="mt-5">
            <div className="flex items-center gap-2">
              <UserIdentity
                userId={project.owner.id}
                name={ownerName}
                avatarUrl={project.owner.avatar_url}
                username={project.owner.username}
                size="lg"
              />
              <ProjectRoleIndicator
                role="owner"
                label={t("owner")}
                iconOnly
                className="shrink-0"
              />
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <CalendarDays className="text-[var(--primary)]" size={21} />
            <p className="mt-4 text-sm text-[var(--muted)]">{t("createdAt")}</p>
            <p className="mt-1 text-sm font-semibold">
              {formatDate(project.created_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <Clock3 className="text-[var(--primary)]" size={21} />
            <p className="mt-4 text-sm text-[var(--muted)]">{t("updatedAt")}</p>
            <p className="mt-1 text-sm font-semibold">
              {formatDate(project.updated_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <Users className="text-[var(--primary)]" size={21} />
            <p className="mt-4 text-sm text-[var(--muted)]">{t("members")}</p>
            <p className="mt-1 text-sm font-semibold">
              {t("membersCount", { count: project.members_count })}
            </p>
          </div>
        </section>

        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <FolderKanban size={17} />
          {t("publicProject")}
        </div>
      </div>
    </main>
  );
}
