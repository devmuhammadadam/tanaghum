"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  createTaskSchema,
  deleteTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "./schemas";

export type TaskActionResult = {
  status: "success" | "error";
  message: string;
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

function validationError(error: { issues: { message: string }[] }) {
  return {
    status: "error" as const,
    message: error.issues[0]?.message ?? "invalidInput",
  };
}

export async function createTaskAction(
  input: unknown,
): Promise<TaskActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();
  const validation = createTaskSchema.safeParse(input);

  if (!validation.success) return validationError(validation.error);

  const data = validation.data;

  const { error } = await supabase.from("tasks").insert({
    project_id: data.projectId,
    title: data.title,
    description: data.description || null,
    assignee_id: data.assigneeId || null,
    priority: data.priority,
  });

  if (error) {
    console.error("Task creation failed:", error);
    return { status: "error", message: "taskCreationFailed" };
  }

  revalidateProject(locale, data.projectId);
  return { status: "success", message: "taskCreated" };
}

export async function updateTaskAction(
  input: unknown,
): Promise<TaskActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();
  const validation = updateTaskSchema.safeParse(input);

  if (!validation.success) return validationError(validation.error);

  const data = validation.data;

  const { data: updated, error } = await supabase
    .from("tasks")
    .update({
      title: data.title,
      description: data.description || null,
      assignee_id: data.assigneeId || null,
      priority: data.priority,
    })
    .eq("id", data.taskId)
    .eq("project_id", data.projectId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Task update failed:", error);
    return { status: "error", message: "taskUpdateFailed" };
  }

  if (!updated) {
    return { status: "error", message: "taskPermissionDenied" };
  }

  revalidateProject(locale, data.projectId);
  return { status: "success", message: "taskUpdated" };
}

export async function updateTaskStatusAction(
  input: unknown,
): Promise<TaskActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();
  const validation = updateTaskStatusSchema.safeParse(input);

  if (!validation.success) return validationError(validation.error);

  const data = validation.data;

  const { data: updated, error } = await supabase
    .from("tasks")
    .update({ status: data.status })
    .eq("id", data.taskId)
    .eq("project_id", data.projectId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Task status update failed:", error);
    return { status: "error", message: "taskStatusUpdateFailed" };
  }

  if (!updated) {
    return { status: "error", message: "taskPermissionDenied" };
  }

  revalidateProject(locale, data.projectId);
  return { status: "success", message: "taskStatusUpdated" };
}

export async function deleteTaskAction(
  input: unknown,
): Promise<TaskActionResult> {
  const { locale, supabase } = await getAuthenticatedContext();
  const validation = deleteTaskSchema.safeParse(input);

  if (!validation.success) return validationError(validation.error);

  const data = validation.data;

  const { data: deleted, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", data.taskId)
    .eq("project_id", data.projectId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Task deletion failed:", error);
    return { status: "error", message: "taskDeletionFailed" };
  }

  if (!deleted) {
    return { status: "error", message: "taskPermissionDenied" };
  }

  revalidateProject(locale, data.projectId);
  return { status: "success", message: "taskDeleted" };
}
