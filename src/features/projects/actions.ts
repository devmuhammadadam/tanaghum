"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { createProjectSchema } from "./schemas";

export type ProjectActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function createProjectAction(
  _previousState: ProjectActionState,
  formData: FormData
): Promise<ProjectActionState> {
  const locale = await getLocale();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  const validation = createProjectSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    visibility: formData.get("visibility"),
  });

  if (!validation.success) {
    const firstError = validation.error.issues[0];

    return {
      status: "error",
      message: firstError?.message ?? "invalidInput",
    };
  }

  const { name, description, visibility } = validation.data;

  const { data: projectId, error } = await supabase.rpc(
    "create_project",
    {
      p_name: name,
      p_description: description || null,
      p_visibility: visibility,
    }
  );

  if (error || !projectId) {
    console.error("Project creation failed:", error);

    return {
      status: "error",
      message: "creationFailed",
    };
  }

  revalidatePath(`/${locale}/dashboard`);

  return {
    status: "success",
    message: "createdSuccessfully",
  };
}
