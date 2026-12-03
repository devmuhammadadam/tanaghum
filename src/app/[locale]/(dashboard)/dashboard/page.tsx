import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Layers3, FolderKanban } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import CreateProjectForm from "@/features/projects/components/create-project-form";
import ProjectList, {
  type Project,
} from "@/features/projects/components/project-list";

export default async function DashboardPage() {
  const locale = await getLocale();
  const t = await getTranslations("dashboard");
  const projectsT = await getTranslations("projects");
  const app = await getTranslations("app");

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  const fullName =
    user.user_metadata?.full_name ||
    user.email ||
    t("welcomeFallback");

  const { data: memberships, error: membershipsError } =
    await supabase
      .from("project_members")
      .select("project_id")
      .eq("user_id", user.id);

  if (membershipsError) {
    console.error("Failed to load project memberships:", membershipsError);
  }

  const projectIds = (memberships ?? []).map(
    (membership) => membership.project_id
  );

  let projects: Project[] = [];

  if (projectIds.length > 0) {
    const { data, error } = await supabase
      .from("projects")
      .select("id, name, description, visibility, created_at")
      .in("id", projectIds)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Failed to load projects:", error);
    } else {
      projects = (data ?? []) as Project[];
    }
  }

  return (
    <main className="page-container min-h-screen py-12 sm:py-16">
      <div className="mx-auto max-w-5xl space-y-10">
        <section>
          <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
            <Layers3 size={24} />
          </div>

          <p className="section-eyebrow mt-6">
            {app("name")}
          </p>

          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            {t("welcome", { name: fullName })}
          </h1>

          <p className="mt-3 max-w-2xl leading-8 text-[var(--muted)]">
            {projectsT("dashboardDescription")}
          </p>
        </section>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <FolderKanban
                size={22}
                className="text-[var(--primary)]"
              />

              <h2 className="text-xl font-bold">
                {projectsT("myProjects")}
              </h2>

              <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
                {projects.length}
              </span>
            </div>

            <CreateProjectForm />
          </div>

          <ProjectList projects={projects} />
        </section>
      </div>
    </main>
  );
}
