import { notFound } from "next/navigation";
import { z } from "zod";

import PublicMemberProfileView from "@/features/profile/components/public-member-profile";
import type { PublicMemberProfile } from "@/features/profile/types";
import type { ProjectRole } from "@/features/projects/types";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{
    username: string;
  }>;
};

const usernameSchema = z.string().regex(
  /^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/,
);

function parsePublicProfile(value: unknown): PublicMemberProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const profile = value as Record<string, unknown>;

  if (
    typeof profile.id !== "string" ||
    typeof profile.username !== "string" ||
    !(profile.full_name === null || typeof profile.full_name === "string") ||
    !(profile.avatar_url === null || typeof profile.avatar_url === "string") ||
    !(profile.bio === null || typeof profile.bio === "string") ||
    !(profile.contact_email === null || typeof profile.contact_email === "string") ||
    !(profile.phone === null || typeof profile.phone === "string") ||
    !Array.isArray(profile.external_links) ||
    !profile.external_links.every(
      (link) =>
        link !== null &&
        typeof link === "object" &&
        !Array.isArray(link) &&
        typeof (link as Record<string, unknown>).url === "string",
    ) ||
    !Array.isArray(profile.projects)
  ) {
    return null;
  }

  const validProjects = profile.projects.every(
    (project) =>
      project !== null &&
      typeof project === "object" &&
      !Array.isArray(project) &&
      typeof (project as Record<string, unknown>).id === "string" &&
      typeof (project as Record<string, unknown>).name === "string" &&
      ((project as Record<string, unknown>).description === null ||
        typeof (project as Record<string, unknown>).description === "string") &&
      typeof (project as Record<string, unknown>).created_at === "string",
  );

  if (!validProjects) {
    return null;
  }

  return profile as unknown as PublicMemberProfile;
}

export default async function PublicMemberProfilePage({ params }: Props) {
  const { username } = await params;

  if (!usernameSchema.safeParse(username).success) {
    notFound();
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_public_member_profile_by_username",
    {
      p_username: username,
    },
  );

  if (error) {
    console.error("Failed to load public member profile:", {
      code: error.code,
      message: error.message,
    });

    throw new Error("Failed to load public member profile.");
  }

  if (!data) {
    notFound();
  }

  const profile = parsePublicProfile(data);

  if (!profile) {
    console.error("Invalid public member profile response.");
    throw new Error("Invalid public member profile response.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let internalProjectIds: string[] = [];
  const visitorProjectRoles: Record<string, ProjectRole> = {};

  const projectIds = profile.projects.map((project) => project.id);

  if (user && projectIds.length > 0) {
    const [membershipsResult, projectsResult] = await Promise.all([
      supabase
        .from("project_members")
        .select("project_id, role")
        .eq("user_id", user.id)
        .in("project_id", projectIds),

      supabase
        .from("projects")
        .select("id, owner_id")
        .in("id", projectIds),
    ]);

    if (membershipsResult.error || projectsResult.error) {
      console.error("Failed to verify visitor project access:", {
        membershipError: membershipsResult.error?.message,
        projectsError: projectsResult.error?.message,
      });
    } else {
      const accessibleProjectIds = new Set<string>();

      for (const membership of membershipsResult.data ?? []) {
        accessibleProjectIds.add(membership.project_id);
        visitorProjectRoles[membership.project_id] =
          membership.role as ProjectRole;
      }

      for (const project of projectsResult.data ?? []) {
        if (project.owner_id === user.id) {
          accessibleProjectIds.add(project.id);
          visitorProjectRoles[project.id] = "owner";
        }
      }

      internalProjectIds = [...accessibleProjectIds];
    }
  }

  return (
    <PublicMemberProfileView
      profile={profile}
      internalProjectIds={internalProjectIds}
      visitorProjectRoles={visitorProjectRoles}
    />
  );
}
