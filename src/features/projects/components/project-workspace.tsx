"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import LeaveProjectDialog from "./leave-project-dialog";
import { Link } from "@/i18n/navigation";

type ProjectWorkspaceProps = {
  projectId: string;
  projectName: string;
  overviewContent: ReactNode;
  tasksContent: ReactNode;
  membersContent: ReactNode;
  requestsContent?: ReactNode;
  pendingJoinRequestsCount?: number;
  canManageJoinRequests?: boolean;
  settingsContent?: ReactNode;
  canManageSettings?: boolean;
  canLeaveProject?: boolean;
};

export default function ProjectWorkspace({
  projectId,
  projectName,
  overviewContent,
  tasksContent,
  membersContent,
  requestsContent,
  pendingJoinRequestsCount = 0,
  canManageJoinRequests = false,
  settingsContent,
  canManageSettings = false,
  canLeaveProject = false,
}: ProjectWorkspaceProps) {
  const t = useTranslations("projects.details");
  const searchParams = useSearchParams();

  const requestedSection = searchParams.get("section");

  const [activeSection, setActiveSection] = useState<
    "overview" | "tasks" | "members" | "requests" | "settings"
  >(
    requestedSection === "members"
      ? "members"
      : canManageJoinRequests && requestedSection === "requests"
        ? "requests"
        : "tasks",
  );

  useEffect(() => {
    if (requestedSection === "members") {
      setActiveSection("members");
    } else if (requestedSection === "requests" && canManageJoinRequests) {
      setActiveSection("requests");
    }
  }, [requestedSection, canManageJoinRequests]);

  const isMobile = useSyncExternalStore(
    (callback) => {
      const mediaQuery = window.matchMedia("(max-width: 639px)");
      mediaQuery.addEventListener("change", callback);
      return () => mediaQuery.removeEventListener("change", callback);
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );

  const [manualCollapsed, setManualCollapsed] = useState<boolean | null>(null);
  const isCollapsed = manualCollapsed ?? isMobile;

  return (
    <div className="flex min-h-[calc(100dvh-5.5rem)] w-full min-w-0 items-stretch gap-0 sm:min-h-[calc(100dvh-6rem)]">
      <aside
        aria-label={t("workspaceNavigation")}
        className={`sticky top-[calc(5.5rem+1px)] flex h-[calc(100dvh-5.5rem-1px)] shrink-0 flex-col gap-3 self-start rounded-e-2xl border border-s-[var(--border)] border-y-[var(--border)] border-e-[var(--border)] bg-[var(--surface)] p-2 transition-[width] duration-200 sm:top-[calc(6rem+1px)] sm:h-[calc(100dvh-6rem-1px)] ${
          isCollapsed ? "w-14" : "w-32 sm:w-48 lg:w-52"
        }`}
      >
        <button
          type="button"
          onClick={() => setManualCollapsed(!isCollapsed)}
          aria-label={t(isCollapsed ? "expandSidebar" : "collapseSidebar")}
          title={t(isCollapsed ? "expandSidebar" : "collapseSidebar")}
          className="flex h-10 w-full items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary-soft-foreground)]"
        >
          {isCollapsed ? (
            <PanelLeftOpen size={19} />
          ) : (
            <PanelLeftClose size={19} />
          )}
        </button>

        <Link
          href="/dashboard"
          aria-label={t("backToDashboard")}
          title={t("backToDashboard")}
          className={`flex w-full rounded-xl font-medium text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary-soft-foreground)] ${
            isCollapsed
              ? "h-10 items-center justify-center px-2"
              : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
          }`}
        >
          <LayoutDashboard size={isCollapsed ? 17 : 19} className="shrink-0" />
          {!isCollapsed && (
            <span
              className={`min-w-0 max-w-full whitespace-normal break-words ${"text-center sm:text-start"}`}
            >
              {t("backToDashboard")}
            </span>
          )}
        </Link>

        <div className="h-px bg-[var(--border)]" />

        <nav className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setActiveSection("overview")}
            aria-pressed={activeSection === "overview"}
            title={t("workspaceOverview")}
            className={`flex w-full rounded-xl font-medium transition ${
              isCollapsed
                ? "h-10 items-center justify-center px-2"
                : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
            } ${
              activeSection === "overview"
                ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <FolderKanban size={isCollapsed ? 17 : 19} className="shrink-0" />
            {!isCollapsed && (
              <span
                className={`min-w-0 max-w-full whitespace-normal break-words ${"text-center sm:text-start"}`}
              >
                {t("workspaceOverview")}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("tasks")}
            aria-pressed={activeSection === "tasks"}
            title={t("workspaceTasks")}
            className={`flex w-full rounded-xl font-medium transition ${
              isCollapsed
                ? "h-10 items-center justify-center px-2"
                : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
            } ${
              activeSection === "tasks"
                ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <ListTodo size={isCollapsed ? 17 : 19} className="shrink-0" />
            {!isCollapsed && (
              <span
                className={`min-w-0 max-w-full whitespace-normal break-words ${"text-center sm:text-start"}`}
              >
                {t("workspaceTasks")}
              </span>
            )}
          </button>

          {canManageJoinRequests && (
            <button
              type="button"
              onClick={() => setActiveSection("requests")}
              aria-pressed={activeSection === "requests"}
              title={t("workspaceRequests")}
              className={`flex w-full rounded-xl font-medium transition ${
                isCollapsed
                  ? "h-10 items-center justify-center px-2"
                  : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
              } ${
                activeSection === "requests"
                  ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                  : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              <UserPlus size={isCollapsed ? 17 : 19} className="shrink-0" />
              {!isCollapsed && (
                <span className="flex min-w-0 flex-1 items-center justify-center gap-1.5 sm:justify-start">
                  <span className="whitespace-normal break-words">
                    {t("workspaceRequests")}
                  </span>
                  {pendingJoinRequestsCount > 0 && (
                    <span className="rounded-full bg-[var(--primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {pendingJoinRequestsCount}
                    </span>
                  )}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSection("members")}
            aria-pressed={activeSection === "members"}
            title={t("workspaceMembers")}
            className={`flex w-full rounded-xl font-medium transition ${
              isCollapsed
                ? "h-10 items-center justify-center px-2"
                : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
            } ${
              activeSection === "members"
                ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <Users size={isCollapsed ? 17 : 19} className="shrink-0" />
            {!isCollapsed && (
              <span
                className={`min-w-0 max-w-full whitespace-normal break-words ${"text-center sm:text-start"}`}
              >
                {t("workspaceMembers")}
              </span>
            )}
          </button>

          {(canManageSettings || canLeaveProject) && (
            <>
              {canManageSettings && (
                <button
                  type="button"
                  onClick={() => setActiveSection("settings")}
                  aria-pressed={activeSection === "settings"}
                  title={t("workspaceSettings")}
                  className={`flex w-full rounded-xl font-medium transition ${
                    isCollapsed
                      ? "h-10 items-center justify-center px-2"
                      : "min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-xs leading-tight sm:min-h-11 sm:flex-row sm:justify-start sm:gap-3 sm:px-2 sm:py-0 sm:text-sm"
                  } ${
                    activeSection === "settings"
                      ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                      : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <Settings size={isCollapsed ? 17 : 19} className="shrink-0" />
                  {!isCollapsed && (
                    <span
                      className={`min-w-0 max-w-full whitespace-normal break-words ${"text-center sm:text-start"}`}
                    >
                      {t("workspaceSettings")}
                    </span>
                  )}
                </button>
              )}

              <div className="my-2 h-px bg-[var(--border)]" />

              {canLeaveProject && (
                <div className={isCollapsed ? "flex justify-center" : ""}>
                  <LeaveProjectDialog
                    projectId={projectId}
                    isCollapsed={isCollapsed}
                    isOwner={canManageSettings}
                  />
                </div>
              )}
            </>
          )}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        {activeSection !== "overview" && (
          <div className="mx-auto mb-6 flex w-full max-w-5xl items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
              <FolderKanban size={20} />
            </div>

            <div className="min-w-0">
              <p className="text-xs text-[var(--muted)]">
                {t("currentProject")}
              </p>
              <p className="truncate text-sm font-bold sm:text-base">
                {projectName}
              </p>
            </div>
          </div>
        )}

        <div
          hidden={activeSection !== "overview"}
          className="mx-auto w-full max-w-5xl"
        >
          {overviewContent}
        </div>

        <div
          hidden={activeSection !== "tasks"}
          className="mx-auto w-full max-w-5xl"
        >
          {tasksContent}
        </div>

        <div
          hidden={activeSection !== "members"}
          className="mx-auto w-full max-w-5xl"
        >
          {membersContent}
        </div>

        {canManageJoinRequests && (
          <div
            hidden={activeSection !== "requests"}
            className="mx-auto w-full max-w-5xl"
          >
            {requestsContent}
          </div>
        )}

        {canManageSettings && (
          <div
            hidden={activeSection !== "settings"}
            className="mx-auto w-full max-w-5xl"
          >
            {settingsContent}
          </div>
        )}
      </div>
    </div>
  );
}
