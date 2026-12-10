"use client";

import { Link } from "@/i18n/navigation";
import { FolderKanban, Lock, Globe } from "lucide-react";
import { useTranslations } from "next-intl";

import ProjectRoleIndicator from "./project-role-indicator";
import type { Project } from "../types";

type ProjectListProps = {
  projects: Project[];
};

export default function ProjectList({ projects }: ProjectListProps) {
  const t = useTranslations("projects");

  if (projects.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <FolderKanban size={26} />
        </div>

        <h3 className="mt-5 text-lg font-bold">{t("emptyTitle")}</h3>

        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[var(--muted)]">
          {t("emptyDescription")}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <article
          key={project.id}
          className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary)] hover:shadow-[var(--shadow-md)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div
              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"
              aria-hidden="true"
            >
              <FolderKanban size={21} />
            </div>

            <div className="flex items-center gap-1">
              <span className="ms-1 flex items-center gap-1.5 rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--muted)]">
                {project.visibility === "private" ? (
                  <Lock size={13} />
                ) : (
                  <Globe size={13} />
                )}
                {t(project.visibility)}
              </span>
            </div>
          </div>

          <div>
            <h3 className="mt-5 text-lg font-bold transition group-hover:text-[var(--primary)]">
              {project.name}
            </h3>

            <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-[var(--muted)]">
              {project.description || t("noDescription")}
            </p>

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-xs text-[var(--muted)]">
                {t("updatedAt", {
                  date: new Intl.DateTimeFormat(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  }).format(new Date(project.updated_at)),
                })}
              </p>
              <p className="text-xs text-[var(--muted)]">
                <span className="text-[var(--muted)]">{t("yourRole")}: </span>
                <ProjectRoleIndicator
                  role={project.role}
                  label={t(`details.roles.${project.role}`)}
                  className="text-xs"
                />
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <Link
              href={`/dashboard/projects/${project.id}`}
              className="inline-flex items-center justify-center rounded-xl bg-[var(--primary-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]"
            >
              {t("viewProject")}
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
