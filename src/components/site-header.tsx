"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  ChevronDown,
  LayoutGrid,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { AppearanceControls } from "@/components/appearance-controls";
import { signOutAction } from "@/lib/auth/actions";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { GlobalSearch } from "@/features/search/components/global-search";

type SiteHeaderProps = {
  locale: "en" | "ar";
  currentUser: {
    id: string;
    username: string | null;
    fullName: string | null;
    avatarUrl: string | null;
  } | null;
};

export function SiteHeader({ locale, currentUser }: SiteHeaderProps) {
  const t = useTranslations("landing");
  const app = useTranslations("app");
  const dashboard = useTranslations("dashboard");
  const appearance = useTranslations("appearance");
  const profile = useTranslations("profile");

  const pathname = usePathname();
  const isDashboardRoute =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileAccountMenuOpen, setIsMobileAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;

      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
        setIsMobileAccountMenuOpen(false);
      }

      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target)
      ) {
        setIsAccountMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setIsAccountMenuOpen(false);
        setIsMobileAccountMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
    setIsAccountMenuOpen(false);
    setIsMobileAccountMenuOpen(false);
  }, [pathname]);

  const displayName = currentUser?.fullName || appearance("accountFallback");

  const initials =
    currentUser?.fullName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || null;

  const avatar = (
    <span className="inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 text-sm font-bold text-primary sm:size-11">
      {currentUser?.avatarUrl ? (
        <Image
          src={currentUser.avatarUrl}
          alt={displayName}
          width={44}
          height={44}
          unoptimized
          className="size-full object-cover"
        />
      ) : initials ? (
        initials
      ) : (
        <UserRound size={20} aria-hidden="true" />
      )}
    </span>
  );

  const controlClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none";

  const mobileLinkClass =
    "flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none";

  function closeMenu() {
    setIsMenuOpen(false);
    setIsMobileAccountMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 py-2 backdrop-blur-xl sm:py-3">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex min-h-[4.5rem] w-[min(100%-2.5rem,1180px)] flex-wrap items-center justify-between gap-x-3 gap-y-2 max-[600px]:w-[calc(100%-1.25rem)] sm:gap-x-4"
      >
        {/* Logo */}
        <Link
          href="/"
          aria-label={app("name")}
          className="group flex min-w-0 shrink items-center gap-2 rounded-lg text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:gap-3"
        >
          <span
            className="inline-flex size-10 shrink-0 items-center justify-center text-primary transition-transform duration-200 group-hover:scale-[1.06] sm:size-11"
            aria-hidden="true"
          >
            <svg viewBox="0 0 48 48" fill="none" className="size-full">
              <path
                d="M7 23.5 19.2 35.7 41 13.9"
                stroke="currentColor"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M29.5 7.5h6.8a5 5 0 0 1 5 5v6.8"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
              />
            </svg>
          </span>

          <span className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
            {app("name")}
          </span>
        </Link>

        {/* Desktop navigation: Dashboard only */}
        <div className="hidden items-center gap-7 lg:order-2 lg:flex">
          {currentUser && (
            <>
              {!isDashboardRoute && (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  <LayoutGrid size={18} aria-hidden="true" />
                  {t("openDashboard")}
                </Link>
              )}
            </>
          )}
        </div>

        {(pathname === "/" || pathname === "/dashboard") && (
          <GlobalSearch
            locale={locale}
            currentUserId={currentUser?.id ?? null}
          />
        )}

        {/* Controls and account actions */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 sm:gap-3 md:order-3">
          <AppearanceControls />
          {currentUser && (
            <NotificationBell userId={currentUser.id} locale={locale} />
          )}

          {currentUser && (
            <div ref={accountMenuRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setIsAccountMenuOpen((open) => !open)}
                aria-expanded={isAccountMenuOpen}
                aria-haspopup="menu"
                aria-label={displayName}
                className="flex min-h-10 items-center gap-2 rounded-xl p-1.5 text-foreground transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {avatar}
                <span className="hidden max-w-36 truncate text-sm font-bold md:block">
                  {displayName}
                </span>
              </button>

              {isAccountMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 top-[calc(100%+0.75rem)] z-50 w-56 rounded-2xl border border-border bg-surface p-2 shadow-[0_18px_45px_rgba(20,12,45,0.15)] animate-[mobile-menu-enter_160ms_ease-out]"
                >
                  {currentUser.username && (
                    <Link
                      href={`/users/${currentUser.username}`}
                      role="menuitem"
                      onClick={() => setIsAccountMenuOpen(false)}
                      className={mobileLinkClass}
                    >
                      <UserRound
                        size={19}
                        className="shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{profile("publicPage")}</span>
                    </Link>
                  )}

                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setIsAccountMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <Settings
                      size={19}
                      className="shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{profile("settings")}</span>
                  </Link>

                  <div className="my-1 h-px bg-border" />

                  <form action={signOutAction} className="w-full">
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="returnTo" value="home" />

                    <button
                      type="submit"
                      role="menuitem"
                      className={`${mobileLinkClass} w-full text-gray-500 hover:bg-gray-500/10 hover:text-gray-500`}
                    >
                      <LogOut size={19} aria-hidden="true" />
                      <span>{dashboard("signOut")}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Desktop account actions */}
          <div className="hidden items-center gap-2 md:flex">
            {!currentUser && (
              <>
                <Link href="/login" className={controlClass}>
                  {t("login")}
                </Link>

                <Link
                  href="/register"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-linear-to-br from-primary to-primary-hover px-4 py-2 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  {t("getStarted")}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div ref={menuRef} className="relative md:hidden">
            <button
              type="button"
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
              aria-haspopup="true"
              aria-label={
                isMenuOpen
                  ? "Close menu"
                  : currentUser
                    ? displayName
                    : t("login")
              }
              className="flex size-11 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {avatar}
            </button>

            {/* Mobile navigation */}
            {isMenuOpen && (
              <div
                id="mobile-navigation"
                className="absolute end-0 top-[calc(100%+0.75rem)] z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-2 shadow-[0_18px_45px_rgba(20,12,45,0.15)] animate-[mobile-menu-enter_160ms_ease-out]"
              >
                <div className="flex flex-col gap-1">
                  {currentUser ? (
                    <>
                      {/* Account information */}
                      <button
                        type="button"
                        onClick={() =>
                          setIsMobileAccountMenuOpen((open) => !open)
                        }
                        aria-expanded={isMobileAccountMenuOpen}
                        aria-controls="mobile-account-menu"
                        className="flex min-h-14 w-full items-center gap-3 rounded-xl p-3 text-start transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {avatar}

                        <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                          {displayName}
                        </span>

                        <ChevronDown
                          size={18}
                          className={`shrink-0 text-muted-foreground transition-transform ${
                            isMobileAccountMenuOpen ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isMobileAccountMenuOpen && (
                        <div
                          id="mobile-account-menu"
                          className="ms-3 mt-1 space-y-1 border-s border-border ps-3"
                        >
                          {currentUser.username && (
                            <Link
                              href={`/users/${currentUser.username}`}
                              onClick={closeMenu}
                              className={mobileLinkClass}
                            >
                              <UserRound
                                size={19}
                                className="shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span>{profile("publicPage")}</span>
                            </Link>
                          )}

                          <Link
                            href="/settings"
                            onClick={closeMenu}
                            className={mobileLinkClass}
                          >
                            <Settings
                              size={19}
                              className="shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span>{profile("settings")}</span>
                          </Link>

                          <form action={signOutAction} className="w-full">
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="returnTo" value="home" />

                            <button
                              type="submit"
                              className={`${mobileLinkClass} w-full text-gray-500 hover:bg-gray-500/10 hover:text-gray-500`}
                            >
                              <LogOut size={19} aria-hidden="true" />
                              <span>{dashboard("signOut")}</span>
                            </button>
                          </form>
                        </div>
                      )}

                      {!isDashboardRoute && (
                        <Link
                          href="/dashboard"
                          onClick={closeMenu}
                          className={mobileLinkClass}
                        >
                          <LayoutGrid
                            size={19}
                            className="shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span>{t("openDashboard")}</span>
                        </Link>
                      )}
                    </>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        onClick={closeMenu}
                        className={mobileLinkClass}
                      >
                        <UserRound
                          size={19}
                          className="shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{t("login")}</span>
                      </Link>

                      <Link
                        href="/register"
                        onClick={closeMenu}
                        className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
                      >
                        <span>{t("getStarted")}</span>
                        <ArrowUpRight size={18} aria-hidden="true" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
