"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import LeaveProjectDialog from "./leave-project-dialog";
import { Link } from "@/i18n/navigation";

type ProjectWorkspaceProps = {
  projectId: string;
  overviewContent: ReactNode;
  tasksContent: ReactNode;
  membersContent: ReactNode;
  settingsContent?: ReactNode;
  canManageSettings?: boolean;
  canLeaveProject?: boolean;
};

export default function ProjectWorkspace({
  projectId,
  overviewContent,
  tasksContent,
  membersContent,
  settingsContent,
  canManageSettings = false,
  canLeaveProject = false,
}: ProjectWorkspaceProps) {
  const t = useTranslations("projects.details");

  const [activeSection, setActiveSection] = useState<
    "overview" | "tasks" | "members" | "settings"
  >("tasks");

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
          className="flex h-10 w-full items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary)]"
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
          className={`flex h-10 w-full items-center gap-3 rounded-xl px-2 text-sm font-medium text-[var(--muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--primary)] ${
            isCollapsed ? "justify-center" : "justify-start"
          }`}
        >
          <LayoutDashboard size={19} className="shrink-0" />
          {!isCollapsed && (
            <span className="truncate">{t("backToDashboard")}</span>
          )}
        </Link>

        <div className="h-px bg-[var(--border)]" />

        <nav className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setActiveSection("overview")}
            aria-pressed={activeSection === "overview"}
            title={t("workspaceOverview")}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-sm font-medium transition ${
              activeSection === "overview"
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            } ${isCollapsed ? "justify-center" : "justify-start"}`}
          >
            <FolderKanban size={19} className="shrink-0" />
            {!isCollapsed && (
              <span className="truncate">{t("workspaceOverview")}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("tasks")}
            aria-pressed={activeSection === "tasks"}
            title={t("workspaceTasks")}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-sm font-medium transition ${
              activeSection === "tasks"
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            } ${isCollapsed ? "justify-center" : "justify-start"}`}
          >
            <ListTodo size={19} className="shrink-0" />
            {!isCollapsed && (
              <span className="truncate">{t("workspaceTasks")}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("members")}
            aria-pressed={activeSection === "members"}
            title={t("workspaceMembers")}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-sm font-medium transition ${
              activeSection === "members"
                ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
            } ${isCollapsed ? "justify-center" : "justify-start"}`}
          >
            <Users size={19} className="shrink-0" />
            {!isCollapsed && (
              <span className="truncate">{t("workspaceMembers")}</span>
            )}
          </button>

          {(canManageSettings || canLeaveProject) && (
            <>
              <div className="my-2 h-px bg-[var(--border)]" />

              {canManageSettings && (
                <button
                  type="button"
                  onClick={() => setActiveSection("settings")}
                  aria-pressed={activeSection === "settings"}
                  title={t("workspaceSettings")}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-sm font-medium transition ${
                    activeSection === "settings"
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
                  } ${isCollapsed ? "justify-center" : "justify-start"}`}
                >
                  <Settings size={19} className="shrink-0" />
                  {!isCollapsed && (
                    <span className="truncate">{t("workspaceSettings")}</span>
                  )}
                </button>
              )}

              {canLeaveProject && (
                <div className={isCollapsed ? "flex justify-center" : ""}>
                  <LeaveProjectDialog projectId={projectId} />
                </div>
              )}
            </>
          )}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto w-full max-w-5xl space-y-8"></div>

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
