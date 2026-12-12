import Image from "next/image";
import { UserRound } from "lucide-react";

import { Link } from "@/i18n/navigation";

type UserIdentityProps = {
  userId: string | null;
  username?: string | null;
  name: string;
  avatarUrl: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  nameClassName?: string;
  avatarClassName?: string;
  showName?: boolean;
  link?: boolean;
};

const sizes = {
  xs: { avatar: "size-6 rounded-full", icon: 13, text: "text-xs" },
  sm: { avatar: "size-8 rounded-full", icon: 17, text: "text-sm" },
  md: { avatar: "size-10 rounded-xl", icon: 21, text: "text-sm" },
  lg: { avatar: "size-14 rounded-2xl", icon: 27, text: "text-base" },
};

export default function UserIdentity({
  username = null,
  name,
  avatarUrl,
  size = "sm",
  className = "",
  nameClassName = "",
  avatarClassName = "",
  showName = true,
  link = true,
}: UserIdentityProps) {
  const config = sizes[size];

  const content = (
    <>
      <span
        className={`flex shrink-0 items-center justify-center overflow-hidden bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)] ${config.avatar} ${avatarClassName}`}
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="size-full object-cover"
          />
        ) : (
          <UserRound size={config.icon} aria-hidden="true" />
        )}
      </span>

      {showName && (
        <span className={`min-w-0 truncate ${config.text} ${nameClassName}`}>
          {name}
        </span>
      )}
    </>
  );

  const layoutClass = `inline-flex min-w-0 max-w-full items-center gap-2 ${className}`;

  if (link && username) {
    return (
      <Link
        href={`/users/${username}`}
        aria-label={name}
        className={`${layoutClass} rounded-md transition-colors hover:text-[var(--primary-soft-foreground)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary`}
      >
        {content}
      </Link>
    );
  }

  return <span className={layoutClass}>{content}</span>;
}
