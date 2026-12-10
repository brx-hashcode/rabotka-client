import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  Video,
  X,
} from "lucide-react";

import { Seo } from "@/hooks/use-seo";
import { useAnswerInterview, useInterview } from "@/hooks/use-interviews";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ScreenHeader } from "@/features/employer";
import type {
  InterviewAnswer,
  InterviewMode,
  WorkerInterview,
} from "@/lib/api/interview-controller";
import { cn } from "@/lib/utils";
import { interviewRoom } from "@/features/interview/interview-room";
import { PracticeCard } from "@/features/interview/components/practice-card";
import { usePracticeState } from "@/hooks/use-interview-practice";
import { showPracticeCard } from "@/lib/interview-practice";

const longWhen = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${time}`;
};

const MODE_ICON: Record<InterviewMode, typeof Video> = {
  VIDEO: Video,
  PHONE: Phone,
  IN_PERSON: MapPin,
};

/** What the screen says once the worker has answered (or the business cancelled). */
const ANSWERED: Partial<
  Record<WorkerInterview["status"], { title: string; text: string }>
> = {
  CONFIRMED: { title: "Présence confirmée", text: "Le recruteur est prévenu. À bientôt !" },
  DECLINED: { title: "Entretien décliné", text: "Le recruteur est prévenu. Merci de votre réponse." },
  RESCHEDULE_REQUESTED: {
    title: "Autre moment demandé",
    text: "Le recruteur est prévenu et vous propose un nouveau moment.",
  },
  CANCELLED: { title: "Entretien annulé", text: "Le recruteur a annulé cet entretien." },
};

/**
 * An interview a business proposed for one of the worker's applications: what
 * « Entretien proposé » opens. When, how and where; the recruiter's message;
 * the answer (confirm or pick a time, ask for another, decline, change it);
 * and, for a video interview, the call to join. The same view and rules as
 * the e-mailed link, signed in.
 */
export default function Interview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: interview, isLoading, error } = useInterview(id);
  const answer = useAnswerInterview(id ?? "");
  const [other, setOther] = useState(false);
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<string | null>(null);

  const goBack = () =>
    interview?.applicationId
      ? navigate(`/applications/${interview.applicationId}`)
      : navigate(-1);

  const send = (a: InterviewAnswer) => {
    if (!interview) return;
    const options = interview.options;
    answer.mutate(
      {
        answer: a,
        note: note.trim() || undefined,
        slotId:
          a === "CONFIRMED" && options.length > 0
            ? (picked ?? options[0]?.id)
            : undefined,
      },
      {
        onSuccess: () => setOther(false),
        onError: (err) =>
          toast({
            variant: "destructive",
            description:
              err instanceof Error && err.message
                ? err.message
                : "La réponse n'a pas pu être envoyée. Réessayez.",
          }),
      },
    );
  };

  return (
    <div className="flex min-h-full flex-col">
      <ScreenHeader title="Entretien" onBack={goBack} />
      <Seo title="Entretien — Rabotka" noIndex />
      <main className="space-y-4 px-4 pb-8 pt-2">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-12 rounded-full" />
          </div>
        ) : !interview ? (
          <section className="space-y-1 rounded-xl bg-card p-6 text-center">
            <h1 className="font-semibold">Entretien introuvable</h1>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error && error.message
                ? error.message
                : "Cet entretien n'existe plus ou ne vous concerne pas."}
            </p>
          </section>
        ) : (
          <InterviewDetails
            interview={interview}
            other={other}
            setOther={setOther}
            note={note}
            setNote={setNote}
            picked={picked}
            setPicked={setPicked}
            sending={answer.isPending}
            send={send}
          />
        )}
      </main>
    </div>
  );
}

function InterviewDetails({
  interview: i,
  other,
  setOther,
  note,
  setNote,
  picked,
  setPicked,
  sending,
  send,
}: Readonly<{
  interview: WorkerInterview;
  other: boolean;
  setOther: (v: boolean) => void;
  note: string;
  setNote: (v: string) => void;
  picked: string | null;
  setPicked: (v: string) => void;
  sending: boolean;
  send: (a: InterviewAnswer) => void;
}>) {
  const options = i.options;
  const choosing = options.length > 0;
  const confirmLabel = choosing ? "Je choisis ce créneau" : "Je serai présent";
  const ModeIcon = MODE_ICON[i.mode];
  const done = ANSWERED[i.status];
  const open = !i.past && i.status !== "CANCELLED";
  const canJoin =
    i.mode === "VIDEO" && !!i.location && open && i.status !== "DECLINED";

  return (
    <>
      {/* Who, and for what. */}
      <section className="flex items-center gap-3 rounded-xl bg-card p-4">
        {i.businessLogoUrl ? (
          <img
            src={i.businessLogoUrl}
            alt=""
            className="size-12 shrink-0 rounded-xl bg-muted object-cover"
          />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-lime text-lg font-semibold text-lime-foreground">
            {i.businessName.charAt(0)}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {i.businessName} vous invite à un entretien
          </p>
          <h1 className="text-lg font-semibold leading-snug">{i.jobTitle}</h1>
        </div>
      </section>

      {/* When, how long, how. */}
      <section className="space-y-3 rounded-xl bg-card p-4 text-sm">
        <div className="flex gap-3">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="font-medium">
            {choosing
              ? `${options.length} créneaux au choix : choisissez celui qui vous convient`
              : longWhen(i.startsAt)}
          </p>
        </div>
        <div className="flex gap-3">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>{i.durationMinutes} minutes</p>
        </div>
        <div className="flex gap-3">
          <ModeIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="min-w-0 break-words">
            {i.mode === "VIDEO"
              ? "En visio"
              : i.mode === "PHONE"
                ? i.location
                  ? `Par téléphone : appelez le ${i.location}`
                  : "Par téléphone : le recruteur vous appelle"
                : `En personne : ${i.location ?? "adresse communiquée par le recruteur"}`}
          </p>
        </div>
      </section>

      {/* The call, for a video interview: in the app when it is one of our
          rooms; another service's link (Meet, Zoom…) opens outside. */}
      {canJoin && (
        <section className="space-y-2">
          {interviewRoom(i.location) ? (
            <Button asChild className="h-12 w-full rounded-full">
              <Link to={`/interviews/${i.id}/video`}>
                <Video className="mr-2 size-4" />
                Rejoindre la visio
              </Link>
            </Button>
          ) : (
            <Button asChild className="h-12 w-full rounded-full">
              <a href={i.location as string} target="_blank" rel="noopener noreferrer">
                <Video className="mr-2 size-4" />
                Rejoindre la visio
                <ExternalLink className="ml-1.5 size-3.5 opacity-70" />
              </a>
            </Button>
          )}
          <p className="px-1 text-center text-xs text-muted-foreground">
            La salle ouvre la veille : vous y attendez le recruteur.
          </p>
        </section>
      )}

      {/* Several times offered: pick one. */}
      {choosing && open && (
        <div role="radiogroup" aria-label="Créneaux proposés" className="space-y-2">
          {options.map((o) => {
            const on = (picked ?? options[0]?.id) === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(o.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors",
                  on ? "bg-lime text-lime-foreground" : "bg-card active:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full",
                    on ? "bg-lime-foreground text-lime" : "bg-muted",
                  )}
                >
                  {on && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="font-medium">{longWhen(o.startsAt)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* The recruiter's own words. */}
      {i.message && (
        <section className="rounded-xl bg-card p-4">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Message du recruteur</p>
          <p className="whitespace-pre-line text-sm leading-relaxed">{i.message}</p>
        </section>
      )}

      {/* The answer given, or the interview's end. */}
      {done ? (
        <section
          className={cn(
            "flex items-start gap-3 rounded-xl p-4",
            i.status === "CONFIRMED" ? "bg-lime text-lime-foreground" : "bg-card",
          )}
        >
          {i.status === "CONFIRMED" ? (
            <Check className="mt-0.5 size-5 shrink-0" />
          ) : (
            <X className="mt-0.5 size-5 shrink-0" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold">{done.title}</p>
            <p className="text-sm">{done.text}</p>
            {i.responseNote && (
              <p className="pt-1 text-sm italic">« {i.responseNote} »</p>
            )}
            {open && !other && (
              <button
                type="button"
                onClick={() => setOther(true)}
                className="pt-1 text-sm font-medium underline underline-offset-2"
              >
                Changer ma réponse
              </button>
            )}
          </div>
        </section>
      ) : i.past ? (
        <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground">
          Cet entretien est passé.
        </p>
      ) : null}

      {/* Answering. */}
      {open && (!done || other) && (
        <section className="space-y-3">
          {other ? (
            <div className="space-y-2">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Les jours et heures qui vous conviennent, ou votre message au recruteur"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-12 flex-1 rounded-full"
                  onClick={() => setOther(false)}
                >
                  Retour
                </Button>
                <Button
                  type="button"
                  className="h-12 flex-[2] rounded-full"
                  disabled={sending || !note.trim()}
                  onClick={() => send("RESCHEDULE_REQUESTED")}
                >
                  Proposer un autre moment
                </Button>
              </div>
              {done && (
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 flex-1 rounded-full"
                    disabled={sending}
                    onClick={() => send("CONFIRMED")}
                  >
                    {confirmLabel}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 flex-1 rounded-full"
                    disabled={sending}
                    onClick={() => send("DECLINED")}
                  >
                    Je décline
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Button
                type="button"
                className="h-12 w-full rounded-full"
                disabled={sending}
                onClick={() => send("CONFIRMED")}
              >
                {confirmLabel}
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-12 flex-1 rounded-full"
                  onClick={() => setOther(true)}
                >
                  {choosing ? "Aucun ne me convient" : "Autre moment"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-12 flex-1 rounded-full text-muted-foreground"
                  disabled={sending}
                  onClick={() => send("DECLINED")}
                >
                  Je décline
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {/* Practising it with the AI: the worker's alone, never the recruiter's.
          Last, under the answer the recruiter waits for. */}
      <Practice interviewId={i.id} />
    </>
  );
}

/** « S'entraîner à l'entretien »: hidden when closed with no past session. */
function Practice({ interviewId }: Readonly<{ interviewId: string }>) {
  const { data: state } = usePracticeState(interviewId);
  if (!state || !showPracticeCard(state)) return null;
  return <PracticeCard interviewId={interviewId} state={state} />;
}
