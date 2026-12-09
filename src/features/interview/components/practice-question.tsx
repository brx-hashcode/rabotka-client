import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Send,
  Square,
  Upload,
  Volume2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveWaveform } from "@/components/common/live-waveform";
import { useSendPracticeAnswer } from "@/hooks/use-interview-practice";
import { useVoiceRecorder, type VoiceClip } from "@/hooks/use-voice-recorder";
import {
  PracticeRequestError,
  type PracticeSession,
} from "@/lib/api/interview-practice-controller";
import { serverMessage } from "@/lib/api/errors";
import { formatClock, formatMinutes, VOICE_MAX_BYTES } from "@/lib/voice-recording";
import { cn } from "@/lib/utils";
import { useQuestionVoice } from "./use-question-voice";

type Clip = { file: File; url: string; seconds: number };

/** A picked recording's length, when the browser can tell; 0 otherwise. */
function fileSeconds(url: string): Promise<number> {
  return new Promise((resolve) => {
    const probe = new Audio();
    const done = (s: number) => {
      clearTimeout(timer);
      probe.removeAttribute("src");
      resolve(s);
    };
    const timer = setTimeout(() => done(0), 3000);
    probe.preload = "metadata";
    probe.onloadedmetadata = () =>
      done(Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0);
    probe.onerror = () => done(0);
    probe.src = url;
  });
}

/**
 * One question of a practice session: said aloud after a tap (and written),
 * then the answer recorded (2 minutes at most), listened back, recorded
 * again if need be, and sent. Sending transcribes it, which takes a few
 * seconds; the session that comes back moves the page to the next question,
 * or to the debrief after the last one. Where the microphone is refused or
 * missing, a recording made with the phone is attached instead.
 */
