import { useState } from "react";
import { jobLocationDetail } from "@/lib/job-location";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/employment-type";
import { useNavigate, useParams } from "react-router";
import {
  Ban,
  Calendar,
  ChevronRight,
  MapPin,
  Coins,
  ShieldCheck,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/query-error-state";
import { ConfirmDialog } from "@/features/portfolio/components/confirm-dialog";
import { StartChatButton } from "@/features/discussions/components/start-chat-button";
import { chattableApplicationId } from "@/features/discussions/chattable";
import {
  useApplication,
  useAcceptApplication,
  useRejectApplication,
} from "@/hooks/use-application";
import {
  ScreenHeader,
  ApplicantLinkedinLine,
  APPLICATION_STATUS_LABELS,
  getApplicationStatusVariant,
  isClosedToNewCandidates,
  closedToCandidatesReason,
} from "@/features/employer";
import type { ApplicationDetailApplication } from "@/lib/api/application-controller";
import { formatDate, formatOfferAmount } from "@/lib/utils";
import { useDisplayCurrency } from "@/hooks/use-display-currency";

export default function ApplicationDetail() {
  const navigate = useNavigate();
  const { id = "" } = useParams<{ id: string }>();
  const { data, isLoading, isError, isFetching, refetch } = useApplication(id);

  const accept = useAcceptApplication(id);
  const reject = useRejectApplication(id);
  const [confirmReject, setConfirmReject] = useState(false);
  const [confirmAccept, setConfirmAccept] = useState(false);
  // The fee in the employer's own currency (dollars in the DRC).
  const { price } = useDisplayCurrency(
    data?.quote ? [data.quote.employerFee] : [],
  );

  const goToPayment = () => navigate(`/received-applications/${id}/payment`);

  // The offer, not just the candidature, decides whether accepting is possible:
  // a FILLED offer rejects any further accept with a 409. Without this the
  // button stayed live and the failure only surfaced on the payment screen.
  const offerStatus = data?.application.jobOffer.status;
  const offerClosed = offerStatus ? isClosedToNewCandidates(offerStatus) : false;
  // No employmentType on this endpoint's offer shape, so this falls back to the
  // MISSION wording. Only reachable if the offer closes while an employer is
  // looking at one of its applications, and the sentence is still true.
  const closedReason = offerStatus ? closedToCandidatesReason(offerStatus) : null;

  const pendingDecision =
    data?.application.status === "PENDING" ||
    data?.application.status === "VIEWED";

  // Accepting is now committed here, behind a confirmation, rather than as a
  // side effect of opening the payment URL — the employer sees the fee and the
  // worker is only notified once they have actually agreed.
  const handleAccept = () =>
    accept.mutate(undefined, {
      onSuccess: () => {
        setConfirmAccept(false);
        goToPayment();
      },
    });

  return (
    <div className="flex min-h-screen flex-col">
      <ScreenHeader title="Candidature" onBack={() => navigate(-1)} />

      {isLoading && <DetailSkeleton />}

      {!isLoading && (isError || !data) && (
        <QueryErrorState
          className="flex-1"
          message="Impossible de charger cette candidature."
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}

      {!isLoading && data && (
        <div className="space-y-4 px-4 py-4">
          <WorkerCard app={data.application} workerSlug={data.workerSlug} />

          <OfferCard
            app={data.application}
            onOpen={() => navigate(`/job-offers/${data.application.jobOffer.id}`)}
          />

          {pendingDecision && (
            <>
              {/* Refusing stays available on a closed offer — declining a
                  candidate you can no longer hire is still a real decision. */}
              {offerClosed && closedReason && (
                <div className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Vous ne pouvez plus accepter cette candidature
                  </p>
                  <p className="mt-1">{closedReason}</p>
                </div>
              )}

              <div className="flex gap-3">
                {!offerClosed && (
                  <Button
                    className="flex-1"
                    onClick={() => setConfirmAccept(true)}
                  >
                    Accepter
                  </Button>
                )}
                <Button
                  variant="destructive-soft"
                  className="flex-1"
                  onClick={() => setConfirmReject(true)}
                >
                  Refuser
                </Button>
              </div>
            </>
          )}

          {data.application.status === "WAITING_PAYMENT" &&
            !data.unlock?.employerPaid && (
              <Button
                className="w-full"
                onClick={goToPayment}
              >
                Finaliser le paiement
              </Button>
            )}

          {data.application.status === "WAITING_PAYMENT" &&
            data.unlock?.employerPaid && (
              <div className="rounded-xl bg-whatsapp/10 p-4 text-center text-sm text-muted-foreground">
                Vous avez réglé votre part. Les coordonnées vous seront envoyées
                par WhatsApp dès que le travailleur aura payé sa part.
              </div>
            )}

          {data.application.status === "ACCEPTED" && (
            <div className="rounded-xl bg-whatsapp/10 p-4 text-center text-sm text-muted-foreground">
              Candidature acceptée. Les coordonnées sont partagées par WhatsApp
              une fois les deux parties payées.
            </div>
          )}

          {data.application.status === "REJECTED" && (
            <div className="rounded-xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
              Vous avez refusé cette candidature.
            </div>
          )}

          {data.application.status === "CANCELLED" && (
            <CancellationCard app={data.application} />
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmAccept}
        onOpenChange={setConfirmAccept}
        title="Accepter cette candidature ?"
        confirmVariant="whatsapp"
        description={
          <>
            {data?.quote ? (
              <>
                Des frais de déverrouillage de{" "}
                <span className="font-semibold text-foreground">
                  {price(data.quote.employerFee)}
                </span>{" "}
                vous seront demandés à l'étape suivante pour recevoir les
                coordonnées
                {data.quote.walletBalance < data.quote.employerFee
                  ? " (solde de votre portefeuille insuffisant)"
                  : ""}
                .{" "}
              </>
            ) : (
              <>
                Des frais de déverrouillage vous seront demandés à l'étape
                suivante pour recevoir les coordonnées.{" "}
              </>
            )}
            Le travailleur sera notifié de votre décision.
          </>
        }
        actionLabel="Accepter"
        isPending={accept.isPending}
        onConfirm={handleAccept}
      />

      <ConfirmDialog
        open={confirmReject}
        onOpenChange={setConfirmReject}
        title="Refuser la candidature ?"
        description="Le travailleur sera notifié. Cette action est définitive."
        actionLabel="Refuser"
        isPending={reject.isPending}
        onConfirm={() =>
          reject.mutate(undefined, {
            onSuccess: () => setConfirmReject(false),
          })
        }
      />
    </div>
  );
}

const WorkerCard = ({
  app,
  workerSlug,
}: Readonly<{
  app: ApplicationDetailApplication;
  /** Absent for a worker with no public portfolio — then there is no profile
      to open, and the button is not drawn rather than drawn dead. */
  workerSlug: string | null;
}>) => {
  const navigate = useNavigate();
  const { worker, status } = app;
  const initials =
    `${worker.firstName?.[0] ?? ""}${worker.lastName?.[0] ?? ""}`.toUpperCase();
  return (
    <div className="rounded-xl shadow-soft bg-card p-4">
      <div className="flex items-center gap-3">
        <Avatar className="h-14 w-14 shrink-0">
          {worker.avatarUrl && (
            <AvatarImage
              src={worker.avatarUrl}
              alt={`${worker.firstName} ${worker.lastName}`}
              className="object-cover"
            />
          )}
          <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-foreground">
            {worker.firstName} {worker.lastName}
          </p>
          {worker.reliabilityScore !== null && (
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-whatsapp" />
              Fiabilité : {worker.reliabilityScore}%
            </p>
          )}
        </div>
        <Badge
          variant={getApplicationStatusVariant(status)}
          className="shrink-0 text-xs"
        >
          {APPLICATION_STATUS_LABELS[status] ?? status}
        </Badge>
      </div>
      {worker.description && (
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {worker.description}
        </p>
      )}
      <ApplicantLinkedinLine url={worker.linkedinUrl} />

      {/* The two ways to look into this candidate, at the bottom of the card
          they act on — the way every other card in the app carries its own
          actions. "Voir le profil" used to float between this card and the
          offer, belonging to neither.

          BOTH NEUTRAL, and equal widths. The real decisions on this screen are
          Accepter and Refuser further down; a green button up here would
          outrank them. */}
      {(workerSlug || chattableApplicationId(app.id, status)) && (
        <div className="mt-4 flex items-center gap-2">
          {workerSlug && (
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => navigate(`/p/${workerSlug}?back=1`)}
            >
              Voir le profil
            </Button>
          )}
          {/* Nothing here for a dead application: `chattableApplicationId`
              returns null and the button renders nothing, rather than a
              disabled control that invites a tap and then explains itself. */}
          <StartChatButton
            target={{
              kind: "application",
              id: chattableApplicationId(app.id, status),
            }}
            className="flex-1"
          />
        </div>
      )}
    </div>
  );
};

/**
 * Why the worker withdrew. The motive is optional, so the card still explains
 * what happened when there is none — otherwise a cancelled application shows an
 * "Annulée" chip and nothing else, leaving the employer to guess.
 */
const CancellationCard = ({
  app,
}: Readonly<{ app: ApplicationDetailApplication }>) => (
  <div className="rounded-xl bg-destructive/10 p-4">
    <div className="flex items-center gap-2">
      <Ban className="h-4 w-4 shrink-0 text-destructive" />
      <p className="text-sm font-medium text-destructive">
        Candidature annulée par le travailleur
      </p>
    </div>

    {app.cancelledAt && (
      <p className="mt-1 pl-6 text-xs text-muted-foreground">
        Le {formatDate(app.cancelledAt)}
      </p>
    )}

    <p className="mt-3 pl-6 text-sm text-muted-foreground">
      {app.cancellationReason ? (
        <>
          <span className="font-medium text-foreground">Motif :</span>{" "}
          {app.cancellationReason}
        </>
      ) : (
        "Aucun motif n'a été indiqué."
      )}
    </p>
  </div>
);

/** The offer this candidate applied to; tapping it opens the offer — the
 * same screen as from "Mes offres". */
const OfferCard = ({
  app,
  onOpen,
}: Readonly<{ app: ApplicationDetailApplication; onOpen: () => void }>) => (
  <button
    type="button"
    onClick={onOpen}
    className="block w-full rounded-xl shadow-soft bg-card p-4 text-left active:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp/40"
  >
    <div className="mb-3 flex items-center justify-between">
      <p className="text-xs font-medium text-muted-foreground">
        Offre
      </p>
      <span className="flex items-center gap-0.5 text-xs font-medium text-whatsapp">
        Voir l'offre
        <ChevronRight className="h-4 w-4" />
      </span>
    </div>
    <p className="font-semibold text-foreground">{app.jobOffer.title}</p>
    <div className="mt-2 space-y-1.5 text-sm text-muted-foreground">
      <p className="flex items-center gap-2">
        <Coins className="h-4 w-4 text-whatsapp" />
        <span className="font-medium text-foreground">
          {formatOfferAmount(app.jobOffer.amount, app.jobOffer.currency)}
        </span>
      </p>
      {/* An offer with no date shows its type, not a dash. `formatDate` returns
          "—" for null, which on a labelled row reads as a value that failed to
          load rather than one that was never meant to exist. Same fallback as
          the offer cards on the dashboard and the applications list. */}
      <p className="flex items-center gap-2">
        <Calendar className="h-4 w-4" />
        {app.jobOffer.scheduledAt
          ? formatDate(app.jobOffer.scheduledAt)
          : EMPLOYMENT_TYPE_LABELS[app.jobOffer.employmentType]}
      </p>
      <p className="flex items-center gap-2">
        <MapPin className="h-4 w-4" />
        <span className="truncate">{jobLocationDetail(app.jobOffer)}</span>
      </p>
    </div>
  </button>
);

const DetailSkeleton = () => (
  <div className="space-y-4 px-4 py-4">
    <Skeleton className="h-24 w-full rounded-xl" />
    <Skeleton className="h-32 w-full rounded-xl" />
    <Skeleton className="h-12 w-full rounded-xl" />
  </div>
);
