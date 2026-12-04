"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

import {
  notificationTypes,
  type AppNotification,
  type NotificationActionResult,
  type NotificationsResult,
} from "./types";

const notificationIdSchema = z.string().uuid("invalidInput");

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

function revalidateNotifications(locale: string) {
  revalidatePath(`/${locale}/dashboard`);
}

export async function getNotificationsAction(): Promise<NotificationsResult> {
  const { supabase, user } = await getAuthenticatedContext();

  const { data, error } = await supabase
    .from("notifications")
    .select(
      "id, recipient_id, type, payload, project_id, task_id, read_at, created_at",
    )
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("Failed to load notifications:", error);

    return {
      notifications: [],
      unreadCount: 0,
    };
  }

  const notifications = (data ?? []).filter(
    (item): item is AppNotification =>
      notificationTypes.includes(item.type as (typeof notificationTypes)[number]),
  );

  const { count, error: countError } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .is("read_at", null);

  if (countError) {
    console.error("Failed to count unread notifications:", countError);
  }

  return {
    notifications,
    unreadCount: count ?? 0,
  };
}

export async function markNotificationAsReadAction(
  input: unknown,
): Promise<NotificationActionResult> {
  const { locale, supabase, user } = await getAuthenticatedContext();

  const validation = z
    .object({ notificationId: notificationIdSchema })
    .safeParse(input);

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", validation.data.notificationId)
    .eq("recipient_id", user.id)
    .is("read_at", null);

  if (error) {
    console.error("Failed to mark notification as read:", error);

    return {
      status: "error",
      message: "markReadFailed",
    };
  }

  revalidateNotifications(locale);

  return {
    status: "success",
    message: "notificationMarkedRead",
  };
}

export async function markAllNotificationsAsReadAction(): Promise<NotificationActionResult> {
  const { locale, supabase, user } = await getAuthenticatedContext();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", user.id)
    .is("read_at", null);

  if (error) {
    console.error("Failed to mark all notifications as read:", error);

    return {
      status: "error",
      message: "markAllReadFailed",
    };
  }

  revalidateNotifications(locale);

  return {
    status: "success",
    message: "allNotificationsMarkedRead",
  };
}


export async function deleteNotificationAction(
  input: unknown,
): Promise<NotificationActionResult> {
  const { locale, supabase, user } = await getAuthenticatedContext();

  const validation = z
    .object({ notificationId: notificationIdSchema })
    .safeParse(input);

  if (!validation.success) {
    return {
      status: "error",
      message: validation.error.issues[0]?.message ?? "invalidInput",
    };
  }

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", validation.data.notificationId)
    .eq("recipient_id", user.id);

  if (error) {
    console.error("Failed to delete notification:", error);
    return { status: "error", message: "deleteNotificationFailed" };
  }

  revalidateNotifications(locale);

  return { status: "success", message: "notificationDeleted" };
}

export async function deleteAllNotificationsAction(): Promise<NotificationActionResult> {
  const { locale, supabase, user } = await getAuthenticatedContext();

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("recipient_id", user.id);

  if (error) {
    console.error("Failed to delete all notifications:", error);
    return { status: "error", message: "deleteAllNotificationsFailed" };
  }

  revalidateNotifications(locale);

  return { status: "success", message: "allNotificationsDeleted" };
}
