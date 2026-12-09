import { useState } from "react";
import { FormattedText } from "@/components/common/formatted-text";
import { jobLocationDetail, REMOTE_LOCATION_LABEL } from "@/lib/job-location";
import {
  EMPLOYMENT_TYPE_LABELS,
  isCompletable,
  isMissionNotStarted,
} from "@/lib/employment-type";
import { useNavigate, useParams } from "react-router";
import { ApplicationInterviews } from "@/features/interview/application-interviews";
import {
  Calendar,
  Coins,
  FileText,
  FileX,
  Globe,
  MapPin,
  Star,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/query-error-state";
import { CompleteMissionDrawer } from "@/components/common/complete-mission-drawer";
import { PdfDownloadLink } from "@/components/common/pdf-download-link";
import { useWorkerMission } from "@/hooks/use-worker-mission";
import { useWorkerUnlock } from "@/hooks/use-worker-unlock";
import { useCompleteWorkerMission } from "@/hooks/use-complete-worker-mission";
import {
  useCancelWorkerMission,
  useCancellationPreview,
} from "@/hooks/use-cancel-worker-mission";
import { CancelApplicationDrawer } from "@/features/jobs/components/cancel-application-drawer";
import {
  ScreenHeader,
  StatusChip,
  APPLICATION_STATUS_LABELS,
  getApplicationStatusChipClass,
} from "@/features/employer";
import { contractDownloadUrl } from "@/lib/api/profile-controller";
import { cn, formatDateTime, formatOfferAmount } from "@/lib/utils";

const COMPLETABLE_STATUSES = new Set(["ACCEPTED", "STARTED", "END"]);

/**
 * States a worker may still withdraw from. Mirrors ApplicationService.cancel()'s
 * own guard — the backend re-checks authoritatively; this only decides whether
 * to offer the action.
 */
const CANCELLABLE_STATUSES = new Set([
  "PENDING",
  "VIEWED",
  "WAITING_PAYMENT",
  "ACCEPTED",
]);

export default function WorkerMissionDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const {
    data: mission,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useWorkerMission(id);
  const complete = useCompleteWorkerMission();
  // Who has paid which half — the mission itself cannot say.
  const { data: unlock } = useWorkerUnlock(id);
  const [rateOpen, setRateOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const { mutate: cancelMission, isPending: isCancelling } =
    useCancelWorkerMission();
  // Only fetched while the dialog is open — no extra request on page load.
  const { data: cancelPreview, isLoading: isPreviewLoading } =
    useCancellationPreview(id, cancelOpen);

  const goBack = () => navigate(-1);

  // Once hired the item is a "mission"; otherwise it's still a "candidature".
  const engaged = mission
    ? COMPLETABLE_STATUSES.has(mission.applicationStatus)
    : true;
  const title = engaged ? "Détail de la mission" : "Détail de la candidature";

  // Only a one-off gig is ever "finished" by its worker. A CDI, CDD or stage
  // is ongoing — there is no moment the worker could confirm, and the API
  // refuses it — so the two actions differ by type. On a MISSION this both
  // completes and rates; on the others the employer already closed the offer by
  // confirming the hire, and this rates only.
  const completesOnRate =
    !!mission && isCompletable(mission.jobOffer.employmentType);

  const canRate =
    !!mission &&
    !mission.ratedEmployer &&
    // A MISSION can be confirmed from ACCEPTED onward — that act is the
    // confirmation. An ongoing engagement has nothing to confirm, so it is
    // rateable only once the employer has closed it and the worker is at END.
    (completesOnRate
      ? COMPLETABLE_STATUSES.has(mission.applicationStatus)
      : mission.applicationStatus === "END");

  // Shown but disabled until the mission's date: the reminder lands here the
  // day before, and finishing a job that hasn't happened is not reversible.
  const notStartedYet =
    completesOnRate &&
    isMissionNotStarted(
      mission.applicationStatus,
      mission.jobOffer.scheduledAt,
    );

  const cancellable =
    !!mission && CANCELLABLE_STATUSES.has(mission.applicationStatus);

  // WAITING_PAYMENT means the *unlock* is incomplete, not that this worker
  // still owes anything — the application sits there until both sides have
  // paid. So the button has to key off the worker's own side, or someone who
  // has already paid is invited to pay again and gets a 400 for it. The
  // employer's screen has had this guard on `employerPaid` all along; the
  // worker's never got the mirror image.
  const workerPaid = unlock?.unlock?.workerPaid === true;
  const awaitingPayment =
    !!mission &&
    mission.applicationStatus === "WAITING_PAYMENT" &&
    !workerPaid;
  const waitingOnEmployer =
    !!mission &&
    mission.applicationStatus === "WAITING_PAYMENT" &&
    workerPaid;

  const handleCancel = (reason?: string) => {
    if (!id) return;
    cancelMission(
      { id, reason },
      {
        onSuccess: () => {
          setCancelOpen(false);
          goBack();
        },
      },
    );
  };

  const handleRate = (score: number) => {
    if (!id) return;
    complete.mutate(
      { id, score, completes: completesOnRate },
      { onSuccess: () => setRateOpen(false) },
    );
  };

  return (
    <div className="flex min-h-screen flex-col">
      <ScreenHeader title={title} onBack={goBack} />

      {isLoading && (
        <div className="space-y-4 px-4 py-4">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      )}

      {/* Deleted, or its offer was archived: retrying cannot bring it back. */}
      {!isLoading && !isError && mission === null && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
          <div className="bg-muted flex size-14 items-center justify-center rounded-full">
            <FileX className="text-muted-foreground size-7" />
          </div>
          <div className="space-y-1">
            <p className="text-foreground text-sm font-medium">
              Cette candidature n'est plus disponible.
            </p>
            <p className="text-muted-foreground max-w-xs text-xs">
              L'offre ou la candidature a été retirée de Rabotka.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate("/mes-candidatures", { replace: true })}
          >
            Voir mes candidatures
          </Button>
        </div>
      )}

      {!isLoading && (isError || mission === undefined) && (
        <QueryErrorState
          className="flex-1"
          message="Impossible de charger cette mission."
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}

      {!isLoading && mission && (
        <div className="space-y-4 px-4 py-4">
          {/* An interview the business proposed: what to answer first. */}
          <ApplicationInterviews applicationId={id} />

          {/* Title + status */}
          <div className="rounded-xl bg-card p-4 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 flex-1 text-lg font-bold leading-snug text-foreground">
                {mission.jobOffer.title}
              </h2>
              <StatusChip
                className={cn(
                  "shrink-0",
                  getApplicationStatusChipClass(mission.applicationStatus),
                )}
              >
                {APPLICATION_STATUS_LABELS[mission.applicationStatus] ??
                  mission.applicationStatus}
              </StatusChip>
            </div>
          </div>

          {/* Key info */}
          <Section title="Informations">
            {mission.jobOffer.amount != null && (
              <InfoRow
                icon={<Coins className="h-4 w-4 text-whatsapp" />}
                label="Rémunération"
              >
                <span className="font-medium text-foreground">
                  {formatOfferAmount(mission.jobOffer.amount, mission.jobOffer.currency)}
                </span>
              </InfoRow>
            )}
            <InfoRow
              icon={<FileText className="h-4 w-4 text-whatsapp" />}
              label="Type de contrat"
            >
              {EMPLOYMENT_TYPE_LABELS[mission.jobOffer.employmentType] ??
                mission.jobOffer.employmentType}
            </InfoRow>
            {mission.jobOffer.scheduledAt && (
              <InfoRow
                icon={<Calendar className="h-4 w-4 text-whatsapp" />}
                label="Date de clôture"
              >
                {formatDateTime(mission.jobOffer.scheduledAt)}
              </InfoRow>
            )}
            {/* A remote mission has no address to travel to, so it says so
                rather than printing a placeholder where a street should be.
                The rest of the location only started arriving with this change:
                `is_remote`, `city` and `country_name` were not selected, so
                `jobLocationDetail` had nothing but a null address to work with
                and fell through to "Lieu non précisé" on every mission —
                including remote ones and ones whose city we knew. */}
            {mission.jobOffer.isRemote ? (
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
              <InfoRow
                icon={<MapPin className="h-4 w-4 text-whatsapp" />}
                label="Adresse"
              >
                {jobLocationDetail(mission.jobOffer)}
              </InfoRow>
            )}
          </Section>

          {/* Description */}
          {mission.jobOffer.description && (
            <Section title="Description">
              <FormattedText text={mission.jobOffer.description} className="text-foreground" />
            </Section>
          )}

          {/* The employer's practical instructions — meeting point, what to
              bring, who to ask for. Its own section, as on the offer screen:
              the employer wrote it separately from the description. */}
          {mission.jobOffer.note && (
            <Section title="Précisions du recruteur">
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {mission.jobOffer.note}
              </p>
            </Section>
          )}

          {/* What you answered to the recruiter's questions, as they read it. */}
          {mission.answers && mission.answers.length > 0 && (
            <Section title="Vos réponses">
              <dl className="space-y-3 text-sm">
                {mission.answers.map((answer) => (
                  <div key={answer.label}>
                    <dt className="text-muted-foreground">{answer.label}</dt>
                    <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-foreground">
                      {answer.kind === "VOICE"
                        ? "Réponse vocale envoyée"
                        : answer.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          {/* Employer. Laid out like the offer screen's card — this one showed
              a bare name, because `avatar_url` was never selected server-side
              and there was nothing to render. */}
          <Section title="Recruteur">
            <div className="flex items-center gap-3">
              <Avatar className="h-12 w-12">
                {mission.employer.avatarUrl && (
                  <AvatarImage
                    src={mission.employer.avatarUrl}
                    alt={`${mission.employer.firstName} ${mission.employer.lastName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="bg-muted text-sm font-semibold text-muted-foreground">
                  {`${mission.employer.firstName?.[0] ?? ""}${
                    mission.employer.lastName?.[0] ?? ""
                  }`.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {mission.employer.firstName} {mission.employer.lastName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {mission.employer.ratingAvg != null && (
                    <span className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      {mission.employer.ratingAvg.toFixed(1)}
                      {mission.employer.ratingCount > 0 &&
                        ` (${mission.employer.ratingCount})`}
                    </span>
                  )}
                  {mission.employer.reliabilityScore != null && (
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4 text-whatsapp" />
                      Fiabilité {mission.employer.reliabilityScore}%
                    </span>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* Contract */}
          {mission.contractId && (
            <PdfDownloadLink
              href={contractDownloadUrl(mission.contractId)}
              title="Contrat de la mission"
            />
          )}

          {/* Action / rated state. The label has to match what the tap does:
              on a MISSION it confirms the work is finished as well as rating,
              on an ongoing engagement it only rates — the employer already
              closed the offer. */}
          {canRate && (
            <div className="space-y-1.5">
              <Button
                className="w-full bg-whatsapp text-white hover:bg-whatsapp active:bg-whatsapp-dark"
                disabled={notStartedYet}
                onClick={() => {
                  if (!notStartedYet) setRateOpen(true);
                }}
              >
                {completesOnRate
                  ? "Terminer & noter le recruteur"
                  : "Noter le recruteur"}
              </Button>
              {notStartedYet && mission.jobOffer.scheduledAt && (
                <p className="text-center text-xs text-muted-foreground">
                  Disponible à partir du{" "}
                  {formatDateTime(mission.jobOffer.scheduledAt)}
                </p>
              )}
            </div>
          )}

          {mission.ratedEmployer && (
            <div className="flex items-center justify-center rounded-xl bg-whatsapp/10 p-4 text-sm font-medium text-whatsapp">
              Vous avez noté le recruteur
            </div>
          )}

          {/* Pay my share of the contact unlock */}
          {awaitingPayment && (
            <Button
              className="w-full bg-whatsapp text-white hover:bg-whatsapp active:bg-whatsapp-dark"
              onClick={() => navigate(`/applications/${id}/paiement`)}
            >
              Payer ma part et recevoir le contact
            </Button>
          )}

          {/* Already paid, waiting on the other side. Mirrors the employer's
              screen, which has said this since it was built. */}
          {waitingOnEmployer && (
            <div className="rounded-xl bg-whatsapp/10 p-4 text-center text-sm text-muted-foreground">
              Vous avez réglé votre part. Les coordonnées vous seront envoyées
              par WhatsApp dès que le recruteur aura payé la sienne.
            </div>
          )}

          {/* Withdraw — previously only possible over WhatsApp */}
          {cancellable && (
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => setCancelOpen(true)}
            >
              Annuler ma candidature
            </Button>
          )}
        </div>
      )}

      <CancelApplicationDrawer
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        offerTitle={mission?.jobOffer.title ?? ""}
        preview={cancelPreview}
        isPreviewLoading={isPreviewLoading}
        isPending={isCancelling}
        onConfirm={handleCancel}
      />

      <CompleteMissionDrawer
        open={rateOpen}
        onOpenChange={setRateOpen}
        title="Noter le recruteur"
        subtitle={
          mission
            ? `Votre expérience avec ${mission.employer.firstName} ${mission.employer.lastName}`
            : undefined
        }
        submitLabel="Envoyer ma note"
        onSubmit={handleRate}
        isPending={complete.isPending}
      />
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
