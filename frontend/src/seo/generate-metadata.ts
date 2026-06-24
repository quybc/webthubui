import type { Metadata } from "next";
import { siteConfig } from "@/config/site.config";
import { seoConfig } from "@/config/seo.config";

export const generateMetadata = (input?: {
  title?: string;
  description?: string;
  canonicalPath?: string;
  openGraphImage?: string;
}): Metadata => {
  const title = input?.title || seoConfig.defaultTitle;
  const description = input?.description || seoConfig.defaultDescription;
  const canonicalPath = input?.canonicalPath || "/";
  const openGraphImage = input?.openGraphImage;

  const canonicalUrl = new URL(canonicalPath, siteConfig.url).toString();

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: openGraphImage ? [openGraphImage] : undefined,
      siteName: siteConfig.name,
      type: "website",
    },
  };
};

