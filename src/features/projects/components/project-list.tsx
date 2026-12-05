import Link from "next/link";
import { FolderKanban, Lock, Globe } from "lucide-react";
import { getTranslations } from "next-intl/server";

export type Project = {
  id: string;
  name: string;
  description: string | null;
  visibility: "public" | "private";
  created_at: string;
};

type ProjectListProps = {
  projects: Project[];
};

export default async function ProjectList({ projects }: ProjectListProps) {
  const t = await getTranslations("projects");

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
        <Link
          key={project.id}
          href={`/dashboard/projects/${project.id}`}
          className="
            group rounded-2xl border border-[var(--border)]
            bg-[var(--surface)] p-6
            transition-all duration-200
            hover:-translate-y-1
            hover:border-[var(--primary)]
            hover:shadow-[var(--shadow-md)]
            active:scale-[0.98]
            active:border-[var(--primary)]
            focus-visible:outline-2
            focus-visible:outline-offset-4
            focus-visible:outline-[var(--primary)]
          "
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <FolderKanban size={21} />
            </div>

            <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--muted)]">
              {project.visibility === "private" ? (
                <Lock size={13} />
              ) : (
                <Globe size={13} />
              )}
              {t(project.visibility)}
            </span>
          </div>

          <h3 className="mt-5 text-lg font-bold transition group-hover:text-[var(--primary)]">
            {project.name}
          </h3>

          <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-[var(--muted)]">
            {project.description || t("noDescription")}
          </p>

          <p className="mt-5 text-xs text-[var(--muted)]">
            {t("createdAt", {
              date: new Intl.DateTimeFormat(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              }).format(new Date(project.created_at)),
            })}
          </p>
        </Link>
      ))}
    </div>
  );
}