export function PracticeQuestion({
  interviewId,
  session,
  index,
  maxSeconds,
}: Readonly<{
  interviewId: string;
  session: PracticeSession;
  index: number;
  maxSeconds: number;
}>) {
  const queryClient = useQueryClient();
  const voice = useQuestionVoice(interviewId, session, index);
  const send = useSendPracticeAnswer(interviewId);
  const [clip, setClip] = useState<Clip | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(false);
  const urlRef = useRef<string | null>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  const keep = (file: File, seconds: number) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setClip({ file, url, seconds });
  };

  const recorder = useVoiceRecorder({
    maxSeconds,
    onRecorded: (recorded: VoiceClip | null) => {
      if (!recorded) {
        setError("Rien n'a été enregistré. Réessayez.");
        return;
      }
      keep(recorded.file, recorded.seconds);
    },
  });
  const [fallback, setFallback] = useState(!recorder.canRecord);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const question = session.questions[index];
  const total = session.questions.length;
  const last = index === total - 1;
  const recording = recorder.phase === "recording";

  const discard = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setClip(null);
    setError("");
    setRetry(false);
  };

  const record = async () => {
    voice.stop();
    discard();
    const ok = await recorder.start();
    if (!ok) {
      setFallback(true);
      setError(
        "Le micro n'est pas autorisé. Autorisez-le dans les réglages de votre navigateur, ou joignez un enregistrement fait avec votre téléphone.",
      );
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    voice.stop();
    setError("");
    setRetry(false);
    const url = URL.createObjectURL(file);
    const seconds = await fileSeconds(url);
    URL.revokeObjectURL(url);
    if (seconds > maxSeconds + 5) {
      setError(`Votre réponse dépasse ${formatMinutes(maxSeconds)}. Raccourcissez-la.`);
      return;
    }
    keep(file, seconds);
  };

  const submit = () => {
    if (!clip) return;
    if (clip.file.size > VOICE_MAX_BYTES) {
      setError("Cet enregistrement dépasse 8 Mo.");
      return;
    }
    setError("");
    setRetry(false);
    send.mutate(
      { practiceId: session.id, index, file: clip.file, seconds: clip.seconds },
      {
        onError: (err) => {
          const status = err instanceof PracticeRequestError ? err.status : 0;
          // Not transcribed, or no network: the same recording, sent again.
          setRetry(status === 0 || status >= 500);
          setError(
            serverMessage(err) ??
              "Votre réponse n'a pas pu être envoyée. Vérifiez votre connexion et réessayez.",
          );
          // Already answered, or the session ended elsewhere: where it stands.
          if (status === 400 || status === 409) {
            void queryClient.invalidateQueries({
              queryKey: ["interview-practice", interviewId, "session", session.id],
            });
          }
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      {/* Where we are. */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Question {index + 1} sur {total}
        </p>
        <div className="flex gap-1.5" aria-hidden>
          {session.questions.map((q) => (
            <span
              key={q.index}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                q.index < index
                  ? "bg-whatsapp"
                  : q.index === index
                    ? "bg-whatsapp/50"
                    : "bg-muted",
              )}
            />
          ))}
        </div>
      </div>

      {/* The question, said and written. */}
      <section className="space-y-4 rounded-xl bg-card p-4">
        <p className="text-lg font-semibold leading-snug" lang={session.language}>
          {question?.text}
        </p>
        <Button
          type="button"
          variant="secondary"
          className="h-12 w-full rounded-full"
          disabled={recording || send.isPending}
          onClick={voice.status === "playing" ? voice.stop : voice.play}
        >
          {voice.status === "loading" ? (
            <Loader2 className="mr-2 animate-spin" />
          ) : voice.status === "playing" ? (
            <Square className="mr-2 fill-current" />
          ) : voice.status === "played" ? (
            <Volume2 className="mr-2" />
          ) : (
            <Play className="mr-2 fill-current" />
          )}
          {voice.status === "loading"
            ? "Chargement de la question…"
            : voice.status === "playing"
              ? "Arrêter la lecture"
              : voice.status === "played"
                ? "Réécouter la question"
                : voice.status === "blocked"
                  ? "Touchez pour écouter la question"
                  : "Écouter la question"}
        </Button>
      </section>

      {/* The answer. */}
      <section className="space-y-3 rounded-xl bg-card p-4">
        <input
          ref={pickerRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void pick(f);
          }}
        />

        {send.isPending ? (
          <p className="flex items-center justify-center gap-2 py-6 text-sm font-medium">
            <Loader2 className="size-5 animate-spin" />
            Je transcris votre réponse…
          </p>
        ) : clip ? (
          <div className="space-y-3">
            <p className="text-sm font-medium">
              Votre réponse
              {clip.seconds > 0 && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  ({formatClock(clip.seconds)})
                </span>
              )}
            </p>
            <audio controls src={clip.url} preload="metadata" className="h-10 w-full" />
            <Button type="button" className="h-12 w-full rounded-full" onClick={submit}>
              <Send className="mr-2" />
              {retry
                ? "Réessayer l'envoi"
                : last
                  ? "Envoyer et voir mon bilan"
                  : "Envoyer ma réponse"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-12 w-full rounded-full"
              onClick={() => (fallback ? pickerRef.current?.click() : void record())}
            >
              <RotateCcw className="mr-2" />
              Recommencer
            </Button>
          </div>
        ) : recording ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span aria-hidden className="relative flex size-2.5 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
              </span>
              <span className="shrink-0 text-sm font-medium tabular-nums">
                {formatClock(recorder.seconds)} / {formatClock(maxSeconds)}
              </span>
              <LiveWaveform analyser={recorder.analyser} />
            </div>
            <Button
              type="button"
              className="h-14 w-full rounded-full text-base"
              onClick={recorder.stop}
            >
              <Square className="mr-2 fill-current" />
              Arrêter
            </Button>
          </div>
        ) : fallback ? (
          <div className="space-y-2">
            <Button
              type="button"
              className="h-14 w-full rounded-full text-base"
              onClick={() => pickerRef.current?.click()}
            >
              <Upload className="mr-2" />
              Joindre un enregistrement
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Enregistrez-vous avec votre téléphone : {formatMinutes(maxSeconds)} et
              8 Mo au plus.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <Button
              type="button"
              className="h-14 w-full rounded-full text-base"
              disabled={recorder.phase === "starting"}
              onClick={() => void record()}
            >
              {recorder.phase === "starting" ? (
                <Loader2 className="mr-2 animate-spin" />
              ) : (
                <Mic className="mr-2" />
              )}
              Enregistrer ma réponse
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {formatMinutes(maxSeconds)} au plus. Votre téléphone vous demandera
              l'accès au micro.
            </p>
            <button
              type="button"
              onClick={() => pickerRef.current?.click()}
              className="mx-auto block min-h-11 px-2 text-xs font-medium text-muted-foreground underline underline-offset-2"
            >
              Ou joindre un enregistrement
            </button>
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}
      </section>
    </div>
  );
}
