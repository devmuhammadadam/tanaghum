export type TaskComment = {
  id: string;
  task_id: string;
  user_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
    isFormerMember: boolean;
  } | null;
};
