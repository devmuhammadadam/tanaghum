import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Layers3 } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import DashboardProjects from "@/features/projects/components/dashboard-projects";
import type { Project } from "@/features/projects/types";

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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to load user profile:", profileError);
  }

  const metadataName = user.user_metadata?.full_name;

  const fullName =
    profile?.full_name?.trim() ||
    (typeof metadataName === "string" ? metadataName.trim() : "") ||
    user.email ||
    t("welcomeFallback");

  const { data: memberships, error: membershipsError } =
    await supabase
      .from("project_members")
      .select("project_id, role")
      .eq("user_id", user.id);

  if (membershipsError) {
    console.error("Failed to load project memberships:", membershipsError);
  }

  const projectIds = (memberships ?? []).map(
    (membership) => membership.project_id
  );

  const roleByProjectId = new Map(
    (memberships ?? []).map((membership) => [
      membership.project_id,
      membership.role,
    ])
  );

  let projects: Project[] = [];

  if (projectIds.length > 0) {
    const { data, error } = await supabase
      .from("projects")
      .select("id, name, description, visibility, created_at, updated_at")
      .in("id", projectIds)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Failed to load projects:", error);
    } else {
      projects = (data ?? []).map((project) => ({
        ...project,
        role: roleByProjectId.get(project.id) as Project["role"],
      }));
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

        <DashboardProjects initialProjects={projects} />
      </div>
    </main>
  );
}
