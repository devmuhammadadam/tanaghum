import { getTranslations } from "next-intl/server";

export default async function HomePage() {
  const t = await getTranslations("app");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">
        {t("name")}
      </h1>

      <p className="text-lg text-muted-foreground">
        {t("tagline")}
      </p>
    </main>
  );
}
