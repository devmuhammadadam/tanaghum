"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Clock3, UserRound, X } from "lucide-react";

import UserIdentity from "@/components/user-identity";
import { createClient } from "@/lib/supabase/client";
import { LoadingIndicator } from "@/components/loading";
import {
  acceptProjectJoinRequestAction,
  rejectProjectJoinRequestAction,
  type MemberActionResult,
} from "../actions";

export type ProjectJoinRequest = {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  username: string | null;
  requested_at: string;
};

type Props = {
  projectId: string;
  requests: ProjectJoinRequest[];
  locale: string;
};

export default function ProjectJoinRequestsManager({
  projectId,
  requests,
  locale,
}: Props) {
  const t = useTranslations("projects.details");
  const tl = useTranslations("loading");
  const router = useRouter();

  const [isPending, startTransition] = useTransition();
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MemberActionResult | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`project-join-requests:${projectId}`, {
        config: { private: true },
      })
      .on(
        "broadcast",
        { event: "join_requests_changed" },
        () => {
          router.refresh();
        },
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Project join requests realtime error:", error);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId, router]);

  function handleAction(requestId: string, action: "accept" | "reject") {
    if (isPending) return;

    setFeedback(null);
    setActiveRequestId(requestId);

    startTransition(async () => {
      const result =
        action === "accept"
          ? await acceptProjectJoinRequestAction(projectId, requestId)
          : await rejectProjectJoinRequestAction(projectId, requestId);

      setFeedback(result);
      setActiveRequestId(null);

      if (result.status === "success") {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            feedback.status === "success"
              ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
              : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--muted)]"
          }`}
        >
          {t(feedback.message)}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
          <UserRound size={28} className="mx-auto text-[var(--muted)]" />
          <p className="mt-3 font-semibold">{t("noJoinRequests")}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("noJoinRequestsDescription")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => {
            const isActive = activeRequestId === request.id;

            return (
              <article
                key={request.id}
                className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
              >
                <div className="min-w-0">
                  <UserIdentity
                    userId={request.user_id}
                    name={request.full_name?.trim() || t("unknownMember")}
                    avatarUrl={request.avatar_url}
                    username={request.username}
                    size="md"
                  />
                </div>

                <p className="flex min-w-0 flex-wrap items-start gap-1.5 text-xs leading-relaxed text-[var(--muted)]">
                  <Clock3 size={13} className="mt-0.5 shrink-0" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {t("joinRequestDate", {
                      date: new Intl.DateTimeFormat(
                        locale === "ar" ? "ar-EG" : "en",
                        {
                          dateStyle: "medium",
                          timeStyle: "short",
                        },
                      ).format(new Date(request.requested_at)),
                    })}
                  </span>
                </p>

                <div className="flex min-w-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleAction(request.id, "accept")}
                    disabled={isPending}
                    className="primary-button min-w-0 flex-1 justify-center whitespace-normal text-center"
                  >
                    {isActive && isPending ? (
                      <LoadingIndicator label={tl("updating")} size="sm" />
                    ) : (
                      <>
                        <Check size={16} className="shrink-0" />
                        {t("acceptJoinRequest")}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAction(request.id, "reject")}
                    disabled={isPending}
                    className="secondary-button min-w-0 flex-1 justify-center whitespace-normal text-center"
                  >
                    <X size={16} className="shrink-0" />
                    {t("rejectJoinRequest")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
