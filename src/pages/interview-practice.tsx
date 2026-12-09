import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Loader2, RotateCcw } from "lucide-react";

import { Seo } from "@/hooks/use-seo";
import { useToast } from "@/hooks/use-toast";
import { useInterview } from "@/hooks/use-interviews";
import {
  usePracticeSession,
  usePracticeState,
  useStartPractice,
} from "@/hooks/use-interview-practice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScreenHeader } from "@/features/employer";
import { PracticeCard } from "@/features/interview/components/practice-card";
import { PracticeDebrief } from "@/features/interview/components/practice-debrief";
import { PracticeConversation } from "@/features/interview/components/practice-conversation";
import { primePracticeAudio } from "@/features/interview/practice-audio";
import type {
  PracticeSession,
  PracticeState,
} from "@/lib/api/interview-practice-controller";
import { serverMessage } from "@/lib/api/errors";
import { practicePath, practiceSessionPath, sessionStep } from "@/lib/interview-practice";
import { VOICE_MAX_SECONDS, formatMinutes } from "@/lib/voice-recording";

/** How long the page waits for a mobile-money payment to be counted. */
const PAYMENT_WAIT_MS = 60_000;

/**
 * « S'entraîner à l'entretien » (/entretiens/:id/entrainement): the worker
 * practises their interview with the AI. Without `?seance=` it is the
 * introduction (how it works, then start, resume or pay); with it, that
 * session: its next question, or its debrief once answered, which is also
 * how a past session's debrief opens. Only the worker sees any of it.
 *
 * `?paye=1` is the way back from the pay page: until the payment is counted
 * (a minute at most) the page asks again, and says so, so that a payment
 * still landing is not paid a second time.
 */
export default function InterviewPractice() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const practiceId = searchParams.get("seance");
  const backFromPayment = searchParams.get("paye") === "1";
  const [waitingSince] = useState(() => Date.now());
  const [paymentWaitOver, setPaymentWaitOver] = useState(false);

  useEffect(() => {
    if (!backFromPayment) return;
    const timer = setTimeout(
      () => setPaymentWaitOver(true),
      Math.max(0, PAYMENT_WAIT_MS - (Date.now() - waitingSince)),
    );
    return () => clearTimeout(timer);
  }, [backFromPayment, waitingSince]);

  const { data: interview } = useInterview(id);
  const waitingPayment = backFromPayment && !paymentWaitOver;
  const stateQuery = usePracticeState(id, {
    poll: waitingPayment,
  });
  const state = stateQuery.data;
  const stillToPay = state?.block === "PAY";

  // Counted: the way back has done its job.
  useEffect(() => {
    if (backFromPayment && state && !stillToPay) {
      setSearchParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.delete("paye");
          return next;
        },
        { replace: true },
      );
    }
  }, [backFromPayment, state, stillToPay, setSearchParams]);

  return (
    <div className="flex min-h-full flex-col">
      <ScreenHeader
        title="S'entraîner à l'entretien"
        subtitle={interview?.jobTitle}
        onBack={() => navigate(`/entretiens/${id}`)}
      />
      <Seo title="S'entraîner à l'entretien — Rabotka" noIndex />
      <main className="space-y-4 px-4 pb-8 pt-2">
        {practiceId ? (
          <Session
            interviewId={id}
            practiceId={practiceId}
            state={state}
          />
        ) : stateQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-12 rounded-full" />
          </div>
        ) : !state ? (
          <Unavailable
            message={
              serverMessage(stateQuery.error) ??
              "L'entraînement n'a pas pu être chargé. Vérifiez votre connexion et réessayez."
            }
            onBack={() => navigate(`/entretiens/${id}`)}
          />
        ) : (
          <Intro
            interviewId={id}
            state={state}
            waitingPayment={waitingPayment && stillToPay}
          />
        )}
      </main>
    </div>
  );
}

