"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { LoadingIndicator } from "@/components/loading";
import { useRouter } from "next/navigation";
import {
  Search,
  UserPlus,
  UserRound,
  Shield,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import {
  addProjectMemberAction,
  findProjectInviteCandidateAction,
  removeProjectMemberAction,
  updateProjectMemberRoleAction,
  type MemberActionResult,
} from "../actions";
import type { ProjectMemberCandidate, ProjectRole } from "../schemas";

type Member = {
  user_id: string;
  role: ProjectRole;
  created_at: string;
  profile: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

type Props = {
  projectId: string;
  currentRole: ProjectRole | null;
  members: Member[];
};

export default function ProjectMembersManager({
  projectId,
  currentRole,
  members,
}: Props) {
  const t = useTranslations("projects.details");
  const tl = useTranslations("loading");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [email, setEmail] = useState("");
  const [candidate, setCandidate] = useState<ProjectMemberCandidate | null>(
    null,
  );
  const [selectedRole, setSelectedRole] = useState<"admin" | "member">(
    "member",
  );
  const [feedback, setFeedback] = useState<MemberActionResult | null>(null);
  const [ownershipTransferTarget, setOwnershipTransferTarget] =
    useState<Member | null>(null);
  const [memberRemovalTarget, setMemberRemovalTarget] =
    useState<Member | null>(null);

  const canManage = currentRole === "owner" || currentRole === "admin";
  const isOwner = currentRole === "owner";

  const sortedMembers = [...members].sort((a, b) => {
    const rolePriority: Record<ProjectRole, number> = {
      owner: 0,
      admin: 1,
      member: 2,
    };

    const roleDifference = rolePriority[a.role] - rolePriority[b.role];

    if (roleDifference !== 0) {
      return roleDifference;
    }

    return (
      new Date(a.created_at).getTime() -
      new Date(b.created_at).getTime()
    );
  });

  function runAction(action: () => Promise<MemberActionResult>) {
    setFeedback(null);

    startTransition(async () => {
      const result = await action();
      setFeedback(result);

      if (result.status === "success") {
        if (result.message === "memberAdded") {
          setCandidate(null);
          setEmail("");
        }
        router.refresh();
      }
    });
  }

  function searchCandidate() {
    setFeedback(null);
    setCandidate(null);

    startTransition(async () => {
      const result = await findProjectInviteCandidateAction(projectId, email);

      setFeedback(result);

      if (result.status === "success" && result.candidate) {
        setCandidate(result.candidate);
      }
    });
  }

  function addCandidate() {
    if (!candidate) return;
    runAction(() =>
      addProjectMemberAction(projectId, candidate.user_id, selectedRole),
    );
  }

  function removeMember(member: Member) {
    setMemberRemovalTarget(member);
  }

  function confirmMemberRemoval() {
    if (!memberRemovalTarget || isPending) return;

    const target = memberRemovalTarget;

    setFeedback(null);

    startTransition(async () => {
      const result = await removeProjectMemberAction(
        projectId,
        target.user_id,
      );

      setFeedback(result);

      if (result.status === "success") {
        setMemberRemovalTarget(null);
        router.refresh();
      }
    });
  }

  function changeRole(member: Member, role: ProjectRole) {
    if (role === "owner") {
      setOwnershipTransferTarget(member);
      return;
    }

    runAction(() =>
      updateProjectMemberRoleAction(projectId, member.user_id, role),
    );
  }

  function confirmOwnershipTransfer() {
    if (!ownershipTransferTarget) return;

    const target = ownershipTransferTarget;
    setOwnershipTransferTarget(null);

    runAction(() =>
      updateProjectMemberRoleAction(projectId, target.user_id, "owner"),
    );
  }

  return (
    <div className="space-y-5">
      {canManage ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <UserPlus size={19} />
            </div>
            <div>
              <h3 className="font-semibold">{t("addMemberTitle")}</h3>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("addMemberDescription")}
              </p>
            </div>
          </div>

          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              setCandidate(null);
              searchCandidate();
            }}
          >
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("emailPlaceholder")}
              required
              maxLength={254}
              disabled={isPending}
              className="form-input min-w-0 flex-1"
            />

            <button
              type="submit"
              disabled={isPending || !email.trim()}
              className="secondary-button shrink-0"
            >
              {isPending ? (
                <LoadingIndicator label={tl("updating")} size="sm" />
              ) : (
                <>
                  <Search size={17} />
                  {t("searchMember")}
                </>
              )}
            </button>
          </form>

          {candidate && (
            <div className="mt-4 flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {candidate.full_name || t("unknownMember")}
                </p>
                <p className="mt-1 truncate text-sm text-[var(--muted)]">
                  {candidate.email}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedRole}
                  onChange={(event) =>
                    setSelectedRole(event.target.value as "admin" | "member")
                  }
                  disabled={isPending || !isOwner}
                  className="form-input min-w-28"
                  aria-label={t("memberRoleLabel")}
                >
                  {isOwner && <option value="admin">{t("roles.admin")}</option>}
                  <option value="member">{t("roles.member")}</option>
                </select>

                <button
                  type="button"
                  onClick={addCandidate}
                  disabled={isPending}
                  className="primary-button"
                >
                  {isPending ? (
                    <LoadingIndicator label={tl("creating")} size="sm" />
                  ) : (
                    <>
                      <UserPlus size={17} />
                      {t("addMember")}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {feedback && (
        <p
          role={feedback.status === "error" ? "alert" : "status"}
          className={`rounded-xl px-4 py-3 text-sm ${
            feedback.status === "error"
              ? "border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
              : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {t.has(feedback.message)
            ? t(feedback.message)
            : t("memberOperationFailed")}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <ul className="divide-y divide-[var(--border)]">
          {sortedMembers.map((member) => {
            const isTargetOwner = member.role === "owner";
            const canEditTarget = isOwner && !isTargetOwner;
            const canRemoveTarget =
              !isTargetOwner &&
              (isOwner ||
                (currentRole === "admin" && member.role === "member"));

            const displayName = member.profile?.full_name || t("unknownMember");

            return (
              <li
                key={member.user_id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {member.profile?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.profile.avatar_url}
                      alt=""
                      className="size-11 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                      <UserRound size={20} />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {displayName}
                    </p>
                    <p
                      className={`mt-1 flex items-center gap-1 text-xs font-medium ${
                        member.role === "owner"
                          ? "text-[var(--primary)]"
                          : member.role === "admin"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-[var(--muted)]"
                      }`}
                    >
                      {member.role === "owner" && <Shield size={13} />}
                      {member.role === "admin" && <ShieldCheck size={13} />}
                      {t(`roles.${member.role}`)}
                    </p>
                  </div>
                </div>

                {(canEditTarget || canRemoveTarget) && (
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {canEditTarget && (
                      <select
                        value={member.role}
                        onChange={(event) =>
                          changeRole(
                            member,
                            event.target.value as ProjectRole,
                          )
                        }
                        disabled={isPending}
                        className="form-input min-w-28"
                        aria-label={t("changeRoleFor", { name: displayName })}
                      >
                        <option value="admin">{t("roles.admin")}</option>
                        <option value="member">{t("roles.member")}</option>
                        {isOwner && (
                          <option value="owner">{t("roles.owner")}</option>
                        )}
                      </select>
                    )}

                    {canRemoveTarget && (
                      <button
                        type="button"
                        onClick={() => removeMember(member)}
                        disabled={isPending}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 px-3 py-2 text-sm text-red-600 transition hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                      >
                        {isPending ? (
                          <LoadingIndicator label={tl("deleting")} size="sm" />
                        ) : (
                          <>
                            <Trash2 size={16} />
                            {t("removeMember")}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {memberRemovalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isPending) {
              setMemberRemovalTarget(null);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="member-removal-title"
            aria-describedby="member-removal-description"
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400">
              <Trash2 size={24} />
            </div>

            <h2
              id="member-removal-title"
              className="text-lg font-bold"
            >
              {t("confirmRemoveMemberTitle")}
            </h2>

            <p
              id="member-removal-description"
              className="mt-3 text-sm leading-7 text-[var(--muted)]"
            >
              {t("confirmRemove", {
                name:
                  memberRemovalTarget.profile?.full_name ||
                  t("unknownMember"),
              })}
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setMemberRemovalTarget(null)}
                disabled={isPending}
                className="secondary-button justify-center"
              >
                {t("cancelRemoveMember")}
              </button>

              <button
                type="button"
                onClick={confirmMemberRemoval}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <LoadingIndicator label={tl("updating")} size="sm" />
                ) : (
                  t("confirmRemoveMemberButton")
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {ownershipTransferTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isPending) {
              setOwnershipTransferTarget(null);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ownership-transfer-title"
            aria-describedby="ownership-transfer-description"
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Shield size={24} />
            </div>

            <h2
              id="ownership-transfer-title"
              className="text-lg font-bold"
            >
              {t("confirmTransferOwnershipTitle")}
            </h2>

            <p
              id="ownership-transfer-description"
              className="mt-3 text-sm leading-7 text-[var(--muted)]"
            >
              {t("confirmTransferOwnership", {
                name:
                  ownershipTransferTarget.profile?.full_name ||
                  t("unknownMember"),
              })}
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setOwnershipTransferTarget(null)}
                disabled={isPending}
                className="secondary-button justify-center"
              >
                {t("cancelOwnershipTransfer")}
              </button>

              <button
                type="button"
                onClick={confirmOwnershipTransfer}
                disabled={isPending}
                className="primary-button justify-center"
              >
                {isPending ? (
                  <LoadingIndicator label={tl("updating")} size="sm" />
                ) : (
                  t("confirmOwnershipTransferButton")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
