import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, ChevronRight, Clock, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";
import { kycContent } from "@/content/kyc";
import { KYC_VERIFICATION_PATH } from "@/lib/kyc-upload-state";
import { kycBlockReason } from "@/hooks/use-kyc-gate";
import type { ProfileMeResponse } from "@/lib/api/profile-controller";

type VerifyProfilePromptProps = Readonly<{
  profile: Pick<ProfileMeResponse, "verificationStatus" | "canWork">;
  className?: string;
}>;

/**
 * Asks an unverified profile to verify itself, for everyone's safety.
 *
 * Only while it may already work (`canWork`): then nothing is blocked and the
 * identity check earns the « vérifié » badge. A blocked profile gets
 * `KycNotice` instead, and a verified one nothing.
 */
/** The copy and icon for a profile that may work but is not verified. */
function promptFor(
  profile: VerifyProfilePromptProps["profile"],
): {
  copy: { title: string; body: string; actionLabel: string; hint: string };
  Icon: LucideIcon;
  refused: boolean;
} | null {
  if (profile.verificationStatus === "VERIFIED" || profile.canWork !== true) {
    return null;
  }
  const reason = kycBlockReason(profile.verificationStatus);
  if (reason === "REJECTED") {
    return { copy: kycContent.prompt.rejected, Icon: AlertTriangle, refused: true };
  }
  if (reason === "MISSING") {
    return { copy: kycContent.prompt.missing, Icon: ShieldCheck, refused: false };
  }
  return { copy: kycContent.prompt.pending, Icon: Clock, refused: false };
}

/**
 * The same ask as one row, for the identity card on the profile page: next to
 * the name it qualifies, shaped like the account rows below it.
 */
export function VerifyProfileRow({
  profile,
}: Readonly<{ profile: VerifyProfilePromptProps["profile"] }>) {
  const prompt = promptFor(profile);
  if (!prompt) return null;
  const { copy, Icon, refused } = prompt;
  return (
    <div className="mt-4 border-t border-border/60 pt-3">
      <Link
        to={KYC_VERIFICATION_PATH}
        className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-muted"
      >
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full",
            refused
              ? "bg-destructive/10 text-destructive"
              : "bg-amber-100 text-amber-700",
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">
            {copy.title}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {copy.hint}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </Link>
    </div>
  );
}

export function VerifyProfilePrompt({
  profile,
  className,
}: VerifyProfilePromptProps) {
  const prompt = promptFor(profile);
  if (!prompt) return null;
  const { copy, Icon } = prompt;
  const reason = prompt.refused ? "REJECTED" : "OTHER";

  return (
    <section
      className={cn(
        "flex items-start gap-3 rounded-xl p-4",
        reason === "REJECTED" ? "bg-destructive/10" : "bg-amber-50",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "mt-0.5 size-5 shrink-0",
          reason === "REJECTED" ? "text-destructive" : "text-amber-600",
        )}
      />
      <div className="min-w-0 space-y-1 text-sm">
        <p
          className={cn(
            "font-semibold",
            reason === "REJECTED" ? "text-destructive" : "text-amber-800",
          )}
        >
          {copy.title}
        </p>
        <p className={reason === "REJECTED" ? "text-muted-foreground" : "text-amber-700"}>
          {copy.body}
        </p>
        <Link
          to={KYC_VERIFICATION_PATH}
          className={cn(
            "inline-block font-medium underline underline-offset-2",
            reason === "REJECTED" ? "text-destructive" : "text-amber-800",
          )}
        >
          {copy.actionLabel}
        </Link>
      </div>
    </section>
  );
}
