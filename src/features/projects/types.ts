export type ProjectVisibility = "public" | "private";

export type ProjectRole = "owner" | "admin" | "member";

export type Project = {
  id: string;
  name: string;
  description: string | null;
  visibility: ProjectVisibility;
  created_at: string;
  updated_at: string;
  role: ProjectRole;
};
