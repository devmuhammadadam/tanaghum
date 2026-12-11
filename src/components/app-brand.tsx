"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

type AppBrandProps = {
  size?: "sm" | "md" | "lg";
  alignment?: "start" | "center";
  showName?: boolean;
  onClick?: () => void;
};

const sizeStyles = {
  sm: {
    image: "size-10 sm:size-11",
    text: "text-lg sm:text-xl",
    gap: "gap-2 sm:gap-3",
  },
  md: {
    image: "size-11 sm:size-12",
    text: "text-xl sm:text-2xl",
    gap: "gap-3",
  },
  lg: {
    image: "size-12 sm:size-14",
    text: "text-2xl sm:text-3xl",
    gap: "gap-3 sm:gap-4",
  },
};

export function AppBrand({
  size = "md",
  alignment = "start",
  showName = true,
  onClick,
}: AppBrandProps) {
  const app = useTranslations("app");
  const styles = sizeStyles[size];

  return (
    <div
      className={`flex min-w-0 ${
        alignment === "center"
          ? "w-full justify-center"
          : "w-auto shrink justify-start"
      }`}
    >
      <Link
        href="/"
        aria-label={app("name")}
        onClick={onClick}
        className={`group inline-flex min-w-0 items-center ${styles.gap} rounded-lg text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary`}
      >
        <Image
          src="/images/logo.webp"
          alt=""
          width={56}
          height={56}
          priority
          aria-hidden="true"
          className={`${styles.image} shrink-0 object-contain transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none`}
        />

        {showName && (
          <span
            className={`truncate font-extrabold tracking-tight ${styles.text}`}
          >
            {app("name")}
          </span>
        )}
      </Link>
    </div>
  );
}
