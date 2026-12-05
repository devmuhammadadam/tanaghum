import { LoaderCircle } from "lucide-react";

type LoadingIndicatorProps = {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function LoadingIndicator({
  label,
  size = "md",
  className = "",
}: LoadingIndicatorProps) {
  const sizes = {
    sm: "size-4",
    md: "size-5",
    lg: "size-8",
  };

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2 ${className}`}
    >
      <LoaderCircle
        aria-hidden="true"
        className={`animate-loading-spin text-primary ${sizes[size]}`}
      />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}
