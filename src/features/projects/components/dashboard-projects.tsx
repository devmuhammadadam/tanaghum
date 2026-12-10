"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FolderKanban } from "lucide-react";

import CreateProjectForm from "./create-project-form";
import ProjectList from "./project-list";
import type { Project, ProjectRole, ProjectVisibility } from "../types";

export default function DashboardProjects({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const t = useTranslations("projects");

  const [visibilityFilter, setVisibilityFilter] = useState<
    ProjectVisibility | "all"
  >("all");
  const [roleFilter, setRoleFilter] = useState<ProjectRole | "all">("all");

  const filteredProjects = useMemo(
    () =>
      initialProjects.filter((project) => {
        const matchesVisibility =
          visibilityFilter === "all" ||
          project.visibility === visibilityFilter;

        const matchesRole =
          roleFilter === "all" || project.role === roleFilter;

        return matchesVisibility && matchesRole;
      }),
    [initialProjects, visibilityFilter, roleFilter],
  );

  function resetFilters() {
    setVisibilityFilter("all");
    setRoleFilter("all");
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FolderKanban size={22} className="text-[var(--primary)]" />

          <h2 className="text-xl font-bold">
            {t("myProjects")}
          </h2>

          <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
            {filteredProjects.length}
          </span>
        </div>

        <CreateProjectForm />
      </div>

      <ProjectList
        projects={filteredProjects}
        hasProjects={initialProjects.length > 0}
        visibilityFilter={visibilityFilter}
        roleFilter={roleFilter}
        onVisibilityFilterChange={setVisibilityFilter}
        onRoleFilterChange={setRoleFilter}
        onResetFilters={resetFilters}
      />
    </section>
  );
}
