import { getTranslations } from "next-intl/server";
import {
  LoadingScreen,
  ProjectLoadingSkeleton,
} from "@/components/loading";

export default async function ProjectLoading() {
  const t = await getTranslations("loading");

  return (
    <>
      <LoadingScreen message={t("project")} />
      <ProjectLoadingSkeleton />
    </>
  );
}
