"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessageSquare, Pencil, Send, Trash2, X } from "lucide-react";
import { LoadingIndicator } from "@/components/loading";
import UserIdentity from "@/components/user-identity";

import {
  createCommentAction,
  deleteCommentAction,
  updateCommentAction,
  type CommentActionResult,
} from "../comment-actions";
import type { TaskComment } from "../comment-types";
import type { ProjectRole } from "@/features/projects/schemas";

type Props = {
  projectId: string;
  taskId: string;
  comments: TaskComment[];
  currentUserId: string | null;
  currentUserProfile: {
    full_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
  currentRole: ProjectRole | null;
};

type OptimisticCommentAction =
  | { type: "create"; comment: TaskComment }
  | { type: "update"; commentId: string; content: string }
  | { type: "delete"; commentId: string };

function optimisticCommentsReducer(
  state: TaskComment[],
  action: OptimisticCommentAction,
): TaskComment[] {
  switch (action.type) {
    case "create":
      return [...state, action.comment];

    case "update":
      return state.map((comment) =>
        comment.id === action.commentId
          ? {
              ...comment,
              content: action.content,
              updated_at: new Date().toISOString(),
            }
          : comment,
      );

    case "delete":
      return state.filter((comment) => comment.id !== action.commentId);

    default:
      return state;
  }
}

export default function TaskComments({
  projectId,
  taskId,
  comments,
  currentUserId,
  currentUserProfile,
  currentRole,
}: Props) {
  const t = useTranslations("tasks");
  const tl = useTranslations("loading");
  const router = useRouter();

  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [feedback, setFeedback] = useState<CommentActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const [optimisticComments, dispatchOptimistic] = useOptimistic(
    comments,
    optimisticCommentsReducer,
  );

  const isManager = currentRole === "owner" || currentRole === "admin";

  function runAction(
    action: () => Promise<CommentActionResult>,
    optimisticAction: OptimisticCommentAction,
    onFailure?: () => void,
  ) {
    setFeedback(null);

    startTransition(async () => {
      dispatchOptimistic(optimisticAction);

      try {
        const result = await action();
        setFeedback(result);

        if (result.status === "success") {
          if (optimisticAction.type === "create") {
            setContent("");
          }

          setEditingId(null);
          setEditingContent("");
          router.refresh();
        } else {
          onFailure?.();
        }
      } catch {
        setFeedback({
          status: "error",
          message: "commentOperationFailed",
        });
        onFailure?.();
      }
    });
  }

  function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedContent = content.trim();

    if (!trimmedContent || !currentUserId || isPending) return;

    const now = new Date().toISOString();

    const optimisticComment: TaskComment = {
      id: `optimistic-${crypto.randomUUID()}`,
      task_id: taskId,
      user_id: currentUserId,
      content: trimmedContent,
      created_at: now,
      updated_at: now,
      author: currentUserProfile
        ? {
            ...currentUserProfile,
            isFormerMember: false,
          }
        : null,
    };

    runAction(
      () =>
        createCommentAction({
          projectId,
          taskId,
          content: trimmedContent,
        }),
      {
        type: "create",
        comment: optimisticComment,
      },
    );
  }

  function saveEdit(comment: TaskComment) {
    const trimmedContent = editingContent.trim();

    if (!trimmedContent || isPending) return;

    const previousEditingContent = editingContent;

    setEditingId(null);
    setEditingContent("");

    runAction(
      () =>
        updateCommentAction({
          projectId,
          taskId,
          commentId: comment.id,
          content: trimmedContent,
        }),
      {
        type: "update",
        commentId: comment.id,
        content: trimmedContent,
      },
      () => {
        setEditingId(comment.id);
        setEditingContent(previousEditingContent);
      },
    );
  }

  function removeComment(comment: TaskComment) {
    const isAuthor = comment.user_id === currentUserId;
    const canDelete = Boolean(currentRole) && (isAuthor || isManager);

    if (isPending || !canDelete) return;

    runAction(
      () =>
        deleteCommentAction({
          projectId,
          taskId,
          commentId: comment.id,
        }),
      {
        type: "delete",
        commentId: comment.id,
      },
    );
  }

  return (
    <section className="mt-4 border-t border-[var(--border)] pt-3">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
        <MessageSquare size={15} />
        <span>{t("comments.title")}</span>
        <span className="rounded-full bg-[var(--surface-secondary)] px-2 py-0.5">
          {optimisticComments.length}
        </span>
      </div>

      {feedback && (
        <p
          role={feedback.status === "error" ? "alert" : "status"}
          className={`mb-3 rounded-lg px-3 py-2 text-xs ${
            feedback.status === "error"
              ? "bg-red-500/10 text-red-600 dark:text-red-400"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {t.has(feedback.message)
            ? t(feedback.message)
            : t("commentOperationFailed")}
        </p>
      )}

      {optimisticComments.length > 0 ? (
        <div className="mb-3 space-y-3">
          {optimisticComments.map((comment) => {
            const isAuthor = comment.user_id === currentUserId;
            const canEdit = isAuthor && Boolean(currentRole);
            const canDelete = Boolean(currentRole) && (isAuthor || isManager);
            const isEditing = editingId === comment.id;
            const isOptimistic = comment.id.startsWith("optimistic-");

            return (
              <article
                key={comment.id}
                className="rounded-lg bg-[var(--surface-secondary)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <UserIdentity
                        userId={comment.user_id}
                        name={
                          comment.author?.full_name ||
                          (isOptimistic ? "..." : t("unknownMember"))
                        }
                        avatarUrl={comment.author?.avatar_url ?? null}
                        username={comment.author?.username ?? null}
                        size="xs"
                      />
                      {comment.author?.isFormerMember && (
                        <span className="shrink-0 text-[10px] font-normal text-[var(--muted)]">
                          ({t("formerMember")})
                        </span>
                      )}
                    </div>
                    <time
                      dateTime={comment.created_at}
                      className="mt-1 block text-[10px] text-[var(--muted)]"
                    >
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(comment.created_at))}
                      {comment.updated_at !== comment.created_at
                        ? ` · ${t("comments.edited")}`
                        : ""}
                    </time>
                  </div>

                  {(canEdit || canDelete) && !isEditing && (
                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setEditingId(comment.id);
                            setEditingContent(comment.content);
                          }}
                          disabled={isPending || isOptimistic}
                          className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--primary)]"
                          aria-label={t("comments.edit")}
                          title={t("comments.edit")}
                        >
                          <Pencil size={13} />
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => removeComment(comment)}
                          disabled={isPending || isOptimistic}
                          className="rounded-md p-1.5 text-red-500 hover:bg-red-500/10"
                          aria-label={t("comments.delete")}
                          title={t("comments.delete")}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={editingContent}
                      onChange={(event) =>
                        setEditingContent(event.target.value)
                      }
                      maxLength={2000}
                      rows={3}
                      disabled={isPending}
                      className="form-input w-full resize-y text-xs"
                      aria-label={t("comments.edit")}
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(comment)}
                        disabled={isPending || !editingContent.trim()}
                        className="primary-button !px-3 !py-2 text-xs"
                      >
                        {isPending ? (
                          <LoadingIndicator label={tl("saving")} size="sm" />
                        ) : (
                          t("comments.save")
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditingContent("");
                        }}
                        disabled={isPending}
                        className="secondary-button !px-3 !py-2 text-xs"
                      >
                        <X size={13} />
                        {t("cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-6">
                    {comment.content}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="mb-3 text-xs text-[var(--muted)]">
          {t("comments.empty")}
        </p>
      )}

      {currentRole && (
        <form onSubmit={submitComment} className="space-y-2">
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={2000}
            rows={2}
            placeholder={t("comments.placeholder")}
            disabled={isPending}
            className="form-input w-full resize-y text-xs"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-[var(--muted)]">
              {content.length}/2000
            </span>

            <button
              type="submit"
              disabled={isPending || !content.trim()}
              className="primary-button !px-3 !py-2 text-xs"
            >
              {isPending ? (
                <LoadingIndicator label={tl("creating")} size="sm" />
              ) : (
                <>
                  <Send size={13} />
                  {t("comments.add")}
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {!currentRole && (
        <p className="text-[10px] text-[var(--muted)]">
          {t("comments.visitorReadOnly")}
        </p>
      )}
    </section>
  );
}
