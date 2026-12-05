"use client";

import { FolderKanban, Globe, Lock, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import EditProjectDialog from "./edit-project-dialog";
import DeleteProjectDialog from "./delete-project-dialog";
import type { Project } from "../types";

export default function ProjectSettings({
  project,
}: {
  project: Project;
}) {
  const t = useTranslations("projects");
  const isOwner = project.role === "owner";

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">
          {t("settingsTitle")}
        </h2>
        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
          {t("settingsDescription")}
        </p>
      </div>

      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--primary)]">
              <FolderKanban size={22} />
            </div>

            <div>
              <h3 className="font-bold">{t("editTitle")}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {t("editDescription")}
              </p>
            </div>
          </div>

          <EditProjectDialog project={project} />
        </div>

        <div className="mt-6 space-y-4 border-t border-[var(--border)] pt-5">
          <div>
            <p className="text-xs text-[var(--muted)]">
              {t("nameLabel")}
            </p>
            <p className="mt-1 font-semibold">{project.name}</p>
          </div>

          <div>
            <p className="text-xs text-[var(--muted)]">
              {t("descriptionLabel")}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-7">
              {project.description || t("noDescription")}
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--muted)]">
              {t("visibilityLabel")}
            </p>
            <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--surface-secondary)] px-3 py-1.5 text-sm">
              {project.visibility === "private" ? (
                <Lock size={15} />
              ) : (
                <Globe size={15} />
              )}
              {t(project.visibility)}
            </p>
          </div>
        </div>
      </div>

      {isOwner && (
        <div className="rounded-3xl border border-red-500/30 bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
              <Trash2 size={21} />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-red-500">
                {t("dangerZoneTitle")}
              </h3>

              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                {t("deleteWarning")}
              </p>

              <div className="mt-5">
                <DeleteProjectDialog
                  projectId={project.id}
                  projectName={project.name}
                  variant="button"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
