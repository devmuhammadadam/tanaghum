"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "@/i18n/navigation";
import { useLocale } from "next-intl";

type NavigationLoadingContextValue = {
  startNavigation: () => void;
};

const NavigationLoadingContext =
  createContext<NavigationLoadingContextValue | null>(null);

type NavigationLoadingProviderProps = {
  children: ReactNode;
};

export function NavigationLoadingProvider({
  children,
}: NavigationLoadingProviderProps) {
  const pathname = usePathname();
  const locale = useLocale();
  const [isNavigating, setIsNavigating] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousPathnameRef = useRef({ pathname, locale });

  const clearNavigation = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    setIsNavigating(false);
  }, []);

  const startNavigation = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    setIsNavigating(true);

    timeoutRef.current = setTimeout(() => {
      setIsNavigating(false);
      timeoutRef.current = null;
    }, 10_000);
  }, []);

  useEffect(() => {
    const previous = previousPathnameRef.current;

    if (previous.pathname !== pathname || previous.locale !== locale) {
      previousPathnameRef.current = { pathname, locale };
      clearNavigation();
    }
  }, [pathname, locale, clearNavigation]);

  useEffect(() => {
    function handleInternalLinkClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const anchor = target.closest("a[href]");

      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.relList.contains("external")
      ) {
        return;
      }

      const destination = new URL(anchor.href, window.location.href);

      if (destination.origin !== window.location.origin) {
        return;
      }

      if (
        destination.pathname === window.location.pathname ||
        destination.hash && destination.pathname === window.location.pathname
      ) {
        return;
      }

      startNavigation();
    }

    document.addEventListener("click", handleInternalLinkClick, true);

    return () => {
      document.removeEventListener("click", handleInternalLinkClick, true);
    };
  }, [startNavigation]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <NavigationLoadingContext.Provider value={{ startNavigation }}>
      {children}

      {isNavigating && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading page"
          className="fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-primary/15"
        >
          <div className="h-full w-1/3 animate-navigation-progress rounded-full bg-primary" />
          <span className="sr-only">Loading page</span>
        </div>
      )}
    </NavigationLoadingContext.Provider>
  );
}

export function useNavigationLoading() {
  const context = useContext(NavigationLoadingContext);

  if (!context) {
    throw new Error(
      "useNavigationLoading must be used within NavigationLoadingProvider",
    );
  }

  return context;
}
