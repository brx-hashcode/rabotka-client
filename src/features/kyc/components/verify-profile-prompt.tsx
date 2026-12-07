import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Clock, ShieldAlert, ShieldCheck } from "lucide-react";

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
  copy: {
    title: string;
    body: string;
    actionLabel: string;
    hint: string;
    badge: string;
  };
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

/** Where the identity check is asked for: « Mes informations ». */
const PROFILE_DETAILS_PATH = "/profile/informations";

/**
 * « Non vérifié » (or « En vérification ») as a tag on the identity card,
 * beside « Travailleur » and « LinkedIn »: a status, not the ask itself. It
 * opens « Mes informations », where VerifyProfilePrompt leads to the check.
 */
export function VerifyProfileBadge({
  profile,
}: Readonly<{ profile: VerifyProfilePromptProps["profile"] }>) {
  const prompt = promptFor(profile);
  if (!prompt) return null;
  const { copy, refused } = prompt;
  const pending = kycBlockReason(profile.verificationStatus) === "PENDING";
  const Icon = pending ? Clock : ShieldAlert;
  return (
    <Link
      to={PROFILE_DETAILS_PATH}
      title={copy.hint}
      className={cn(
        "mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        refused
          ? "bg-destructive/10 text-destructive"
          : "bg-amber-100 text-amber-800",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {copy.badge}
    </Link>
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
