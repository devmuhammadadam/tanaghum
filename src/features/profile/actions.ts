"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { updateProfileSchema, usernameSchema } from "./schemas";
import type { ProfileActionState } from "./types";

export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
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

  const getString = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  let externalLinks: unknown;

  try {
    const rawExternalLinks = getString("externalLinks");
    externalLinks = rawExternalLinks ? JSON.parse(rawExternalLinks) : [];
  } catch {
    return { status: "error", message: "invalidInput" };
  }

  const validation = updateProfileSchema.safeParse({
    fullName: getString("fullName"),
    bio: getString("bio"),
    contactEmail: getString("contactEmail"),
    phone: getString("phone"),
    externalLinks,
  });

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { data: profileData } = validation;

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: profileData.fullName,
      bio: profileData.bio || null,
      contact_email: profileData.contactEmail || null,
      phone: profileData.phone || null,
      external_links: profileData.externalLinks ?? [],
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


export async function checkUsernameAvailabilityAction(
  username: string,
): Promise<"available" | "unavailable" | "invalid" | "error"> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return "error";
  }

  const validation = usernameSchema.safeParse(username);

  if (!validation.success) {
    return "invalid";
  }

  const { data, error } = await supabase.rpc(
    "check_username_availability",
    {
      p_username: validation.data,
    },
  );

  if (error) {
    console.error("Username availability check failed:", error);
    return "error";
  }

  return data === true ? "available" : "unavailable";
}

export async function updateUsernameAction(
  username: string,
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

  const validation = usernameSchema.safeParse(username);

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "usernameInvalidFormat",
    };
  }

  const { error } = await supabase.rpc("update_my_username", {
    p_username: validation.data,
  });

  if (error) {
    const databaseMessage = error.message ?? "";

    console.error("Username update failed:", {
      code: error.code,
      message: databaseMessage,
    });

    let message = "usernameUpdateFailed";

    if (databaseMessage.includes("once every 7 days")) {
      message = "usernameCooldownActive";
    } else if (databaseMessage.includes("Username is already taken")) {
      message = "usernameAlreadyTaken";
    } else if (databaseMessage.includes("Username is reserved")) {
      message = "usernameReserved";
    } else if (databaseMessage.includes("Invalid username format")) {
      message = "usernameInvalidFormat";
    }

    return {
      status: "error",
      message,
    };
  }

  revalidatePath(`/${locale}/settings`);
  revalidatePath(`/${locale}`, "layout");

  return {
    status: "success",
    message: "usernameUpdatedSuccessfully",
  };
}
