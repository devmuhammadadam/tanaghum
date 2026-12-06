"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Script from "next/script";

declare global {
  interface Window {
    eruda?: {
      init: () => void;
      destroy?: () => void;
    };
  }
}

export function ErudaDebugger() {
  const searchParams = useSearchParams();
  const enabled = searchParams.get("debug") === "true";

  useEffect(() => {
    if (!enabled) return;

    const initEruda = () => {
      window.eruda?.init();
    };

    if (window.eruda) {
      initEruda();
    }

    return () => {
      window.eruda?.destroy?.();
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <Script
      src="https://cdn.jsdelivr.net/npm/eruda"
      strategy="afterInteractive"
      onLoad={() => {
        if (enabled) window.eruda?.init();
      }}
    />
  );
}