function Intro({
  interviewId,
  state,
  waitingPayment,
}: Readonly<{ interviewId: string; state: PracticeState; waitingPayment: boolean }>) {
  const steps = [
    "Chaque question est dite à voix haute, et écrite.",
    `Répondez quand elle est finie : je vous écoute, ${formatMinutes(state.maxSeconds)} au plus. Une courte pause ou « J'ai terminé », et la question suivante arrive.`,
    `Après les ${state.questions} questions, votre bilan : une note sur 100, ce qui marche, ce qui est à améliorer et 3 conseils.`,
  ];
  return (
    <>
      <PracticeCard
        interviewId={interviewId}
        state={state}
        waitingPayment={waitingPayment}
      />
      {state.open && (
        <section className="space-y-3 rounded-xl bg-card p-4">
          <h2 className="font-semibold">Comment ça marche</h2>
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                  {i + 1}
                </span>
                <span className="min-w-0 pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">
            Installez-vous au calme. Votre téléphone vous demandera l'accès au micro.
            Le recruteur ne voit ni vos réponses ni votre bilan.
          </p>
        </section>
      )}
    </>
  );
}

function Session({
  interviewId,
  practiceId,
  state,
}: Readonly<{
  interviewId: string;
  practiceId: string;
  state: PracticeState | undefined;
}>) {
  const navigate = useNavigate();
  const { data: session, isLoading, error } = usePracticeSession(
    interviewId,
    practiceId,
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }
  if (!session) {
    return (
      <Unavailable
        message={
          serverMessage(error) ??
          "Cette séance n'a pas pu être chargée. Vérifiez votre connexion et réessayez."
        }
        onBack={() => navigate(`/entretiens/${interviewId}`)}
      />
    );
  }

  const step = sessionStep(session);
  if (step.kind === "question") {
    return (
      <PracticeConversation
        key={session.id}
        interviewId={interviewId}
        session={session}
        maxSeconds={state?.maxSeconds ?? VOICE_MAX_SECONDS}
      />
    );
  }
  return (
    <>
      <PracticeDebrief interviewId={interviewId} session={session} />
      <DebriefActions interviewId={interviewId} session={session} state={state} />
    </>
  );
}

/**
 * « Recommencer » starts a new session straight away when one can start;
 * otherwise it opens the introduction, which says why (pay, daily cap).
 * Nothing to start again once the interview is over.
 */
function DebriefActions({
  interviewId,
  session,
  state,
}: Readonly<{
  interviewId: string;
  session: PracticeSession;
  state: PracticeState | undefined;
}>) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const start = useStartPractice(interviewId);
  const canAgain = !!state && state.block !== "CLOSED" && session.debriefStatus !== "WRITING";

  const again = () => {
    if (!state?.canStart) {
      navigate(practicePath(interviewId));
      return;
    }
    // In the tap: sound and microphone for the hands-free session.
    primePracticeAudio();
    start.mutate(undefined, {
      onSuccess: (next) => navigate(practiceSessionPath(interviewId, next.id)),
      onError: (err) =>
        toast({
          variant: "destructive",
          description:
            serverMessage(err) ??
            "Vos questions n'ont pas pu être préparées. Vérifiez votre connexion et réessayez.",
        }),
    });
  };

  return (
    <div className="space-y-2 pt-2">
      {canAgain && (
        <Button
          type="button"
          className="h-12 w-full rounded-full"
          disabled={start.isPending}
          onClick={again}
        >
          {start.isPending ? (
            <Loader2 className="mr-2 animate-spin" />
          ) : (
            <RotateCcw className="mr-2" />
          )}
          {start.isPending ? "Préparation de vos questions…" : "Recommencer"}
        </Button>
      )}
      <Button
        type="button"
        variant="secondary"
        className="h-12 w-full rounded-full"
        onClick={() => navigate(`/entretiens/${interviewId}`)}
      >
        Retour à l'entretien
      </Button>
    </div>
  );
}

function Unavailable({
  message,
  onBack,
}: Readonly<{ message: string; onBack: () => void }>) {
  return (
    <section className="space-y-3 rounded-xl bg-card p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button
        type="button"
        variant="secondary"
        className="h-12 w-full rounded-full"
        onClick={onBack}
      >
        Retour à l'entretien
      </Button>
    </section>
  );
}
