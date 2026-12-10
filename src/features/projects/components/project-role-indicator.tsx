import { Crown, Shield } from "lucide-react";
import type { ProjectRole } from "../schemas";

type ProjectRoleIndicatorProps = {
  role: ProjectRole;
  label: string;
  className?: string;
  iconOnly?: boolean;
};

export default function ProjectRoleIndicator({
  role,
  label,
  className = "",
  iconOnly = false,
}: ProjectRoleIndicatorProps) {
  const Icon = role === "owner" ? Crown : role === "admin" ? Shield : null;

  const colorClass =
    role === "owner"
      ? "text-[#D6A63D]"
      : role === "admin"
        ? "text-[#3B82F6]"
        : "text-[var(--muted)]";

  return (
    <span
      className={`mx-1 inline-flex items-center gap-1.5 font-medium ${colorClass} ${className}`}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
    >
      {Icon && <Icon size={14} strokeWidth={2.2} aria-hidden="true" />}
      {!iconOnly && label}
    </span>
  );
}
