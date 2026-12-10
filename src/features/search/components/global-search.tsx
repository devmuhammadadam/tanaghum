"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import { FolderKanban, LoaderCircle, Search, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

type GlobalSearchProps = {
  locale: "en" | "ar";
  currentUserId: string | null;
};

type SearchUser = {
  username: string;
  full_name: string | null;
  avatar_url: string | null;
};

type SearchProject = {
  id: string;
  name: string;
  description: string | null;
};

export function GlobalSearch({ locale, currentUserId }: GlobalSearchProps) {
  const t = useTranslations("search");
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [projects, setProjects] = useState<SearchProject[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const normalizedQuery = query.trim();
  const totalResults = users.length + projects.length;

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        setSelectedIndex(-1);
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointer);

    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer);
    };
  }, []);

  useEffect(() => {
    if (normalizedQuery.length < 2) return;

    let cancelled = false;

    const timeout = window.setTimeout(async () => {
      try {
        const [usersResult, projectsResult] = await Promise.all([
          supabase.rpc("search_users", {
            p_query: normalizedQuery,
          }),
          supabase.rpc("search_projects", {
            p_query: normalizedQuery,
          }),
        ]);

        if (cancelled) return;

        if (usersResult.error || projectsResult.error) {
          setHasError(true);
          setUsers([]);
          setProjects([]);
          return;
        }

        setHasError(false);
        setUsers((usersResult.data ?? []) as SearchUser[]);
        setProjects((projectsResult.data ?? []) as SearchProject[]);
        setSelectedIndex(-1);
      } catch {
        if (!cancelled) {
          setHasError(true);
          setUsers([]);
          setProjects([]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [normalizedQuery, supabase]);

  function handleQueryChange(value: string) {
    setQuery(value);
    setIsOpen(true);
    setSelectedIndex(-1);
    setHasError(false);

    if (value.trim().length < 2) {
      setUsers([]);
      setProjects([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
  }

  function closeSearch() {
    setIsOpen(false);
    setSelectedIndex(-1);
  }

  function openUser(username: string) {
    closeSearch();
    setQuery("");
    router.push(`/users/${username}`);
  }

  async function openProject(projectId: string) {
    closeSearch();
    setQuery("");

    if (!currentUserId) {
      router.push(`/projects/${projectId}`);
      return;
    }

    try {
      const { data: project, error } = await supabase
        .from("projects")
        .select("owner_id")
        .eq("id", projectId)
        .maybeSingle();

      if (error || !project) {
        router.push(`/projects/${projectId}`);
        return;
      }

      let hasMembership = project.owner_id === currentUserId;

      if (!hasMembership) {
        const { data: membership } = await supabase
          .from("project_members")
          .select("user_id")
          .eq("project_id", projectId)
          .eq("user_id", currentUserId)
          .maybeSingle();

        hasMembership = Boolean(membership);
      }

      router.push(
        hasMembership
          ? `/dashboard/projects/${projectId}`
          : `/projects/${projectId}`,
      );
    } catch {
      router.push(`/projects/${projectId}`);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      closeSearch();
      return;
    }

    if (event.key === "ArrowDown" && totalResults > 0) {
      event.preventDefault();
      setSelectedIndex((current) =>
        current >= totalResults - 1 ? 0 : current + 1,
      );
      return;
    }

    if (event.key === "ArrowUp" && totalResults > 0) {
      event.preventDefault();
      setSelectedIndex((current) =>
        current <= 0 ? totalResults - 1 : current - 1,
      );
      return;
    }

    if (event.key === "Enter" && selectedIndex >= 0) {
      event.preventDefault();

      if (selectedIndex < users.length) {
        openUser(users[selectedIndex].username);
      } else {
        const project = projects[selectedIndex - users.length];
        if (project) void openProject(project.id);
      }
    }
  }

  const showResults = isOpen && normalizedQuery.length >= 2;

  return (
    <div
      ref={containerRef}
      className="relative order-3 w-full min-w-0 basis-full md:order-2 md:w-auto md:basis-auto md:flex-1 md:max-w-md"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <div className="relative">
        <Search
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />

        <input
          type="text"
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onFocus={() => {
            if (normalizedQuery.length >= 2) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          aria-controls="global-search-results"
          aria-autocomplete="list"
          autoComplete="off"
          className="h-10 w-full min-w-0 rounded-xl border border-border bg-surface ps-10 pe-10 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 sm:h-11"
        />

        {isLoading ? (
          <LoaderCircle
            size={17}
            aria-label={t("searching")}
            className="absolute end-3 top-1/2 animate-spin text-primary"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              handleQueryChange("");
              closeSearch();
            }}
            aria-label={t("clear")}
            className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-secondary hover:text-foreground"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      {showResults && (
        <div
          id="global-search-results"
          role="listbox"
          aria-label={t("results")}
          className="absolute start-0 top-[calc(100%+0.65rem)] z-[60] max-h-[min(70vh,32rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-[0_18px_50px_rgba(20,12,45,0.18)]"
        >
          {normalizedQuery.length >= 2 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              {t("hint")}
            </p>
          )}

          {hasError ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("searchFailed")}
            </p>
          ) : isLoading ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("searching")}
            </p>
          ) : totalResults === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("noResults")}
            </p>
          ) : (
            <>
              {users.length > 0 && (
                <section aria-label={t("users")}>
                  <h3 className="px-3 py-2 text-xs font-bold text-muted-foreground">
                    {t("users")}
                  </h3>

                  {users.map((user, index) => (
                    <button
                      key={user.username}
                      type="button"
                      role="option"
                      aria-selected={selectedIndex === index}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => openUser(user.username)}
                      className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-start transition-colors ${
                        selectedIndex === index
                          ? "bg-primary/10"
                          : "hover:bg-surface-secondary"
                      }`}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                        {user.avatar_url ? (
                          <Image
                            src={user.avatar_url}
                            alt=""
                            width={40}
                            height={40}
                            unoptimized
                            className="size-full object-cover"
                          />
                        ) : (
                          <UserRound size={19} aria-hidden="true" />
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">
                          {user.full_name?.trim() || user.username}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{user.username}
                        </span>
                      </span>
                    </button>
                  ))}
                </section>
              )}

              {projects.length > 0 && (
                <section
                  aria-label={t("projects")}
                  className={
                    users.length > 0 ? "mt-2 border-t border-border pt-2" : ""
                  }
                >
                  <h3 className="px-3 py-2 text-xs font-bold text-muted-foreground">
                    {t("projects")}
                  </h3>

                  {projects.map((project, index) => {
                    const resultIndex = users.length + index;

                    return (
                      <button
                        key={project.id}
                        type="button"
                        role="option"
                        aria-selected={selectedIndex === resultIndex}
                        onMouseEnter={() => setSelectedIndex(resultIndex)}
                        onClick={() => void openProject(project.id)}
                        className={`flex min-h-14 w-full items-start gap-3 rounded-xl px-3 py-3 text-start transition-colors ${
                          selectedIndex === resultIndex
                            ? "bg-primary/10"
                            : "hover:bg-surface-secondary"
                        }`}
                      >
                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <FolderKanban size={18} aria-hidden="true" />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {project.name}
                          </span>
                          <span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-muted-foreground">
                            {project.description || t("noDescription")}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
