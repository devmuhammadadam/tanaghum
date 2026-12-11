"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  addProjectMemberSchema,
  createProjectSchema,
  findProjectInviteCandidateSchema,
  projectMemberSchema,
  projectJoinRequestSchema,
  projectJoinRequestIdSchema,
  updateProjectMemberRoleSchema,
  updateProjectSchema,
  type ProjectMemberCandidate,
} from "./schemas";

export type ProjectActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export type MemberActionResult = {
  status: "success" | "error";
  message: string;
  candidate?: ProjectMemberCandidate | null;
};

async function getAuthenticatedContext() {
  const locale = await getLocale();
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect(`/${locale}/login`);
  }

  return { locale, supabase, user };
}

function revalidateProject(locale: string, projectId: string) {
  revalidatePath(`/${locale}/dashboard/projects/${projectId}`);
  revalidatePath(`/${locale}/dashboard`);
}

export async function createProjectAction(
  _previousState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = createProjectSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    visibility: formData.get("visibility"),
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { name, description, visibility } = validation.data;

  const { data: projectId, error } = await supabase.rpc("create_project", {
    p_name: name,
    p_description: description || null,
    p_visibility: visibility,
  });

  if (error || !projectId) {
    console.error("Project creation failed:", error);
    return { status: "error", message: "creationFailed" };
  }

  revalidateProject(locale, projectId);

  return {
    status: "success",
    message: "createdSuccessfully",
  };
}

