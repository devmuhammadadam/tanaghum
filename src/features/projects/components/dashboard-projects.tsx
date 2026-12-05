"use client";

import { useTranslations } from "next-intl";
import { FolderKanban } from "lucide-react";

import CreateProjectForm from "./create-project-form";
import ProjectList from "./project-list";
import type { Project } from "../types";

export default function DashboardProjects({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const t = useTranslations("projects");

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FolderKanban size={22} className="text-[var(--primary)]" />

          <h2 className="text-xl font-bold">
            {t("myProjects")}
          </h2>

          <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
            {initialProjects.length}
          </span>
        </div>

        <CreateProjectForm />
      </div>

      <ProjectList projects={initialProjects} />
    </section>
  );
}
