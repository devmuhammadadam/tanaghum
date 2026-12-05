import { LoadingIndicator } from "./loading-indicator";

type LoadingScreenProps = {
  message: string;
  fullScreen?: boolean;
};

export function LoadingScreen({
  message,
  fullScreen = false,
}: LoadingScreenProps) {
  return (
    <main
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-6 ${
        fullScreen ? "min-h-[70vh]" : "min-h-[320px]"
      }`}
    >
      <div className="loading-orbit" aria-hidden="true">
        <div className="loading-orbit__core">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <p className="text-lg font-semibold tracking-tight text-foreground">
          Tanaghum
        </p>
        <LoadingIndicator label={message} size="sm" className="text-sm text-muted-foreground" />
      </div>
    </main>
  );
}
