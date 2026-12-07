import { ExternalLink } from "lucide-react";
import { LinkedinIcon } from "@/components/icons/linkedin-icon";

/** The LinkedIn profile a candidate sent with their application. */
export function ApplicantLinkedinLine({
  url,
}: Readonly<{ url: string | null }>) {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex max-w-full items-center gap-2 text-sm font-medium text-[#0A66C2]"
    >
      <LinkedinIcon className="size-5 shrink-0" />
      <span className="truncate">Voir son LinkedIn</span>
      <ExternalLink className="size-3.5 shrink-0" />
    </a>
  );
}
