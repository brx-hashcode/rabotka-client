import { ArrowRight, X } from "lucide-react";

import { businessBannerContent } from "@/content/landing/business-banner";

/**
 * A thin bar above the header, in Rabotka Business's lime: a company or an
 * organization goes to the business portal from here. One line at every
 * width (a shorter sentence on a phone), hidden for a while by « × ».
 */
export function BusinessBanner({ onDismiss }: Readonly<{ onDismiss: () => void }>) {
  return (
    <div className="relative h-9 w-full bg-[#cbffa5] text-[#0f2414]">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-center px-10">
        <a
          href={businessBannerContent.href}
          className="group inline-flex min-w-0 items-center gap-1.5 font-medium text-sm"
        >
          <span className="truncate sm:hidden">{businessBannerContent.messageShort}</span>
          <span className="hidden truncate sm:inline">{businessBannerContent.message}</span>
          <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </a>
      </div>
      <button
        type="button"
        aria-label={businessBannerContent.dismiss}
        title={businessBannerContent.dismiss}
        onClick={onDismiss}
        className="absolute inset-y-0 right-2 flex items-center px-2 text-[#0f2414]/60 hover:text-[#0f2414] sm:right-4"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
