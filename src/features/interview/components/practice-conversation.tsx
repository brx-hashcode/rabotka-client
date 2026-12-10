import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { Check, Pause, Play, RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { PracticeSession } from "@/lib/api/interview-practice-controller";
import { formatClock } from "@/lib/voice-recording";
import { cn } from "@/lib/utils";
import { PracticeOrb } from "./practice-orb";
import { PracticeQuestion } from "./practice-question";
import {
  usePracticeConversation,
  type ConversationPhase,
} from "./use-practice-conversation";

/**
 * A practice session as a conversation, hands-free: the orb says each
 * question (written under it too), listens to the answer until it ends,
 * sends it and says the next one. Round buttons at the bottom, each with its
 * word under it (a phone shows no tooltip): pause, start over (the question
 * said again, then a new answer), end it (« J'ai terminé ») or close; the
 * session can be resumed later. Starting over drops the answer under way:
 * asked first once there is one. Without a microphone, the manual screen
 * (record or attach a recording, then send).
 */
export function PracticeConversation({
  interviewId,
  session,
  maxSeconds,
}: Readonly<{
  interviewId: string;
  session: PracticeSession;
  maxSeconds: number;
}>) {
  const navigate = useNavigate();
  const c = usePracticeConversation({ interviewId, session, maxSeconds });
  // « Recommencer » over an answer under way: asked first.
  const [dropping, setDropping] = useState(false);

  if (c.phase === "no-mic") {
    return (
      <div className="space-y-3">
        <p className="rounded-xl bg-card p-4 text-sm">
          Le micro n'est pas disponible. Autorisez-le dans les réglages de votre
          navigateur, ou enregistrez-vous avec votre téléphone et joignez
          l'enregistrement.
        </p>
        <PracticeQuestion
          key={`${session.id}:${session.answered}`}
          interviewId={interviewId}
          session={session}
          index={session.answered}
          maxSeconds={maxSeconds}
        />
      </div>
    );
  }

  const total = session.questions.length;
  const question = session.questions[c.index];
  const busy = c.phase === "sending" || c.phase === "reacting";
  const reacting = c.phase === "reacting" && !!c.reaction;
  const orbTap: Partial<Record<ConversationPhase, () => void>> = {
    ready: c.start,
    blocked: c.tapToListen,
    paused: c.resume,
  };
  const tap = orbTap[c.phase];
  const canPause = ["loading", "speaking", "listening", "blocked", "reacting"].includes(c.phase);
  // A few seconds said: worth not losing by a wrong tap.
  const holding = c.phase === "paused" && c.holdsAnswer;
  // An answer worth not losing by a wrong tap: a few seconds said (paused or
  // not), or one kept because it could not be sent.
  const answering =
    ((c.phase === "listening" || holding) && c.seconds >= ANSWER_WORTH_KEEPING_S) ||
    c.phase === "retry";
  const startOver = () => (answering ? setDropping(true) : c.replay());

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      {/* Where we are. */}
      <div className="space-y-2 px-5 pt-[max(env(safe-area-inset-top),1rem)]">
        <p className="text-center text-sm font-medium text-muted-foreground">
          Question {c.index + 1} sur {total}
        </p>
        <div className="mx-auto flex max-w-xs gap-1.5" aria-hidden>
          {session.questions.map((q) => (
            <span
              key={q.index}
              className={cn(
                "h-1 flex-1 rounded-full",
                q.index < c.index
                  ? "bg-whatsapp"
                  : q.index === c.index
                    ? "bg-whatsapp/50"
                    : "bg-muted",
              )}
            />
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-7 overflow-y-auto px-6 py-4">
        <PracticeOrb
          mode={c.orbMode}
          getLevel={c.getLevel}
          onTap={tap}
          label={tap ? statusLabel(c.phase, c.seconds) : undefined}
          className="w-[min(64vw,17rem)] shrink-0"
        />

        <div className="w-full max-w-md space-y-2 text-center">
          <p className="text-lg font-semibold" aria-live="polite" lang={reacting ? session.language : undefined}>
            {reacting ? c.reaction : statusLabel(c.phase, c.seconds)}
          </p>
          {question && !reacting && (
            <p className="text-sm leading-relaxed text-muted-foreground" lang={session.language}>
              {question.text}
            </p>
          )}
          {c.error && c.phase !== "silent" && (
            <p className="text-sm text-destructive">{c.error}</p>
          )}
        </div>

        {c.phase === "silent" || c.phase === "failed" ? (
          <InlineAction onClick={c.restartAnswer}>Répondre à nouveau</InlineAction>
        ) : c.phase === "retry" ? (
          <InlineAction onClick={c.retrySend}>Réessayer l'envoi</InlineAction>
        ) : c.phase === "ready" ? (
          <InlineAction onClick={c.start}>
            {session.answered > 0 ? "Reprendre" : "Commencer"}
          </InlineAction>
        ) : c.phase === "paused" ? (
          <InlineAction onClick={c.resume}>Reprendre</InlineAction>
        ) : null}
      </div>

      {/* The controls. */}
      <div className="flex items-start justify-center gap-2 px-3 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-2">
        {c.phase === "paused" || c.phase === "ready" ? (
          <RoundButton
            label="Reprendre"
            caption="Reprendre"
            onClick={c.phase === "ready" ? c.start : c.resume}
          >
            <Play className="size-6 fill-current" />
          </RoundButton>
        ) : (
          <RoundButton label="Pause" caption="Pause" disabled={!canPause} onClick={c.pause}>
            <Pause className="size-6 fill-current" />
          </RoundButton>
        )}
        {/* One way to start over: the question said again, then a new answer. */}
        <RoundButton
          label="Recommencer : la question est relue, puis vous répondez à nouveau"
          caption="Recommencer"
          disabled={busy || c.phase === "ready"}
          onClick={startOver}
        >
          <RotateCcw className="size-6" />
        </RoundButton>
        <RoundButton
          label="J'ai terminé"
          caption="Terminé"
          primary
          disabled={c.phase !== "listening" && !holding}
          onClick={c.finish}
        >
          <Check className="size-7" strokeWidth={3} />
        </RoundButton>
        <RoundButton
          label="Fermer : vous pourrez reprendre plus tard"
          caption="Fermer"
          onClick={() => navigate(`/interviews/${interviewId}`)}
        >
          <X className="size-6" />
        </RoundButton>
      </div>

      {/* Drawn inside the screen, over its buttons: a floating dialog could
          open behind this full-screen layer and the tap would seem to do nothing. */}
      {dropping && (
        <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/40" onClick={() => setDropping(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="drop-answer-title"
            aria-describedby="drop-answer-text"
            onClick={(e) => e.stopPropagation()}
            className="mx-auto w-full max-w-lg space-y-4 rounded-t-3xl bg-card p-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
          >
            <div className="space-y-1.5">
              <p id="drop-answer-title" className="text-lg font-semibold">
                Effacer votre réponse ?
              </p>
              <p id="drop-answer-text" className="text-sm leading-relaxed text-muted-foreground">
                {c.phase === "retry"
                  ? "Votre réponse n'a pas pu être envoyée : elle sera effacée, la question relue, et vous répondrez à nouveau."
                  : "La question est relue, puis votre réponse recommence à zéro."}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                variant="destructive"
                onClick={() => {
                  setDropping(false);
                  c.replay();
                }}
              >
                Effacer et recommencer
              </Button>
              <Button size="lg" variant="secondary" autoFocus onClick={() => setDropping(false)}>
                Continuer ma réponse
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Seconds of an answer under way after which a wrong tap would cost something. */
const ANSWER_WORTH_KEEPING_S = 3;

function statusLabel(phase: ConversationPhase, seconds: number): string {
  switch (phase) {
    case "ready":
      return "Touchez pour commencer";
    case "loading":
      return "Préparation de la question…";
    case "speaking":
      return "Écoutez la question";
    case "blocked":
      return "Touchez pour écouter";
    case "listening":
      return `Je vous écoute… ${formatClock(seconds)}`;
    case "sending":
      return "Je transcris votre réponse…";
    case "reacting":
      return "";
    case "retry":
      return "Votre réponse n'est pas partie";
    case "silent":
      return "Je n'ai rien entendu";
    case "failed":
      return "Votre réponse n'a pas été prise";
    case "paused":
      return "En pause";
    case "no-mic":
      return "";
  }
}

function InlineAction({
  onClick,
  children,
}: Readonly<{ onClick: () => void; children: ReactNode }>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-12 items-center rounded-full bg-whatsapp px-6 text-base font-semibold text-primary-foreground active:scale-[0.97]"
    >
      {children}
    </button>
  );
}

function RoundButton({
  label,
  caption,
  primary = false,
  disabled = false,
  onClick,
  children,
}: Readonly<{
  /** Said by screen readers and shown on hover. */
  label: string;
  /** The word under the button: what a phone shows, with no hover. */
  caption: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}>) {
  return (
    <div className={cn("flex flex-col items-center gap-1.5", primary ? "min-w-16" : "min-w-14")}>
      {/* As tall as the big « Terminé »: the words under the buttons line up. */}
      <div className="flex h-16 items-center">
        <button
          type="button"
          aria-label={label}
          title={label}
          disabled={disabled}
          onClick={onClick}
          className={cn(
            "flex items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100",
            primary
              ? "size-16 bg-whatsapp text-primary-foreground"
              : "size-14 bg-card text-foreground",
          )}
        >
          {children}
        </button>
      </div>
      <span aria-hidden className={cn("whitespace-nowrap text-center text-[11px] font-medium leading-tight text-muted-foreground", disabled && "opacity-40")}>
        {caption}
      </span>
    </div>
  );
}
