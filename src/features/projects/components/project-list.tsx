"use client";

import { FolderKanban, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import ProjectCard from "@/features/projects/components/project-card";
import type {
  Project,
  ProjectRole,
  ProjectVisibility,
} from "../types";

type ProjectListProps = {
  projects: Project[];
  hasProjects: boolean;
  visibilityFilter: ProjectVisibility | "all";
  roleFilter: ProjectRole | "all";
  onVisibilityFilterChange: (value: ProjectVisibility | "all") => void;
  onRoleFilterChange: (value: ProjectRole | "all") => void;
  onResetFilters: () => void;
};

export default function ProjectList({
  projects,
  hasProjects,
  visibilityFilter,
  roleFilter,
  onVisibilityFilterChange,
  onRoleFilterChange,
  onResetFilters,
}: ProjectListProps) {
  const t = useTranslations("projects");

  const hasActiveFilters =
    visibilityFilter !== "all" || roleFilter !== "all";

  const activeFiltersCount = [
    visibilityFilter !== "all",
    roleFilter !== "all",
  ].filter(Boolean).length;

  if (!hasProjects) {
    return (
      <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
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
    <div className="space-y-4">
      <details className="group rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{t("filters")}</h3>

            {hasActiveFilters && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--primary)]/10 px-1.5 text-xs font-semibold text-[var(--primary-soft-foreground)]">
                {activeFiltersCount}
              </span>
            )}
          </div>

          <ChevronDown
            size={18}
            className="shrink-0 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180"
          />
        </summary>

        <div className="border-t border-[var(--border)] p-4">
          <div className="mb-3 flex items-center justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-semibold text-[var(--primary-soft-foreground)] transition hover:underline"
              >
                {t("clearFilters")}
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                {t("visibilityFilter")}
              </span>

              <select
                value={visibilityFilter}
                onChange={(event) =>
                  onVisibilityFilterChange(
                    event.target.value as ProjectVisibility | "all",
                  )
                }
                className="form-input block w-full min-w-0"
              >
                <option value="all">{t("all")}</option>
                <option value="public">{t("public")}</option>
                <option value="private">{t("private")}</option>
              </select>
            </label>

            <label className="block min-w-0">
              <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                {t("roleFilter")}
              </span>

              <select
                value={roleFilter}
                onChange={(event) =>
                  onRoleFilterChange(event.target.value as ProjectRole | "all")
                }
                className="form-input block w-full min-w-0"
              >
                <option value="all">{t("all")}</option>
                <option value="owner">{t("details.roles.owner")}</option>
                <option value="admin">{t("details.roles.admin")}</option>
                <option value="member">{t("details.roles.member")}</option>
              </select>
            </label>
          </div>
        </div>
      </details>

      {projects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
            <FolderKanban size={26} />
          </div>

          <h3 className="mt-5 text-lg font-bold">
            {t("noFilteredProjectsTitle")}
          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[var(--muted)]">
            {t("noFilteredProjectsDescription")}
          </p>

          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 text-sm font-semibold text-[var(--primary-soft-foreground)] transition hover:underline"
          >
            {t("clearFilters")}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              visibility={project.visibility}
              role={project.role}
              href={`/dashboard/projects/${project.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
