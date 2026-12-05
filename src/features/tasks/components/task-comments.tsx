"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessageSquare, Pencil, Send, Trash2, X } from "lucide-react";
import { LoadingIndicator } from "@/components/loading";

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
  currentRole: ProjectRole | null;
};

export default function TaskComments({
  projectId,
  taskId,
  comments,
  currentUserId,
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

  const isManager = currentRole === "owner" || currentRole === "admin";

  function runAction(action: () => Promise<CommentActionResult>) {
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await action();
        setFeedback(result);

        if (result.status === "success") {
          setContent("");
          setEditingId(null);
          setEditingContent("");
          router.refresh();
        }
      } catch {
        setFeedback({
          status: "error",
          message: "commentOperationFailed",
        });
      }
    });
  }

  function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!content.trim()) return;

    runAction(() =>
      createCommentAction({
        projectId,
        taskId,
        content,
      }),
    );
  }

  function saveEdit(comment: TaskComment) {
    if (!editingContent.trim()) return;

    runAction(() =>
      updateCommentAction({
        projectId,
        taskId,
        commentId: comment.id,
        content: editingContent,
      }),
    );
  }

  function removeComment(comment: TaskComment) {
    if (!window.confirm(t("comments.confirmDelete"))) return;

    runAction(() =>
      deleteCommentAction({
        projectId,
        taskId,
        commentId: comment.id,
      }),
    );
  }

  return (
    <section className="mt-4 border-t border-[var(--border)] pt-3">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
        <MessageSquare size={15} />
        <span>{t("comments.title")}</span>
        <span className="rounded-full bg-[var(--surface-secondary)] px-2 py-0.5">
          {comments.length}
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

      {comments.length > 0 ? (
        <div className="mb-3 space-y-3">
          {comments.map((comment) => {
            const isAuthor = comment.user_id === currentUserId;
            const canEdit = isAuthor && Boolean(currentRole);
            const canDelete = Boolean(currentRole) && (isAuthor || isManager);
            const isEditing = editingId === comment.id;

            return (
              <article
                key={comment.id}
                className="rounded-lg bg-[var(--surface-secondary)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {comment.author?.full_name || t("unknownMember")}
                    </p>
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
                          disabled={isPending}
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
                          disabled={isPending}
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
                      onChange={(event) => setEditingContent(event.target.value)}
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
