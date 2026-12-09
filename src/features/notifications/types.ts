export const notificationTypes = [
  "project_member_added",
  "project_member_removed",
  "project_member_role_changed",
  "project_join_request_received",
  "project_join_request_rejected",
  "task_assigned",
  "task_unassigned",
  "task_status_changed",
  "task_updated",
  "task_comment_created",
] as const;

export type NotificationType = (typeof notificationTypes)[number];

export type NotificationPayload = {
  actor_id?: string;
  old_role?: string;
  new_role?: string;
  reason?: "explicit_unassignment" | "assignee_removed_from_project";
  old_status?: string;
  new_status?: string;
  changed_fields?: ("title" | "description" | "priority")[];
  comment_id?: string;
};

export type AppNotification = {
  id: string;
  recipient_id: string;
  type: NotificationType;
  payload: NotificationPayload;
  project_id: string | null;
  task_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationActionResult = {
  status: "success" | "error";
  message: string;
};

export type NotificationsResult = {
  notifications: AppNotification[];
  unreadCount: number;
};
