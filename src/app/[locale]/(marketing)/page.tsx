import Image from "next/image";
import { ArrowUpRight, Layers3, MessageSquare, Users, Zap } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";

const featureIcons = [Layers3, Users, MessageSquare, Zap];

export default async function HomePage() {
  const t = await getTranslations("landing");
  const locale = await getLocale();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const currentUser = Boolean(user);

  const primaryHref = currentUser ? "/dashboard" : "/register";
  const primaryLabel = currentUser ? t("openDashboard") : t("getStarted");

  const heroImage =
    locale === "ar" ? "/images/hero-ar.webp" : "/images/hero-en.webp";

  const features = [
    {
      title: t("features.projects.title"),
      description: t("features.projects.description"),
    },
    {
      title: t("features.team.title"),
      description: t("features.team.description"),
    },
    {
      title: t("features.tasks.title"),
      description: t("features.tasks.description"),
    },
    {
      title: t("features.visibility.title"),
      description: t("features.visibility.description"),
    },
  ];

  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="page-container relative py-10 sm:py-14 lg:py-16">
          {/* Hero content */}
          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center">
            <h1 className="max-w-4xl text-4xl font-bold leading-[1.2] tracking-[-0.045em] sm:text-5xl lg:text-7xl">
              {t("heroTitle")}
              <span className="mt-2 block text-[var(--primary-soft-foreground)]">
                {t("heroHighlight")}
              </span>
            </h1>

            <p className="mt-7 max-w-2xl text-base leading-8 text-[var(--muted)] sm:text-lg sm:leading-9">
              {t("heroDescription")}
            </p>

            {/* CTA buttons */}
            <div className="mt-9 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Link
                href={primaryHref}
                className="primary-button min-h-14 justify-center px-7 text-sm shadow-lg shadow-[var(--primary)]/15"
              >
                {primaryLabel}
                <ArrowUpRight size={18} />
              </Link>

              <a
                href="#features"
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-semibold transition duration-200 hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]"
              >
                {t("exploreFeatures")}
                <ArrowUpRight size={16} />
              </a>
            </div>

            <p className="mt-6 text-sm text-[var(--muted)]">{t("heroNote")}</p>
          </div>

          {/* Dashboard preview image */}
          <div className="relative mx-auto mt-16 hidden w-full max-w-[1200px] sm:mt-20 sm:block">
            <div
              aria-hidden="true"
              className="absolute inset-[10%] rounded-full bg-[var(--primary)] opacity-[0.12] blur-[100px]"
            />

            <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl shadow-black/[0.09] sm:rounded-3xl">
              <Image
                src={heroImage}
                alt={t("preview.title")}
                width={1440}
                height={800}
                priority
                sizes="(max-width: 768px) 100vw, 1200px"
                className="h-auto w-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="relative overflow-hidden border-y border-[var(--border)] bg-[var(--surface)] py-20 sm:py-28"
      >
        <div className="page-container">
          {/* Section Heading */}
          <div className="mx-auto max-w-2xl text-center">
            <p className="section-eyebrow">{t("featuresEyebrow")}</p>
            <h2 className="section-title">{t("featuresTitle")}</h2>
            <p className="section-description">{t("featuresDescription")}</p>
          </div>

          {/* Bento Grid */}
          <div className="mt-14 grid gap-4 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => {
              const Icon = featureIcons[index];

              return (
                <article
                  key={feature.title}
                  className="group relative isolate flex min-h-[280px] flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--background)] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--primary)]/40 hover:shadow-xl hover:shadow-[var(--primary)]/[0.06] sm:p-7"
                >
                  {/* Background Decoration */}
                  <div className="pointer-events-none absolute -end-16 -top-16 size-56 rounded-full bg-[var(--primary)] opacity-[0.04] blur-3xl transition-opacity duration-500 group-hover:opacity-[0.10]" />

                  {/* Card Content */}
                  <div className="relative">
                    <div className="flex items-start justify-between">
                      <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)] transition-transform duration-300 group-hover:scale-110">
                        <Icon size={22} />
                      </div>

                      <span className="text-xs font-semibold tabular-nums text-[var(--muted)] opacity-60">
                        0{index + 1}
                      </span>
                    </div>

                    <div className="mt-8">
                      <h3 className="text-lg font-bold leading-snug sm:text-xl">
                        {feature.title}
                      </h3>

                      <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
                        {feature.description}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Accent */}
                  <div className="relative mt-8 h-px w-full origin-start scale-x-0 bg-[var(--primary)] transition-transform duration-500 group-hover:scale-x-100" />
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="page-container py-20 sm:py-28">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-[var(--primary)] px-6 py-16 text-center text-[var(--primary-foreground)] sm:px-12 sm:py-20">
          {/* Background Decorations */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-24 -top-36 size-80 rounded-full border-[55px] border-white/[0.09]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-48 -start-20 size-96 rounded-full border border-white/[0.12]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-black/[0.10]"
          />

          {/* Content */}
          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
              <Layers3 size={25} />
            </div>

            <h2 className="mt-7 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              {t("ctaTitle")}
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-sm leading-8 text-white/80 sm:text-base">
              {t("ctaDescription")}
            </p>

            <Link
              href={primaryHref}
              className="mt-9 inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-white px-8 text-sm font-bold text-[var(--primary-soft-foreground)] shadow-lg shadow-black/10 transition duration-200 hover:-translate-y-0.5 hover:bg-white/90"
            >
              {primaryLabel}
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
