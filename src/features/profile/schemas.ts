import { z } from "zod";

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
});

export const updateAvatarSchema = z.object({
  avatarUrl: z.string().url("invalidAvatarUrl"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;
