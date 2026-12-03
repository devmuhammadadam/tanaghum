import { z } from "zod";

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "nameRequired")
    .max(100, "nameTooLong"),

  description: z
    .string()
    .trim()
    .max(1000, "descriptionTooLong")
    .optional(),

  visibility: z.enum(["public", "private"]),
});

export type CreateProjectInput = z.infer<
  typeof createProjectSchema
>;
