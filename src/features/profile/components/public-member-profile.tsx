import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowUpRight,
  CalendarDays,
  FolderKanban,
  Globe,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";

import type { PublicMemberProfile } from "@/features/profile/types";

type Props = {
  profile: PublicMemberProfile;
  internalProjectIds: string[];
};

export default async function PublicMemberProfileView({
  profile,
  internalProjectIds,
}: Props) {
  const locale = await getLocale();
  const t = await getTranslations("publicProfile");

  const fullName = profile.full_name?.trim() || t("unnamedMember");
  const dateLocale = locale === "ar" ? "ar-EG" : "en";
  const projects = profile.projects ?? [];

  return (
    <main className="page-container min-h-screen py-12 sm:py-16">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t("title")}</h1>
        </header>

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-[var(--primary-soft)] text-[var(--primary)]">
              {profile.avatar_url ? (
                <Image
                  src={profile.avatar_url}
                  alt={fullName}
                  width={96}
                  height={96}
                  unoptimized
                  className="size-full object-cover"
                />
              ) : (
                <UserRound size={42} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="break-words text-2xl font-bold sm:text-3xl">
                {fullName}
              </h2>

              {profile.bio && (
                <p className="mt-4 whitespace-pre-wrap text-sm leading-8 text-[var(--muted)]">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          {(profile.contact_email ||
            profile.phone ||
            profile.external_links.length > 0) && (
            <div className="mt-8 border-t border-[var(--border)] pt-6">
              <h3 className="font-semibold">{t("contactInformation")}</h3>

              <div className="mt-4 flex flex-col gap-4">
                {profile.contact_email && (
                  <a
                    href={`mailto:${profile.contact_email}`}
                    className="flex items-center gap-3 text-sm text-[var(--muted)] transition-colors hover:text-[var(--primary)]"
                  >
                    <Mail size={18} />
                    <span dir="ltr">{profile.contact_email}</span>
                  </a>
                )}

                {profile.phone && (
                  <a
                    href={`tel:${profile.phone}`}
                    className="flex items-center gap-3 text-sm text-[var(--muted)] transition-colors hover:text-[var(--primary)]"
                  >
                    <Phone size={18} />
                    <span dir="ltr">{profile.phone}</span>
                  </a>
                )}

                {profile.external_links.map((link, index) => (
                  <a
                    key={`${link.url}-${index}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="flex w-fit max-w-full items-center gap-3 break-all text-sm text-[var(--primary)] hover:underline"
                  >
                    <Globe size={18} className="shrink-0" />
                    <span>{link.url}</span>
                    <ArrowUpRight size={15} className="shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="section-eyebrow">{t("projectsEyebrow")}</p>
              <h2 className="mt-1 text-xl font-bold sm:text-2xl">
                {t("projectsTitle")}
              </h2>
            </div>

            <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-sm font-semibold text-[var(--muted)]">
              {projects.length}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
              <FolderKanban size={32} className="mx-auto text-[var(--muted)]" />
              <p className="mt-4 font-semibold">{t("noProjects")}</p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {t("noProjectsDescription")}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {projects.map((project) => {
                const createdAt = new Date(project.created_at);

                return (
                  <article
                    key={project.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-colors hover:border-[var(--primary)]"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                        <FolderKanban size={21} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="break-words font-bold">
                          {project.name}
                        </h3>

                        {project.description && (
                          <p className="mt-2 line-clamp-3 text-sm leading-7 text-[var(--muted)]">
                            {project.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                      <span className="flex items-center gap-2 text-xs text-[var(--muted)]">
                        <CalendarDays size={15} />
                        {t("createdAt", {
                          date: new Intl.DateTimeFormat(dateLocale, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }).format(createdAt),
                        })}
                      </span>

                      <Link
                        href={
                          internalProjectIds.includes(project.id)
                            ? `/${locale}/dashboard/projects/${project.id}`
                            : `/${locale}/projects/${project.id}`
                        }
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline"
                      >
                        {t("viewProject")}
                        <ArrowUpRight size={15} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
