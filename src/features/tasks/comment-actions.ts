"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import {
  createCommentSchema,
  deleteCommentSchema,
  updateCommentSchema,
} from "./comment-schemas";

export type CommentActionResult = {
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

export async function createCommentAction(
  input: unknown,
): Promise<CommentActionResult> {
  const parsed = createCommentSchema.safeParse(input);

  if (!parsed.success) {
    return validationError(parsed.error);
  }

  const { locale, supabase } = await getAuthenticatedContext();
  const data = parsed.data;

  const { error } = await supabase.from("task_comments").insert({
    task_id: data.taskId,
    content: data.content,
  });

  if (error) {
    console.error("Create comment error:", error);

    return {
      status: "error",
      message: "commentCreationFailed",
    };
  }

  revalidateProject(locale, data.projectId);

  return {
    status: "success",
    message: "commentCreated",
  };
}

export async function updateCommentAction(
  input: unknown,
): Promise<CommentActionResult> {
  const parsed = updateCommentSchema.safeParse(input);

  if (!parsed.success) {
    return validationError(parsed.error);
  }

  const { locale, supabase } = await getAuthenticatedContext();
  const data = parsed.data;

  const { data: updatedComment, error } = await supabase
    .from("task_comments")
    .update({ content: data.content })
    .eq("id", data.commentId)
    .eq("task_id", data.taskId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Update comment error:", error);

    return {
      status: "error",
      message: "commentUpdateFailed",
    };
  }

  if (!updatedComment) {
    return {
      status: "error",
      message: "commentPermissionDenied",
    };
  }

  revalidateProject(locale, data.projectId);

  return {
    status: "success",
    message: "commentUpdated",
  };
}

export async function deleteCommentAction(
  input: unknown,
): Promise<CommentActionResult> {
  const parsed = deleteCommentSchema.safeParse(input);

  if (!parsed.success) {
    return validationError(parsed.error);
  }

  const { locale, supabase } = await getAuthenticatedContext();
  const data = parsed.data;

  const { data: deletedComment, error } = await supabase
    .from("task_comments")
    .delete()
    .eq("id", data.commentId)
    .eq("task_id", data.taskId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Delete comment error:", error);

    return {
      status: "error",
      message: "commentDeletionFailed",
    };
  }

  if (!deletedComment) {
    return {
      status: "error",
      message: "commentPermissionDenied",
    };
  }

  revalidateProject(locale, data.projectId);

  return {
    status: "success",
    message: "commentDeleted",
  };
}
