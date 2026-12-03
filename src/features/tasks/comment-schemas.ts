import { z } from "zod";

export const createCommentSchema = z.object({
  taskId: z.string().uuid("invalidInput"),
  projectId: z.string().uuid("invalidInput"),
  content: z
    .string()
    .trim()
    .min(1, "commentRequired")
    .max(2000, "commentTooLong"),
});

export const updateCommentSchema = z.object({
  commentId: z.string().uuid("invalidInput"),
  taskId: z.string().uuid("invalidInput"),
  projectId: z.string().uuid("invalidInput"),
  content: z
    .string()
    .trim()
    .min(1, "commentRequired")
    .max(2000, "commentTooLong"),
});

export const deleteCommentSchema = z.object({
  commentId: z.string().uuid("invalidInput"),
  taskId: z.string().uuid("invalidInput"),
  projectId: z.string().uuid("invalidInput"),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type DeleteCommentInput = z.infer<typeof deleteCommentSchema>;
