import { z } from "zod";

export const taskStatuses = ["todo", "in_progress", "done"] as const;
export const taskPriorities = ["low", "medium", "high"] as const;

export type TaskStatus = (typeof taskStatuses)[number];
export type TaskPriority = (typeof taskPriorities)[number];

export type Task = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  created_by: string | null;
  creator_history_id: string | null;
  assignee_id: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
  updated_at: string;
  assignee: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
  creator: {
    user_id: string | null;
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
    isFormerMember: boolean;
  } | null;
};

const taskTitleSchema = z
  .string()
  .trim()
  .min(1, "titleRequired")
  .max(150, "titleTooLong");

const taskDescriptionSchema = z
  .string()
  .trim()
  .max(2000, "descriptionTooLong")
  .nullable()
  .optional();

const assigneeSchema = z.string().uuid("invalidAssignee").nullable().optional();

export const createTaskSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  title: taskTitleSchema,
  description: taskDescriptionSchema,
  assigneeId: assigneeSchema,
  priority: z.enum(taskPriorities),
});

export const updateTaskSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  taskId: z.string().uuid("invalidInput"),
  title: taskTitleSchema,
  description: taskDescriptionSchema,
  assigneeId: assigneeSchema,
  priority: z.enum(taskPriorities),
});

export const updateTaskStatusSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  taskId: z.string().uuid("invalidInput"),
  status: z.enum(taskStatuses),
});

export const deleteTaskSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  taskId: z.string().uuid("invalidInput"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
