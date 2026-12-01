import { useState } from "react";
import { FormattedText } from "@/components/common/formatted-text";
import { jobLocationDetail } from "@/lib/job-location";
import { EMPLOYMENT_TYPE_LABELS, closesOnFill } from "@/lib/employment-type";
import { useNavigate, useParams } from "react-router";
import { tapFeedback } from "@/lib/haptics";
import {
  Calendar,
  MapPin,
  Coins,
  Hash,
  StickyNote,
  RefreshCw,
  Pencil,
  Trash2,
  Star,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/query-error-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/features/portfolio/components/confirm-dialog";
import { CompleteMissionDrawer } from "@/components/common/complete-mission-drawer";
import { PdfDownloadLink } from "@/components/common/pdf-download-link";
import { contractDownloadUrl } from "@/lib/api/profile-controller";
import { useJobOffer } from "@/hooks/use-job-offer";
import { useJobOfferApplications } from "@/hooks/use-job-offer-applications";
import { useRepublishJobOffer } from "@/hooks/use-republish-job-offer";
import { RepublishOfferDialog } from "@/features/employer/components/republish-offer-dialog";
import { SeatsRadial } from "@/features/employer/components/seats-radial";
import { useDeleteJobOffer } from "@/hooks/use-delete-job-offer";
import { useRateWorker } from "@/hooks/use-rate-worker";
import { useConfirmHire } from "@/hooks/use-confirm-hire";
import { useKycGate } from "@/hooks/use-kyc-gate";
import { KycNotice } from "@/features/kyc";
import { useAccountGate } from "@/hooks/use-account-gate";
import { AccountNotice } from "@/features/account";
import {
  ScreenHeader,
  StatusChip,
  jobStatusLabel,
  JOB_STATUS_CHIP_CLASSES,
  PAYMENT_FLOW_LABELS,
  APPLICATION_STATUS_LABELS,
  getApplicationStatusChipClass,
} from "@/features/employer";
import type { JobOfferWorkerItem } from "@/lib/api/job-offer-controller";
import { cn, formatDateTime, formatOfferAmount } from "@/lib/utils";
import {
  isOfferDeletable,
  waitingApplicantCount,
} from "@/lib/job-offer-delete";

export default function MissionDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const {
    data: offer,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useJobOffer(id);
  const { data: workers, isLoading: workersLoading } =
    useJobOfferApplications(id);
  const { mutate: deleteOffer, isPending: isDeleting } = useDeleteJobOffer();
  const { mutate: republishOffer, isPending: isRepublishing } =
    useRepublishJobOffer();
  const rate = useRateWorker();
  const { mutate: confirmHire, isPending: isConfirmingHire } =
    useConfirmHire();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [republishOpen, setRepublishOpen] = useState(false);
  const [rateTarget, setRateTarget] = useState<JobOfferWorkerItem | null>(
    null,
  );

  const goBack = () => navigate(-1);

  // An offer can be removed while nobody is engaged on it — see
  // isOfferDeletable. Waiting candidates are closed with it and notified.
  const applicationStatuses = workers?.map((w) => w.status) ?? [];
  const deletable =
    !!offer &&
    offer.acceptedCount === 0 &&
    !workersLoading &&
    isOfferDeletable(offer.status, applicationStatuses);
  const waitingCount = waitingApplicantCount(applicationStatuses);

  // The employer rates; they no longer close anything. Only a worker who has
  // confirmed their own mission (application → END) can be rated, which is the
  // same rule the API enforces — showing the button earlier would just produce
  // a 400 saying the worker has not confirmed yet.
  const ratableWorkers =
    workers?.filter((w) => w.status === "END" && !w.ratedByEmployer) ?? [];
  // No longer gated on the type. A CDD/CDI/STAGE reaches END too now — not by
  // its worker confirming the work is done, which never happens on an ongoing
  // engagement, but by this employer confirming the hire, which closes the
  // offer. Reaching END is the only condition that ever mattered.
  const ratable = !!offer && ratableWorkers.length > 0;

  // An ongoing engagement stops recruiting once its positions are taken, and
  // then waits on the employer to say the hire actually stuck. That is what
  // closes it and opens the rating in both directions — so without this button
  // the offer sits in FILLED and nobody can rate anyone.
  const confirmable =
    !!offer && offer.status === "FILLED" && closesOnFill(offer.employmentType);
  // Everyone rateable already has been — say so, rather than just showing an
  // empty space where the button used to be.
  const allRated =
    !!offer &&
    !ratable &&
    (workers?.some((w) => w.status === "END" && w.ratedByEmployer) ?? false);

  // Only an expired offer can be reopened. The backend re-checks.
  // Republishing puts a live offer back on the market, so it needs the same KYC
  // gate as creating one — otherwise it is a way around /job-offers/new.
  const { blocked: kycBlocked, reason: kycReason } = useKycGate();
  // …and the account gate too: the server refused a suspended employer here
  // only after this button was pressed, and until now not even then.
  const { blocked: accountBlocked, reason: accountReason } = useAccountGate();
  const cannotRepublish = accountBlocked || kycBlocked;
  const republishable = !!offer && offer.status === "EXPIRED";
  // Editable while still recruiting from scratch. The backend re-checks, and
  // tells the candidates when the pay, date or place changes.
  const editable = !!offer && offer.status === "ACTIVE" && !accountBlocked;

  const handleDelete = () => {
    if (!id) return;
    deleteOffer(id, {
      onSuccess: () => {
        setConfirmOpen(false);
        // To the offers list, replacing this page: back would otherwise
        // return to an offer that no longer exists.
        navigate("/jobs", { replace: true });
      },
    });
  };

  const handleRepublish = (scheduledAt: string) => {
    if (!id) return;
    republishOffer(
      { id, scheduledAt },
      { onSuccess: () => setRepublishOpen(false) },
    );
  };

  const handleRate = (score: number, note?: string) => {
    if (!id || !rateTarget) return;
    rate.mutate(
      { applicationId: rateTarget.applicationId, offerId: id, score, note },
      { onSuccess: () => setRateTarget(null) },
    );
  };

  return (
    <div className="flex min-h-screen flex-col">
      <ScreenHeader title="Détail de l'offre" onBack={goBack} />

      {isLoading && <DetailSkeleton />}

      {!isLoading && (isError || !offer) && (
        <QueryErrorState
          className="flex-1"
          message="Impossible de charger cette mission."
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}

      {!isLoading && offer && (
        <div className="space-y-4 px-4 py-4">
          {/* Title + status */}
          <div className="rounded-xl shadow-soft bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 flex-1 text-lg font-bold leading-snug text-foreground">
                {offer.title}
              </h2>
              <StatusChip
                className={cn("shrink-0", JOB_STATUS_CHIP_CLASSES[offer.status])}
              >
                {jobStatusLabel(offer.status, offer.employmentType)}
              </StatusChip>
            </div>

            {offer.status !== "COMPLETED" && (
              <SeatsRadial
                className="mt-3"
                filled={offer.acceptedCount}
                total={offer.quantity}
              />
            )}
          </div>

          {/* On an ongoing engagement the offer waits here: the positions are
              taken, and only the employer can say the hire actually stuck.
              Confirming closes the offer and opens the rating both ways. */}
          {confirmable && (
            <div className="bg-card space-y-3 rounded-xl px-4 py-4 shadow-soft">
              <p className="text-sm text-muted-foreground">
                Tous les postes sont pourvus. Confirmez l'embauche pour clôturer
                l'offre et noter {offer.quantity > 1 ? "les" : "le"}{" "}
                travailleur{offer.quantity > 1 ? "s" : ""}.
              </p>
              <Button
                className="w-full bg-whatsapp text-white hover:bg-whatsapp-dark"
                disabled={isConfirmingHire}
                onClick={() => id && confirmHire(id)}
              >
                {isConfirmingHire ? "Confirmation…" : "Confirmer l'embauche"}
              </Button>
            </div>
          )}

          {/* Rate the worker. On a MISSION the offer closes on its own once
              every hired worker has confirmed — that is the worker's call, not
              this one. On the other types the confirmation above is what
              closed it. */}
          {ratable && (
            <Button
              className="w-full bg-whatsapp text-white hover:bg-whatsapp-dark"
              onClick={() => setRateTarget(ratableWorkers[0])}
            >
              Noter le travailleur
            </Button>
          )}

          {allRated && (
            <div className="bg-card flex items-center justify-center gap-2 rounded-xl px-4 py-3 shadow-soft">
              <Star className="h-4 w-4 fill-whatsapp text-whatsapp" />
              <span className="text-sm font-medium text-foreground">
                Travailleur noté
              </span>
            </div>
          )}

          {/* Key info */}
          <Section title="Informations">
            <InfoRow icon={<Coins className="h-4 w-4 text-whatsapp" />} label="Rémunération">
              <span className="font-medium text-foreground">
                {formatOfferAmount(offer.amount, offer.currency)}
              </span>{" "}
              {PAYMENT_FLOW_LABELS[offer.paymentFlow] ?? ""}
            </InfoRow>
            <InfoRow
              icon={<FileText className="h-4 w-4 text-whatsapp" />}
              label="Type de contrat"
            >
              {EMPLOYMENT_TYPE_LABELS[offer.employmentType] ??
                offer.employmentType}
            </InfoRow>
            {offer.scheduledAt && (
              <InfoRow
                icon={<Calendar className="h-4 w-4 text-whatsapp" />}
                label="Date de clôture"
              >
                {formatDateTime(offer.scheduledAt)}
              </InfoRow>
            )}
            <InfoRow
              icon={<MapPin className="h-4 w-4 text-whatsapp" />}
              label="Adresse"
            >
              {jobLocationDetail(offer)}
            </InfoRow>
            <InfoRow
              icon={<Hash className="h-4 w-4 text-whatsapp" />}
              label="Référence"
            >
              {offer.reference}
            </InfoRow>
          </Section>

          {/* Description */}
          {offer.description && (
            <Section title="Description">
              <FormattedText text={offer.description} className="text-foreground" />
            </Section>
          )}

          {/* Note */}
          {offer.note && (
            <Section title="Note">
              <p className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="whitespace-pre-line">{offer.note}</span>
              </p>
            </Section>
          )}

          {/* Workers on this mission */}
          {(workersLoading || (workers && workers.length > 0)) && (
            <Section
              title={`Travailleurs${workers ? ` (${workers.length})` : ""}`}
            >
              {workersLoading ? (
                <div className="grid grid-cols-2 gap-4">
                  <Skeleton className="h-28 w-full rounded-xl" />
                  <Skeleton className="h-28 w-full rounded-xl" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-6">
                  {workers?.map((w) => (
                    <WorkerCard key={w.applicationId} item={w} />
                  ))}
                </div>
              )}
            </Section>
          )}

          {/* Contracts — one per hired worker that has one */}
          {workers?.some((w) => w.contractId) && (
            <div className="space-y-2">
              <p className="px-1 text-xs font-medium text-muted-foreground">
                Contrats
              </p>
              {workers
                .filter((w) => w.contractId)
                .map((w) => (
                  <PdfDownloadLink
                    key={w.applicationId}
                    href={contractDownloadUrl(w.contractId as string)}
                    title={`Contrat — ${w.worker.firstName} ${w.worker.lastName}`}
                  />
                ))}
            </div>
          )}

          {/* Republish — the expiry notification's action, now on web too */}
          {republishable && cannotRepublish && (
            <>
              {accountBlocked && accountReason ? (
                <AccountNotice reason={accountReason} />
              ) : (
                kycReason && <KycNotice reason={kycReason} />
              )}
            </>
          )}
          {republishable && (
            <Button
              variant="outline"
              className="w-full"
              disabled={cannotRepublish}
              onClick={() => setRepublishOpen(true)}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Republier l'offre
            </Button>
          )}

          {editable && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate(`/job-offers/${id}/edit`)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Modifier l'offre
            </Button>
          )}

          {/* Delete — only while the offer is still removable */}
          {deletable && (
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Supprimer l'offre
            </Button>
          )}
        </div>
      )}

      <RepublishOfferDialog
        open={republishOpen}
        onOpenChange={setRepublishOpen}
        offerTitle={offer?.title ?? ""}
        isPending={isRepublishing}
        onConfirm={handleRepublish}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Supprimer cette offre ?"
        description={
          waitingCount > 0
            ? `${waitingCount} candidat${waitingCount > 1 ? "s" : ""} en attente ${waitingCount > 1 ? "seront prévenus" : "sera prévenu"} que l'offre est fermée. Cette action est irréversible.`
            : "Cette action est irréversible."
        }
        actionLabel="Supprimer"
        onConfirm={handleDelete}
        isPending={isDeleting}
      />

      <CompleteMissionDrawer
        open={!!rateTarget}
        onOpenChange={(o) => !o && setRateTarget(null)}
        title="Noter le travailleur"
        subtitle={
          rateTarget
            ? `Notez ${rateTarget.worker.firstName} ${rateTarget.worker.lastName}`
            : undefined
        }
        onSubmit={handleRate}
        isPending={rate.isPending}
      />
    </div>
  );
}

const Section = ({
  title,
  children,
}: Readonly<{ title: string; children: React.ReactNode }>) => (
  <section className="rounded-xl shadow-soft bg-card p-4">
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
      <p className={cn("text-sm text-foreground")}>{children}</p>
    </div>
  </div>
);

/**
 * One hired or applying worker. The whole tile opens their profile — the
 * employer-side worker page, which takes an id and works for any worker, not
 * only recommended ones. It was a dead tile before: the natural next question
 * about a worker on your offer is "who is this person", and nothing answered it.
 */
const WorkerCard = ({ item }: Readonly<{ item: JobOfferWorkerItem }>) => {
  const navigate = useNavigate();
  const { worker } = item;
  const initials =
    `${worker.firstName?.[0] ?? ""}${worker.lastName?.[0] ?? ""}`.toUpperCase();
  return (
    <button
      type="button"
      onClick={() => {
        tapFeedback();
        navigate(`/recommandations/${worker.id}`);
      }}
      aria-label={`Voir le profil de ${worker.firstName} ${worker.lastName}`}
      className="flex flex-col items-center gap-2 rounded-xl p-1 text-center transition active:scale-[0.97] active:bg-muted/50 motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      <Avatar className="size-16">
        {worker.avatarUrl && (
          <AvatarImage
            src={worker.avatarUrl}
            alt={`${worker.firstName} ${worker.lastName}`}
            className="object-cover"
          />
        )}
        <AvatarFallback className="bg-muted text-sm font-semibold text-muted-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>

      <p className="w-full min-w-0 truncate text-sm font-semibold text-foreground">
        {worker.firstName} {worker.lastName}
      </p>

      {/* Contact is delivered on WhatsApp — never shown in-app. Show status. */}
      <StatusChip className={getApplicationStatusChipClass(item.status)}>
        {APPLICATION_STATUS_LABELS[item.status] ?? item.status}
      </StatusChip>
    </button>
  );
};

const DetailSkeleton = () => (
  <div className="space-y-4 px-4 py-4">
    <Skeleton className="h-28 w-full rounded-xl" />
    <Skeleton className="h-40 w-full rounded-xl" />
    <Skeleton className="h-24 w-full rounded-xl" />
  </div>
);
