import { getTranslations } from "next-intl/server";
import NotFoundContent from "@/components/NotFoundContent";

export async function generateMetadata() {
  const t = await getTranslations({ locale: "en", namespace: "notFound" });
  return {
    title: t("description"),
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <NotFoundContent />;
}
