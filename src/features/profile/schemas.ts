import { z } from "zod";

const externalLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .url("invalidExternalLink")
    .refine(
      (value) => {
        try {
          const protocol = new URL(value).protocol;
          return protocol === "http:" || protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "invalidExternalLinkProtocol" },
    ),
});


export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "usernameTooShort")
  .max(20, "usernameTooLong")
  .regex(
    /^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/,
    "usernameInvalidFormat",
  );

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),

  bio: z
    .string()
    .trim()
    .max(500, "bioTooLong")
    .nullable()
    .optional(),

  contactEmail: z
    .string()
    .trim()
    .email("invalidContactEmail")
    .max(254, "contactEmailTooLong")
    .or(z.literal(""))
    .nullable()
    .optional(),

  phone: z
    .string()
    .trim()
    .max(30, "phoneTooLong")
    .nullable()
    .optional(),

  externalLinks: z
    .array(externalLinkSchema)
    .max(10, "tooManyExternalLinks")
    .optional(),
});

export const updateAvatarSchema = z.object({
  avatarUrl: z.string().url("invalidAvatarUrl"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;
