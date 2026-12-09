import { ArrowUpRight, Check, ChevronDown, Lightbulb, Loader2, Pause, Play, RotateCcw } from "lucide-react";

import type { PracticeSession } from "@/lib/api/interview-practice-controller";
import { scoreWord } from "@/lib/interview-practice";
import { formatClock } from "@/lib/voice-recording";
import { PracticeOrb } from "./practice-orb";
import { useDebriefVoice } from "./use-debrief-voice";

/**
 * The bilan of a finished session, one column for the phone: the score, the
 * bilan said aloud (on its own right after a hands-free session, on a tap
 * otherwise), then one flat block per question (the question, « Voir ma
 * réponse » folded, « Ce qui marche » then « À améliorer »), then the tips.
 * While the AI writes it, a wait (the page asks again every few seconds);
 * when it could not be written, the answers alone. The actions
 * (« Recommencer », « Retour à l'entretien ») are the page's.
 */
export function PracticeDebrief({
  interviewId,
  session,
}: Readonly<{ interviewId: string; session: PracticeSession }>) {
  // Mounted from the wait on: it holds the sound the session's tap opened.
  const voice = useDebriefVoice(interviewId, session);
  const debrief = session.debrief;

  if (!debrief) {
    const failed = session.debriefStatus === "FAILED";
    return (
      <div className="space-y-3">
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card px-4 py-8 text-center">
          {failed ? null : <Loader2 className="size-8 animate-spin text-whatsapp" />}
          <h2 className="text-lg font-semibold">
            {failed ? "Votre bilan n'a pas pu être écrit" : "J'écris votre bilan…"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {failed
              ? "Désolé. Vos réponses restent ci-dessous."
              : "Cela prend moins d'une minute. Vous pouvez rester sur cette page."}
          </p>
        </section>
        {failed && <Answers session={session} />}
      </div>
    );
  }

  const playing = voice.status === "playing";
  const heard = voice.status !== "idle" && voice.status !== "loading";

  return (
    <div className="space-y-3">
      <section className="flex flex-col items-center gap-1 rounded-xl bg-lime px-4 py-5 text-center text-lime-foreground">
        <p className="text-sm font-medium">Votre note</p>
        <p className="leading-none">
          <span className="text-5xl font-bold tabular-nums">{debrief.score}</span>
          <span className="text-lg font-semibold">/100</span>
        </p>
        <p className="text-sm font-medium">{scoreWord(debrief.score)}</p>
      </section>

      {/* The bilan said aloud. */}
      <section className="flex items-center gap-3 rounded-xl bg-card p-3">
        <PracticeOrb
          mode={playing ? "speaking" : "idle"}
          getLevel={voice.getLevel}
          className="size-12 shrink-0"
        />
        <p className="min-w-0 flex-1 text-sm font-medium" aria-live="polite">
          {voice.status === "loading"
            ? "Chargement du bilan…"
            : playing
              ? "Votre bilan, à voix haute"
              : voice.status === "paused"
                ? "En pause"
                : "Écoutez votre bilan"}
        </p>
        {voice.status === "loading" ? (
          <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />
        ) : heard ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {voice.status !== "ended" && (
              <IconButton
                label={playing ? "Pause" : "Reprendre"}
                onClick={playing ? voice.pause : voice.resume}
              >
                {playing ? (
                  <Pause className="size-5 fill-current" />
                ) : (
                  <Play className="size-5 fill-current" />
                )}
              </IconButton>
            )}
            <IconButton label="Réécouter le bilan" onClick={voice.listen}>
              <RotateCcw className="size-5" />
            </IconButton>
          </div>
        ) : (
          <button
            type="button"
            onClick={voice.listen}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-whatsapp px-4 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
          >
            <Play className="size-4 fill-current" />
            Écouter mon bilan
          </button>
        )}
      </section>

      <Answers session={session} />

      {debrief.tips.length > 0 && (
        <section className="space-y-3 rounded-xl bg-card p-3.5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Lightbulb className="size-5 shrink-0 text-whatsapp-dark" />
            {debrief.tips.length === 1
              ? "Un conseil pour le jour J"
              : `${debrief.tips.length} conseils pour le jour J`}
          </h2>
          <ol className="space-y-2.5">
            {debrief.tips.map((tip, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                  {i + 1}
                </span>
                <span className="min-w-0 break-words pt-0.5" lang={session.language}>
                  {tip}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/** One flat block per question; nothing nested in a card. */
function Answers({ session }: Readonly<{ session: PracticeSession }>) {
  return (
    <>
      {session.questions.map((q) => {
        const advice = session.debrief?.answers[q.index];
        return (
          <section key={q.index} className="space-y-3 rounded-xl bg-card p-3.5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Question {q.index + 1}
              </p>
              <h3
                className="break-words text-base font-semibold leading-snug"
                lang={session.language}
              >
                {q.text}
              </h3>
            </div>

            {q.answer ? (
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-whatsapp-dark [&::-webkit-details-marker]:hidden">
                  Voir ma réponse
                  {q.answer.seconds > 0 && (
                    <span className="font-normal text-muted-foreground">
                      ({formatClock(q.answer.seconds)})
                    </span>
                  )}
                  <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p
                  className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground"
                  lang={session.language}
                >
                  {q.answer.transcript.trim() || "Aucune parole détectée."}
                </p>
              </details>
            ) : (
              <p className="text-sm text-muted-foreground">Pas de réponse.</p>
            )}

            {advice && (
              <>
                <Advice
                  icon={<Check className="size-3.5" strokeWidth={3} />}
                  tone="bg-whatsapp/15 text-whatsapp-dark"
                  label="Ce qui marche"
                  text={advice.good}
                  lang={session.language}
                />
                <Advice
                  icon={<ArrowUpRight className="size-3.5" strokeWidth={3} />}
                  tone="bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  label="À améliorer"
                  text={advice.improve}
                  lang={session.language}
                />
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

function Advice({
  icon,
  tone,
  label,
  text,
  lang,
}: Readonly<{
  icon: React.ReactNode;
  tone: string;
  label: string;
  text: string;
  lang: string;
}>) {
  return (
    <div className="space-y-1">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className={`flex size-5 shrink-0 items-center justify-center rounded-full ${tone}`}>
          {icon}
        </span>
        {label}
      </p>
      <p className="break-words text-sm leading-relaxed" lang={lang}>
        {text}
      </p>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: Readonly<{ label: string; onClick: () => void; children: React.ReactNode }>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full bg-background text-foreground active:scale-95 motion-reduce:active:scale-100"
    >
      {children}
    </button>
  );
}
