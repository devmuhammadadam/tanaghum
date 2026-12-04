"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { updateProfileSchema } from "./schemas";
import type { ProfileActionState } from "./types";

export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const locale = await getLocale();
  const supabase = await createClient();

  // Verify the authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  // Validate submitted data
  const validation = updateProfileSchema.safeParse({
    fullName: formData.get("fullName"),
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  // Update only the authenticated user's full name
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: validation.data.fullName,
    })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error("Profile update failed:", error);

    return {
      status: "error",
      message: "updateFailed",
    };
  }

  // Refresh the settings page and the locale layout
  revalidatePath(`/${locale}/settings`);
  revalidatePath(`/${locale}`, "layout");

  return {
    status: "success",
    message: "updatedSuccessfully",
  };
}

export async function updateAvatarAction(
  avatarPath: string,
): Promise<ProfileActionState> {
  const locale = await getLocale();
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  // Accept only an object path inside the authenticated user's folder.
  const segments = avatarPath.split("/");
  if (
    segments.length !== 2 ||
    segments[0] !== user.id ||
    !segments[1] ||
    segments[1].includes("..")
  ) {
    return { status: "error", message: "invalidInput" };
  }

  const { data: currentProfile, error: readError } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (readError || !currentProfile) {
    return { status: "error", message: "updateFailed" };
  }

  const { data: publicUrlData } = supabase.storage
    .from("avatars")
    .getPublicUrl(avatarPath);

  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrlData.publicUrl })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    console.error("Avatar profile update failed:", error);
    return { status: "error", message: "updateFailed" };
  }

  // Remove the previous image only after the profile update succeeds.
  const oldUrl = currentProfile.avatar_url;
  const marker = "/storage/v1/object/public/avatars/";

  if (oldUrl?.includes(marker)) {
    const oldPath = decodeURIComponent(oldUrl.split(marker)[1] ?? "");
    if (oldPath.startsWith(`${user.id}/`) && oldPath !== avatarPath) {
      const { error: removeError } = await supabase.storage
        .from("avatars")
        .remove([oldPath]);

      if (removeError) {
        console.error("Old avatar cleanup failed:", removeError);
      }
    }
  }

  revalidatePath(`/${locale}/settings`);
  revalidatePath(`/${locale}`, "layout");

  return { status: "success", message: "updatedSuccessfully" };
}

export async function removeAvatarAction(): Promise<ProfileActionState> {
  const locale = await getLocale();
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  const { data: profile, error: readError } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (readError || !profile) {
    return { status: "error", message: "updateFailed" };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", user.id);

  if (updateError) {
    console.error("Avatar removal failed:", updateError);
    return { status: "error", message: "updateFailed" };
  }

  const marker = "/storage/v1/object/public/avatars/";
  const oldUrl = profile.avatar_url;

  if (oldUrl?.includes(marker)) {
    const oldPath = decodeURIComponent(oldUrl.split(marker)[1] ?? "");

    if (oldPath.startsWith(`${user.id}/`)) {
      const { error: storageError } = await supabase.storage
        .from("avatars")
        .remove([oldPath]);

      if (storageError) {
        console.error("Avatar storage cleanup failed:", storageError);
      }
    }
  }

  revalidatePath(`/${locale}/settings`);
  revalidatePath(`/${locale}`, "layout");

  return { status: "success", message: "updatedSuccessfully" };
}
