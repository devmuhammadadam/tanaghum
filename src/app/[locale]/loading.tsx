import { getTranslations } from "next-intl/server";
import { LoadingScreen } from "@/components/loading";

export default async function LocaleLoading() {
  const t = await getTranslations("loading");

  return <LoadingScreen message={t("general")} fullScreen />;
}
