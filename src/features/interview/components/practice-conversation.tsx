import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { Check, Pause, Play, RotateCcw, Volume2, X } from "lucide-react";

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
 * sends it and says the next one. Round buttons at the bottom pause, replay
 * the question, restart the answer, end it (« J'ai terminé ») or close; the
 * session can be resumed later. Without a microphone, the manual screen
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
  const canRestart = ["listening", "silent", "retry", "failed"].includes(c.phase);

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
            onClick={c.phase === "ready" ? c.start : c.resume}
          >
            <Play className="size-6 fill-current" />
          </RoundButton>
        ) : (
          <RoundButton label="Pause" disabled={!canPause} onClick={c.pause}>
            <Pause className="size-6 fill-current" />
          </RoundButton>
        )}
        <RoundButton
          label="Réécouter la question"
          disabled={busy || c.phase === "ready"}
          onClick={c.replay}
        >
          <Volume2 className="size-6" />
        </RoundButton>
        <RoundButton
          label="Recommencer ma réponse"
          disabled={!canRestart}
          onClick={c.restartAnswer}
        >
          <RotateCcw className="size-6" />
        </RoundButton>
        <RoundButton
          label="J'ai terminé"
          primary
          disabled={c.phase !== "listening"}
          onClick={c.finish}
        >
          <Check className="size-7" strokeWidth={3} />
        </RoundButton>
        <RoundButton
          label="Fermer : vous pourrez reprendre plus tard"
          onClick={() => navigate(`/entretiens/${interviewId}`)}
        >
          <X className="size-6" />
        </RoundButton>
      </div>
    </div>
  );
}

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
  primary = false,
  disabled = false,
  onClick,
  children,
}: Readonly<{
  /** Said by screen readers and shown on hover: the buttons carry no caption. */
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}>) {
  return (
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
  );
}
