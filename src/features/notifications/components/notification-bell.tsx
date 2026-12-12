"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Bell, CheckCheck, LoaderCircle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

import {
  getNotificationsAction,
  deleteAllNotificationsAction,
  deleteNotificationAction,
  markAllNotificationsAsReadAction,
  markNotificationAsReadAction,
} from "../actions";
import type { AppNotification } from "../types";

type NotificationBellProps = {
  userId: string;
  locale: "en" | "ar";
};

function formatNotificationDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function NotificationBell({ userId, locale }: NotificationBellProps) {
  const t = useTranslations("notifications");
  const router = useRouter();

  const containerRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    let active = true;

    async function loadNotifications() {
      const result = await getNotificationsAction();

      if (!active) return;

      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
      setIsLoading(false);
    }

    void loadNotifications();

    const supabase = createClient();

    console.log(
      "[Notifications Realtime] Listening for recipient:",
      userId,
    );

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          console.log("[Notifications Realtime] INSERT received:", payload);
          void loadNotifications();
        },
      )
      .subscribe((status, error) => {
        console.log("[Notifications Realtime] Subscription status:", status);

        if (error) {
          console.error("[Notifications Realtime] Subscription error:", error);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  function markAsRead(notification: AppNotification) {
    if (notification.read_at) return;

    startTransition(async () => {
      const result = await markNotificationAsReadAction({
        notificationId: notification.id,
      });

      if (result.status !== "success") return;

      const readAt = new Date().toISOString();

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, read_at: readAt }
            : item,
        ),
      );

      setUnreadCount((current) => Math.max(0, current - 1));
    });
  }

  function markAllAsRead() {
    if (unreadCount === 0) return;

    startTransition(async () => {
      const result = await markAllNotificationsAsReadAction();

      if (result.status !== "success") return;

      const readAt = new Date().toISOString();

      setNotifications((current) =>
        current.map((item) =>
          item.read_at ? item : { ...item, read_at: readAt },
        ),
      );

      setUnreadCount(0);
    });
  }

  function deleteNotification(notificationId: string) {
    startTransition(async () => {
      const result = await deleteNotificationAction({ notificationId });

      if (result.status !== "success") return;

      setNotifications((current) =>
        current.filter((item) => item.id !== notificationId),
      );
    });
  }

  function deleteAllNotifications() {
    startTransition(async () => {
      const result = await deleteAllNotificationsAction();

      if (result.status !== "success") return;

      setNotifications([]);
      setUnreadCount(0);
    });
  }

  function openNotification(notification: AppNotification) {
    markAsRead(notification);
    setIsOpen(false);

    const { type, project_id, task_id } = notification;

    if (!project_id) {
      router.push("/dashboard");
      return;
    }

    switch (type) {
      case "project_member_added":
        router.push(`/dashboard/projects/${project_id}`);
        return;

      case "project_member_removed":
      case "project_join_request_rejected":
        router.push(`/projects/${project_id}`);
        return;

      case "project_member_role_changed":
        router.push(`/dashboard/projects/${project_id}?section=members`);
        return;

      case "project_join_request_received":
        router.push(`/dashboard/projects/${project_id}?section=requests`);
        return;

      case "task_assigned":
      case "task_unassigned":
      case "task_status_changed":
      case "task_updated": {
        const destination = task_id
          ? `/dashboard/projects/${project_id}?task=${task_id}`
          : `/dashboard/projects/${project_id}`;

        window.location.assign(`/${locale}${destination}`);
        return;
      }

      case "task_comment_created": {
        const destination = task_id
          ? `/dashboard/projects/${project_id}?task=${task_id}&focus=comments`
          : `/dashboard/projects/${project_id}`;

        window.location.assign(`/${locale}${destination}`);
        return;
      }

      default:
        router.push(`/dashboard/projects/${project_id}`);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label={t("openNotifications")}
        aria-expanded={isOpen}
        aria-controls="notifications-panel"
        className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:border-primary hover:bg-surface-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <Bell size={19} aria-hidden="true" />

        {unreadCount > 0 && (
          <span className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-5 text-primary-foreground">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id="notifications-panel"
          role="dialog"
          aria-label={t("title")}
          className="fixed inset-x-2 top-[5.5rem] z-[60] max-h-[calc(100dvh-6rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_18px_45px_rgba(20,12,45,0.16)] md:absolute md:inset-x-auto md:end-0 md:top-[calc(100%+0.75rem)] md:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-sm font-bold text-foreground">
                {t("title")}
              </h2>

              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={isPending || unreadCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCheck size={15} aria-hidden="true" />
                {t("markAllRead")}
              </button>

              <button
                type="button"
                onClick={deleteAllNotifications}
                disabled={isPending || notifications.length === 0}
                aria-label={t("deleteAll")}
                title={t("deleteAll")}
                className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain">
            {isLoading ? (
              <div className="flex min-h-32 items-center justify-center text-muted-foreground">
                <LoaderCircle
                  size={22}
                  className="animate-spin"
                  aria-label={t("loading")}
                />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex min-h-36 flex-col items-center justify-center gap-2 px-5 text-center">
                <Bell
                  size={24}
                  className="text-muted-foreground/60"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-foreground">
                  {t("emptyTitle")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("emptyDescription")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className={`flex items-center gap-1 ${
                      notification.read_at ? "" : "bg-primary/[0.045]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openNotification(notification)}
                      disabled={isPending}
                      className="flex min-w-0 flex-1 gap-3 px-4 py-3 text-start transition-colors hover:bg-surface-secondary focus-visible:bg-surface-secondary focus-visible:outline-none disabled:opacity-60"
                    >
                      <span
                        className={`mt-1 size-2 shrink-0 rounded-full ${
                          notification.read_at
                            ? "bg-transparent"
                            : "bg-primary"
                        }`}
                        aria-hidden="true"
                      />

                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-sm font-semibold text-foreground">
                          {t(`types.${notification.type}`)}
                        </span>

                        <span className="text-xs leading-5 text-muted-foreground">
                          {t("openItem")}
                        </span>

                        <time
                          dateTime={notification.created_at}
                          className="text-[11px] text-muted-foreground/80"
                        >
                          {formatNotificationDate(
                            notification.created_at,
                            locale,
                          )}
                        </time>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteNotification(notification.id)}
                      disabled={isPending}
                      aria-label={t("deleteNotification")}
                      title={t("deleteNotification")}
                      className="me-2 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
