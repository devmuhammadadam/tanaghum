"use client";

import { Link } from "@/i18n/navigation";
import { FolderKanban, Lock, Globe } from "lucide-react";
import { useTranslations } from "next-intl";

import ProjectRoleIndicator from "@/features/projects/components/project-role-indicator";
import type {
  ProjectRole,
  ProjectVisibility,
} from "@/features/projects/types";

type Props = {
  project: {
    id: string;
    name: string;
    description: string | null;
    created_at: string;
  };
  visibility: ProjectVisibility;
  href: string;
  locale?: string;
  role?: ProjectRole;
};

export default function ProjectCard({
  project,
  visibility,
  href,
  locale,
  role,
}: Props) {
  const t = useTranslations("projects");

  return (
    <article className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary)] hover:shadow-[var(--shadow-md)]">
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
          aria-hidden="true"
        >
          <FolderKanban size={21} />
        </div>

        <span className="ms-1 flex items-center gap-1.5 rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--muted)]">
          {visibility === "private" ? (
            <Lock size={13} />
          ) : (
            <Globe size={13} />
          )}
          {t(visibility)}
        </span>
      </div>

      <div>
        <h3 className="mt-5 break-words text-lg font-bold transition group-hover:text-[var(--primary-soft-foreground)]">
          {project.name}
        </h3>

        <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-[var(--muted)]">
          {project.description || t("noDescription")}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--muted)]">
            {t("createdAt", {
              date: new Intl.DateTimeFormat(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              }).format(new Date(project.created_at)),
            })}
          </p>

          {role && (
            <p className="text-xs text-[var(--muted)]">
              <span>{t("yourRole")}: </span>
              <ProjectRoleIndicator
                role={role}
                label={t(`details.roles.${role}`)}
                className="text-xs"
              />
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 border-t border-[var(--border)] pt-4">
        <Link
          href={href as never}
          locale={locale as never}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--primary-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-soft-foreground)] transition hover:bg-[var(--primary)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]"
        >
          {t("viewProject")}
        </Link>
      </div>
    </article>
  );
}
