"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AccountActionState } from "./types";

export async function deleteAccountAction(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const locale = await getLocale();
  const supabase = await createClient();

  // Always derive the account ID from the authenticated session.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/${locale}/login`);
  }

  // Validate the explicit confirmation on the server.
  if (formData.get("confirmation") !== "on") {
    return {
      status: "error",
      message: "deleteAccountFailed",
    };
  }

  const admin = createAdminClient();

  // Use the admin client so RLS cannot hide owned projects.
  // Fail closed if ownership cannot be verified.
  const { data: ownedProjects, error: ownershipError } = await admin
    .from("projects")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1);

  if (ownershipError) {
    console.error("[ACCOUNT_DELETE_OWNERSHIP_CHECK_FAILED]", {
      message: ownershipError.message,
      code: ownershipError.code,
    });

    return {
      status: "error",
      message: "deleteAccountFailed",
    };
  }

  if (ownedProjects && ownedProjects.length > 0) {
    return {
      status: "error",
      message: "deleteAccountOwnerBlocked",
    };
  }

  // The database handles profile deletion, membership cleanup,
  // contributor-history preservation, and notification cleanup.
  const { error: deletionError } = await admin.auth.admin.deleteUser(user.id);

  if (deletionError) {
    console.error("[ACCOUNT_DELETE_FAILED]", {
      message: deletionError.message,
      status: deletionError.status,
    });

    return {
      status: "error",
      message: "deleteAccountFailed",
    };
  }

  // Clear the current browser session after the account is deleted.
  await supabase.auth.signOut({ scope: "local" });

  redirect(`/${locale}/login`);
}
