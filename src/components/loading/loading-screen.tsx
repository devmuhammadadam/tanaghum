import Image from "next/image";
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
        fullScreen ? "fixed inset-0 z-[100] min-h-dvh w-full bg-[var(--background)]" : "min-h-[320px]"
      }`}
    >
      <div className="flex flex-col items-center gap-3">
        <Image
          src="/images/logo.webp"
          alt=""
          width={56}
          height={56}
          priority
          aria-hidden="true"
          className="size-12 sm:size-14 object-contain"
        />
        <LoadingIndicator
          label={message}
          size="sm"
          className="text-sm text-muted-foreground"
        />
      </div>
    </main>
  );
}
