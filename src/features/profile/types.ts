export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
};
