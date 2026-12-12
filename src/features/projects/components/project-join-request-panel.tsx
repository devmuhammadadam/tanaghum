"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, Clock3, XCircle } from "lucide-react";

import { LoadingIndicator } from "@/components/loading";
import {
  submitProjectJoinRequestAction,
  cancelProjectJoinRequestAction,
  type MemberActionResult,
} from "../actions";

type JoinRequestStatus = "pending" | "rejected" | "none";

type Props = {
  projectId: string;
  status: JoinRequestStatus | null;
  hasAccess: boolean;
  locale: string;
};

export default function ProjectJoinRequestPanel({
  projectId,
  status: initialStatus,
  hasAccess,
  locale,
}: Props) {
  const t = useTranslations("publicProject");
  const router = useRouter();

  const [status, setStatus] = useState(initialStatus);
  const [feedback, setFeedback] = useState<MemberActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function runAction(
    action: () => Promise<MemberActionResult>,
    successStatus: JoinRequestStatus,
  ) {
    if (isPending) return;

    setFeedback(null);

    startTransition(async () => {
      const result = await action();
      setFeedback(result);

      if (result.status === "success") {
        setStatus(successStatus);
        router.refresh();
      }
    });
  }

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
          <UserPlus size={21} />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">{t("joinTitle")}</h2>
          <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
            {t("joinDescription")}
          </p>

          <div className="mt-5">
            {!hasAccess && status === null ? (
              <Link
                href={`/${locale}/login`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {t("loginToJoin")}
              </Link>
            ) : hasAccess ? (
              <Link
                href={`/${locale}/dashboard/projects/${projectId}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                {t("openProject")}
              </Link>
            ) : status === "none" ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  runAction(
                    () => submitProjectJoinRequestAction(projectId),
                    "pending",
                  )
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <LoadingIndicator />
                ) : (
                  <UserPlus size={17} />
                )}
                {t("sendJoinRequest")}
              </button>
            ) : status === "pending" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--primary-soft-foreground)]">
                  <Clock3 size={18} />
                  {t("joinRequestPending")}
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    runAction(
                      () => cancelProjectJoinRequestAction(projectId),
                      "none",
                    )
                  }
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? <LoadingIndicator /> : t("cancelJoinRequest")}
                </button>
              </div>
            ) : status === "rejected" ? (
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
                <XCircle size={18} />
                {t("joinRequestRejected")}
              </div>
            ) : null}
          </div>

          {feedback && (
            <p
              role="status"
              aria-live="polite"
              className={`mt-4 text-sm ${
                feedback.status === "success"
                  ? "text-green-600"
                  : "text-red-500"
              }`}
            >
              {t(feedback.message as never)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
