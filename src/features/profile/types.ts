export type ExternalLink = {
  url: string;
};

export type MyProfileSettings = {
  id: string;
  username: string;
  username_changed_at: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  contact_email: string | null;
  phone: string | null;
  external_links: ExternalLink[];
};

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  contact_email: string | null;
  phone: string | null;
  external_links: ExternalLink[] | null;
  created_at: string;
  updated_at: string;
};

export type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export type PublicMemberProject = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export type PublicMemberProfile = {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  contact_email: string | null;
  phone: string | null;
  external_links: ExternalLink[];
  projects: PublicMemberProject[];
};
