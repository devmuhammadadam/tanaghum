import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  description: z.string().trim().max(1000, "descriptionTooLong").optional(),
  visibility: z.enum(["public", "private"]),
});

export const updateProjectSchema = createProjectSchema.extend({
  projectId: z.string().uuid("invalidInput"),
});

export const findProjectInviteCandidateSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  email: z.string().trim().email("invalidEmail").max(254, "invalidEmail"),
});

export const addProjectMemberSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  userId: z.string().uuid("invalidInput"),
  role: z.enum(["admin", "member"]),
});

export const projectMemberSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  userId: z.string().uuid("invalidInput"),
});

export const projectJoinRequestSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
});

export const projectJoinRequestIdSchema = z.object({
  projectId: z.string().uuid("invalidInput"),
  requestId: z.string().uuid("invalidInput"),
});

export const updateProjectMemberRoleSchema = projectMemberSchema.extend({
  role: z.enum(["owner", "admin", "member"]),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export type ProjectRole = "owner" | "admin" | "member";

export type ProjectMemberCandidate = {
  user_id: string;
  email: string;
  full_name: string | null;
};
