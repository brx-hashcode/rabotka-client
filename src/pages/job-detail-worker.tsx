import { useState } from "react";
import { FormattedText } from "@/components/common/formatted-text";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/employment-type";
import {
  jobLocationLabel,
  jobLocationRegion,
  REMOTE_LOCATION_LABEL,
} from "@/lib/job-location";
import { useNavigate, useParams } from "react-router";
import {
  Calendar,
  Coins,
  MapPin,
  FileText,
  Globe,
  Building2,
  ShieldCheck,
  Bookmark,
  Loader2,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/query-error-state";
import {
  ScreenHeader,
  PAYMENT_FLOW_LABELS,
  isClosedToApplications,
} from "@/features/employer";
import {
  useJobDetail,
  useApplyToJob,
  useToggleSaveJob,
  useCanApply,
} from "@/hooks/use-jobs";
import { ApplyConfirmDrawer } from "@/features/jobs/components/apply-confirm-drawer";
import { PushPrompt } from "@/features/notifications/components/push-prompt";
import { useKycGate } from "@/hooks/use-kyc-gate";
import { KycNotice, kycShortLabel } from "@/features/kyc";
import { useAccountGate } from "@/hooks/use-account-gate";
import { AccountNotice, accountShortLabel } from "@/features/account";
import { cn, formatDateTime, formatOfferAmount } from "@/lib/utils";
import { applyButton } from "@/lib/apply-button";
import { useIsOnline } from "@/hooks/use-is-online";

export default function JobDetailWorker() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const {
    data: job,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useJobDetail(id);
  // Null for a remote job, and for offers created before the location pickers
  // existed — the row is dropped rather than rendered empty.
  const region = job ? jobLocationRegion(job) : null;
  const { quota } = useCanApply();
  const online = useIsOnline();
  const { blocked, reason } = useKycGate();
  // A suspended (or banned, or not-yet-activated) account keeps every read on
  // this screen — it only loses the apply button.
  const { blocked: accountBlocked, reason: accountReason } = useAccountGate();
  const apply = useApplyToJob();
  const toggleSave = useToggleSaveJob();
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Applying to a filled offer spends one of the worker's daily applications
  // and can never succeed — hence a gate of its own, ahead of the worker's.
  const button = job
    ? applyButton({
        applied: job.applied,
        applicationId: job.applicationId,
        offerClosed: isClosedToApplications(job),
        accountBlockedLabel:
          accountBlocked && accountReason ? accountShortLabel(accountReason) : null,
        kycBlockedLabel: blocked && reason ? kycShortLabel(reason) : null,
        dailyExhausted: quota != null && quota.remaining <= 0,
        resetsAt: quota?.resetsAt ?? null,
        offline: !online,
      })
    : null;

  return (
    <div className="flex min-h-screen flex-col">
      <ScreenHeader
        title="Détail de l'offre"
        onBack={() => navigate(-1)}
        action={
          job ? (
            <button
              type="button"
              aria-label={job.saved ? "Retirer des favoris" : "Enregistrer"}
              onClick={() =>
                toggleSave.mutate({ jobOfferId: job.id, saved: job.saved })
              }
              className="flex h-9 w-9 items-center justify-center rounded-md text-foreground active:bg-secondary"
            >
              <Bookmark
                className={cn(
                  "h-5 w-5",
                  job.saved && "fill-whatsapp text-whatsapp",
                )}
              />
            </button>
          ) : undefined
        }
      />

      {isLoading && (
        <div className="space-y-4 px-4 py-4">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      )}

      {!isLoading && (isError || !job) && (
        <QueryErrorState
          className="flex-1"
          message="Impossible de charger cette offre."
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}

      {!isLoading && job && button && (
        <div className="space-y-4 px-4 pt-4">
          <div className="rounded-xl bg-card p-4 shadow-soft">
            <h2 className="text-lg font-bold leading-snug text-foreground">
              {job.title}
            </h2>
          </div>

          <Section title="Informations">
            {job.amount != null && (
              <InfoRow
                icon={<Coins className="h-4 w-4 text-whatsapp" />}
                label="Rémunération"
              >
                <span className="font-medium text-foreground">
                  {formatOfferAmount(job.amount, job.currency)}
                </span>{" "}
                {PAYMENT_FLOW_LABELS[job.paymentFlow] ?? ""}
              </InfoRow>
            )}
            <InfoRow
              icon={<FileText className="h-4 w-4 text-whatsapp" />}
              label="Type de contrat"
            >
              {EMPLOYMENT_TYPE_LABELS[job.employmentType] ?? job.employmentType}
            </InfoRow>
            {/* A CDI/CDD/STAGE has no closing date. Dropping the row entirely
                rather than printing a dash: a labelled blank reads as data that
                failed to load. */}
            {job.scheduledAt && (
              <InfoRow
                icon={<Calendar className="h-4 w-4 text-whatsapp" />}
                label="Date de clôture"
              >
                {formatDateTime(job.scheduledAt)}
              </InfoRow>
            )}
            {/* Where the job is, split across rows now that the payload carries
                more than a street. A remote job has no address at all, so
                printing an empty "Adresse" was the old failure; and an address
                alone hid which city a worker would be travelling to. */}
            {job.isRemote ? (
              <InfoRow
                icon={<Globe className="h-4 w-4 text-whatsapp" />}
                label="Lieu"
              >
                <span className="font-medium text-foreground">
                  {REMOTE_LOCATION_LABEL}
                </span>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Mission à distance — aucun déplacement.
                </p>
              </InfoRow>
            ) : (
              <>
                <InfoRow
                  icon={<MapPin className="h-4 w-4 text-whatsapp" />}
                  label="Adresse"
                >
                  {jobLocationLabel(job)}
                </InfoRow>
                {region && (
                  <InfoRow
                    icon={<Building2 className="h-4 w-4 text-whatsapp" />}
                    label="Ville"
                  >
                    {region}
                  </InfoRow>
                )}
              </>
            )}
          </Section>

          {job.description && (
            <Section title="Description">
              <FormattedText text={job.description} className="text-foreground" />
            </Section>
          )}

          {/* The employer's extra instructions — meeting point, what to bring,
              who to ask for. The API has always sent this; the client dropped
              it in the mapping, so a worker turned up without ever seeing it.
              Its own section rather than appended to the description: the
              employer wrote it as a separate, practical note. */}
          {job.note && (
            <Section title="Précisions du recruteur">
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {job.note}
              </p>
            </Section>
          )}

          {/* Employer */}
          {job.employer && (
            <Section title="Recruteur">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  {job.employer.avatarUrl && (
                    <AvatarImage
                      src={job.employer.avatarUrl}
                      alt={`${job.employer.firstName} ${job.employer.lastName}`}
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback className="bg-muted text-sm font-semibold text-muted-foreground">
                    {`${job.employer.firstName?.[0] ?? ""}${
                      job.employer.lastName?.[0] ?? ""
                    }`.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {job.employer.firstName} {job.employer.lastName}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                    {job.employer.ratingAvg != null && (
                      <span className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        {job.employer.ratingAvg.toFixed(1)}
                        {job.employer.ratingCount > 0 &&
                          ` (${job.employer.ratingCount})`}
                      </span>
                    )}
                    {job.employer.reliabilityScore != null && (
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="h-4 w-4 text-whatsapp" />
                        Fiabilité {job.employer.reliabilityScore}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Section>
          )}

          {/* One banner, not two: the account status is the blocking problem
              whenever both apply — clearing KYC changes nothing while the
              account is suspended. */}
          {accountBlocked && accountReason ? (
            <AccountNotice reason={accountReason} className="mb-3" />
          ) : (
            blocked && reason && <KycNotice reason={reason} className="mb-3" />
          )}

          {/* Right after applying: the employer's answer is what the worker
              waits for, and a reply missed for an hour can lose the job. */}
          {job.applicationState === "LIVE" && (
            <div className="mb-3">
              <PushPrompt message="Soyez prévenu(e) dès que l'employeur répond, même quand Rabotka est fermé." />
            </div>
          )}

          {/* Pinned to the bottom of the scroll area: on a long offer the
              button used to sit below the description and the recruiter, so
              the one thing to do here was off screen. Only the button and its
              one-line hint stick — the notices above are too tall to cover
              the offer with. */}
          {/* `-bottom-6`: AppShell pads <main> 24px at the bottom, and a
              sticky element stops at its container's padding edge — at
              `bottom-0` the offer showed through under the button. */}
          <div className="sticky -bottom-6 -mx-4 bg-background px-4 pb-4 pt-3">
            {button.kind === "view-application" ? (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate(button.to)}
              >
                {button.label}
              </Button>
            ) : (
              <Button
                className="w-full bg-whatsapp text-white hover:bg-whatsapp active:bg-whatsapp-dark"
                disabled={button.kind === "blocked" || apply.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                {apply.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {button.label}
              </Button>
            )}
            {button.kind === "blocked" && button.hint && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {button.hint}
              </p>
            )}
          </div>

          <ApplyConfirmDrawer
        jobOfferId={job.id}
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={job.title}
            employmentType={job.employmentType}
            scheduledAt={job.scheduledAt}
            address={jobLocationLabel(job)}
            amount={job.amount}
            currency={job.currency}
            isPending={apply.isPending}
            onConfirm={(answers, cv) =>
              apply.mutate(
                { jobOfferId: job.id, answers, cv },
                { onSuccess: () => setConfirmOpen(false) },
              )
            }
          />
        </div>
      )}
    </div>
  );
}

const Section = ({
  title,
  children,
}: Readonly<{ title: string; children: React.ReactNode }>) => (
  <section className="rounded-xl bg-card p-4 shadow-soft">
    <p className="mb-3 text-xs font-medium text-muted-foreground">
      {title}
    </p>
    {children}
  </section>
);

const InfoRow = ({
  icon,
  label,
  children,
}: Readonly<{
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}>) => (
  <div className="flex items-start gap-3 py-1.5">
    <div className="mt-0.5 shrink-0">{icon}</div>
    <div className="min-w-0 flex-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{children}</p>
    </div>
  </div>
);