export async function updateProjectAction(
  projectId: string,
  _previousState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = updateProjectSchema.safeParse({
    projectId,
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    visibility: formData.get("visibility"),
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const {
    projectId: validatedProjectId,
    name,
    description,
    visibility,
  } = validation.data;

  const { error } = await supabase.rpc("update_project", {
    p_project_id: validatedProjectId,
    p_name: name,
    p_description: description || null,
    p_visibility: visibility,
  });

  if (error) {
    console.error("Project update failed:", error);
    return { status: "error", message: "updateFailed" };
  }

  revalidateProject(locale, validatedProjectId);

  return {
    status: "success",
    message: "updatedSuccessfully",
  };
}

export async function deleteProjectAction(
  projectId: string
): Promise<ProjectActionState> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectMemberSchema.shape.projectId.safeParse(projectId);

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const { error } = await supabase.rpc("delete_project", {
    p_project_id: validation.data,
  });

  if (error) {
    console.error("Project deletion failed:", error);
    return { status: "error", message: "deletionFailed" };
  }

  revalidatePath(`/${locale}/dashboard`);

  return {
    status: "success",
    message: "deletedSuccessfully",
  };
}

export async function findProjectInviteCandidateAction(
  projectId: string,
  email: string
): Promise<MemberActionResult> {
  const { supabase } = await getAuthenticatedContext();

  const validation = findProjectInviteCandidateSchema.safeParse({
    projectId,
    email,
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { data, error } = await supabase.rpc(
    "find_project_invite_candidate",
    {
      p_project_id: validation.data.projectId,
      p_email: validation.data.email,
    }
  );

  if (error) {
    console.error("Finding project invite candidate failed:", error);
    return { status: "error", message: "candidateSearchFailed" };
  }

  const candidate = (data?.[0] ?? null) as ProjectMemberCandidate | null;

  if (!candidate) {
    const admin = createAdminClient();

    const { data: existingUser, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", validation.data.email)
      .maybeSingle();

    if (profileError) {
      console.error("Checking existing project member failed:", profileError);
      return { status: "error", message: "candidateSearchFailed" };
    }

    if (existingUser) {
      const { data: existingMembership, error: membershipError } =
        await admin
          .from("project_members")
          .select("user_id")
          .eq("project_id", validation.data.projectId)
          .eq("user_id", existingUser.id)
          .maybeSingle();

      if (membershipError) {
        console.error("Checking project membership failed:", membershipError);
        return { status: "error", message: "candidateSearchFailed" };
      }

      if (existingMembership) {
        return { status: "error", message: "memberAlreadyExists" };
      }
    }

    return { status: "error", message: "candidateNotFound" };
  }

  return {
    status: "success",
    message: "candidateFound",
    candidate,
  };
}

export async function addProjectMemberAction(
  projectId: string,
  userId: string,
  role: "admin" | "member"
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = addProjectMemberSchema.safeParse({
    projectId,
    userId,
    role,
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { error } = await supabase.rpc("add_project_member", {
    p_project_id: validation.data.projectId,
    p_user_id: validation.data.userId,
    p_role: validation.data.role,
  });

  if (error) {
    console.error("Adding project member failed:", error);
    return { status: "error", message: "memberAddFailed" };
  }

  revalidateProject(locale, projectId);

  return { status: "success", message: "memberAdded" };
}

export async function removeProjectMemberAction(
  projectId: string,
  userId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectMemberSchema.safeParse({ projectId, userId });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { error } = await supabase.rpc("remove_project_member", {
    p_project_id: validation.data.projectId,
    p_user_id: validation.data.userId,
  });

  if (error) {
    console.error("Removing project member failed:", error);
    return { status: "error", message: "memberRemoveFailed" };
  }

  revalidateProject(locale, projectId);

  return { status: "success", message: "memberRemoved" };
}

export async function updateProjectMemberRoleAction(
  projectId: string,
  userId: string,
  role: "owner" | "admin" | "member"
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = updateProjectMemberRoleSchema.safeParse({
    projectId,
    userId,
    role,
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  if (validation.data.role === "owner") {
    const { error } = await supabase.rpc("transfer_project_ownership", {
      p_project_id: validation.data.projectId,
      p_new_owner_id: validation.data.userId,
    });

    if (error) {
      console.error("Transferring project ownership failed:", error);
      return { status: "error", message: "ownershipTransferFailed" };
    }

    revalidateProject(locale, projectId);

    return { status: "success", message: "ownershipTransferred" };
  }

  const { error } = await supabase.rpc("update_project_member_role", {
    p_project_id: validation.data.projectId,
    p_user_id: validation.data.userId,
    p_new_role: validation.data.role,
  });

  if (error) {
    console.error("Updating project member role failed:", error);
    return { status: "error", message: "memberRoleUpdateFailed" };
  }

  revalidateProject(locale, projectId);

  return { status: "success", message: "memberRoleUpdated" };
}

export async function leaveProjectAction(
  projectId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation =
    projectMemberSchema.shape.projectId.safeParse(projectId);

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const validatedProjectId = validation.data;

  const { error } = await supabase.rpc("leave_project", {
    p_project_id: validatedProjectId,
  });

  if (error) {
    console.error("Leaving project failed:", error);
    return { status: "error", message: "projectLeaveFailed" };
  }

  revalidateProject(locale, validatedProjectId);

  return { status: "success", message: "projectLeft" };
}


export async function submitProjectJoinRequestAction(
  projectId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectJoinRequestSchema.safeParse({ projectId });

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const { error } = await supabase.rpc("submit_project_join_request", {
    p_project_id: validation.data.projectId,
  });

  if (error) {
    console.error("Submitting project join request failed:", error);
    return { status: "error", message: "joinRequestSubmitFailed" };
  }

  revalidateProject(locale, validation.data.projectId);
  revalidatePath(`/${locale}/projects/${validation.data.projectId}`);

  return { status: "success", message: "joinRequestSubmitted" };
}

export async function cancelProjectJoinRequestAction(
  projectId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectJoinRequestSchema.safeParse({ projectId });

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const { error } = await supabase.rpc("cancel_project_join_request", {
    p_project_id: validation.data.projectId,
  });

  if (error) {
    console.error("Canceling project join request failed:", error);
    return { status: "error", message: "joinRequestCancelFailed" };
  }

  revalidateProject(locale, validation.data.projectId);
  revalidatePath(`/${locale}/projects/${validation.data.projectId}`);

  return { status: "success", message: "joinRequestCanceled" };
}

export async function acceptProjectJoinRequestAction(
  projectId: string,
  requestId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectJoinRequestIdSchema.safeParse({
    projectId,
    requestId,
  });

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const { error } = await supabase.rpc("accept_project_join_request", {
    p_request_id: validation.data.requestId,
  });

  if (error) {
    console.error("Accepting project join request failed:", error);
    return { status: "error", message: "joinRequestAcceptFailed" };
  }

  revalidateProject(locale, validation.data.projectId);
  revalidatePath(`/${locale}/projects/${validation.data.projectId}`);

  return { status: "success", message: "joinRequestAccepted" };
}

export async function rejectProjectJoinRequestAction(
  projectId: string,
  requestId: string
): Promise<MemberActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();

  const validation = projectJoinRequestIdSchema.safeParse({
    projectId,
    requestId,
  });

  if (!validation.success) {
    return { status: "error", message: "invalidInput" };
  }

  const { error } = await supabase.rpc("reject_project_join_request", {
    p_request_id: validation.data.requestId,
  });

  if (error) {
    console.error("Rejecting project join request failed:", error);
    return { status: "error", message: "joinRequestRejectFailed" };
  }

  revalidateProject(locale, validation.data.projectId);
  revalidatePath(`/${locale}/projects/${validation.data.projectId}`);

  return { status: "success", message: "joinRequestRejected" };
}
