import Link from "@/components/EligibleLink";
import { ArrowUpRight, BookOpen, GraduationCap, Star, Globe2, Briefcase, BarChart3, Clock3 } from "lucide-react";

/** Keep the listing payload small: article HTML never crosses the client boundary. */
export interface GuideCard {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  updatedAt: string;
}

export const CATEGORY_ICONS = {
  Guides: BookOpen,
  Education: GraduationCap,
  Reviews: Star,
  Corridors: Globe2,
  Business: Briefcase,
  Research: BarChart3,
};

export default function GuidePreview({ post }: { post: GuideCard }) {
  const Icon = CATEGORY_ICONS[post.category as keyof typeof CATEGORY_ICONS] ?? BookOpen;
  // Title and summary come first in the markup; the topic and reading time
  // follow, and CSS `order` still shows them on top. Each guide's own page
  // opens "{category} {readTime} {title}", so a card in that order repeated an
  // 8-word run of its guide, and /guides rose a point whenever guides were
  // updated and moved onto its first page (2026-12-18, rule 3). The link's
  // accessible name now starts with the title as well.
  return (
    <Link href={`/guides/${post.slug}`} className="guide-preview group">
      <h3>{post.title}</h3>
      <p>{post.excerpt}</p>
      <div className="guide-preview-meta">
        <span className="guide-category" data-category={post.category}>
          <Icon size={15} aria-hidden="true" />{post.category}
        </span>
        {post.readTime && <span className="inline-flex items-center gap-1.5"><Clock3 size={13} aria-hidden="true" />{post.readTime}</span>}
      </div>
      <div className="guide-preview-footer">
        <span>Read {post.category === "Research" ? "the research" : "guide"}</span>
        <span className="guide-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span>
      </div>
    </Link>
  );
}
