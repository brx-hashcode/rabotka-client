import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, Paperclip, RotateCcw, Square, Upload, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { LiveWaveform } from "@/components/common/live-waveform";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { formatClock, VOICE_MAX_BYTES, VOICE_MAX_SECONDS } from "@/lib/voice-recording";
import { cn } from "@/lib/utils";
import type { BoardQuestion } from "@/lib/api/job-board-controller";
import type { PasteHandlers } from "../use-pasted";

/*
 * The offer's own questions on the public application form. Unlike the
 * in-app apply drawer, nothing is uploaded on its own: a « Fichier » or
 * « Réponse vocale » answer is kept here and sent with the application, as
 * on the business's careers page.
 */

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp";

export const fieldClass =
  "h-12 rounded-xl border-0 bg-background px-4 text-base shadow-none ring-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-whatsapp/40 focus-visible:ring-offset-0";

export function QuestionTitle({ question: q }: Readonly<{ question: BoardQuestion }>) {
  return (
    <p className="text-sm font-medium">
      {q.label}
      {q.required ? (
        <span className="text-destructive"> *</span>
      ) : (
        <span className="font-normal text-muted-foreground"> (facultatif)</span>
      )}
    </p>
  );
}

/** Oui/Non, a choice, a number, a date, or text. */
export function QuestionField({
  question: q,
  value,
  onChange,
  pasteHandlers,
}: Readonly<{
  question: BoardQuestion;
  value: string;
  onChange: (v: string) => void;
  pasteHandlers: PasteHandlers;
}>) {
  if (q.kind === "YES_NO") {
    return (
      <div className="flex gap-2">
        {[
          { value: "yes", text: "Oui" },
          { value: "no", text: "Non" },
        ].map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-11 flex-1 rounded-full text-sm font-medium transition-colors sm:flex-none sm:px-8",
              value === o.value ? "bg-foreground text-background" : "bg-background hover:bg-muted",
            )}
          >
            {o.text}
          </button>
        ))}
      </div>
    );
  }
  if (q.kind === "CHOICE") {
    return (
      <NativeSelect
        aria-label={q.label}
        options={q.options.map((o) => ({ value: o, label: o }))}
        value={value}
        onValueChange={onChange}
        placeholder="Choisir"
      />
    );
  }
  if (q.kind === "LONG_TEXT") {
    return (
      <div className="space-y-1">
        <Textarea
          {...pasteHandlers}
          value={value}
          maxLength={3000}
          rows={7}
          onChange={(e) => onChange(e.target.value)}
          aria-label={q.label}
          className="min-h-40 rounded-2xl border-0 bg-background px-4 py-3 text-base shadow-none focus-visible:ring-2 focus-visible:ring-whatsapp/40 focus-visible:ring-offset-0"
        />
        <p className="text-right text-xs tabular-nums text-muted-foreground">
          {value.length} / 3 000
        </p>
      </div>
    );
  }
  return (
    <Input
      {...pasteHandlers}
      value={value}
      type={q.kind === "NUMBER" ? "number" : q.kind === "DATE" ? "date" : "text"}
      inputMode={q.kind === "NUMBER" ? "decimal" : undefined}
      min={q.kind === "NUMBER" ? 0 : undefined}
      maxLength={300}
      onChange={(e) => onChange(e.target.value)}
      aria-label={q.label}
      className={fieldClass}
    />
  );
}

/** A question answered with a document: picked here, sent with the application. */
export function FileQuestionField({
  file,
  onChange,
}: Readonly<{ file: File | null; onChange: (file: File | null) => void }>) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <div className="space-y-1.5">
      <input
        ref={input}
        type="file"
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (!picked) return;
          if (picked.size > MAX_FILE_BYTES) {
            setError("Ce fichier dépasse 10 Mo.");
            return;
          }
          setError("");
          onChange(picked);
        }}
      />
      {file ? (
        <div className="flex items-center gap-3 rounded-xl bg-background p-3">
          <Paperclip className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{file.name}</span>
          <button
            type="button"
            aria-label="Retirer ce fichier"
            onClick={() => onChange(null)}
            className="rounded-lg p-2 hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted"
        >
          <Upload className="size-5 shrink-0" />
          <span className="min-w-0">
            <span className="block text-sm font-medium">Joindre un fichier</span>
            <span className="block text-xs text-muted-foreground">PDF, Word ou photo, 10 Mo au plus</span>
          </span>
        </button>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/**
 * « Réponse vocale »: up to 2 minutes recorded here and listened back, or an
 * audio file where the microphone is out of reach (an in-app browser, an old
 * phone: the picker then offers the phone's own recorder). Kept until the
 * application is sent.
 */
export function VoiceQuestionField({
  file,
  onChange,
}: Readonly<{ file: File | null; onChange: (file: File | null) => void }>) {
  const [error, setError] = useState("");
  const [clip, setClip] = useState<{ url: string; seconds: number | null } | null>(null);
  const urlRef = useRef<string | null>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const recorder = useVoiceRecorder({
    onRecorded: (recorded) => {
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

  function keep(picked: File, seconds: number | null) {
    if (picked.size > VOICE_MAX_BYTES) {
      setError("Cet enregistrement dépasse 8 Mo.");
      return;
    }
    if (seconds !== null && seconds > VOICE_MAX_SECONDS + 1) {
      setError("Cet enregistrement dépasse 2 minutes.");
      return;
    }
    setError("");
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(picked);
    setClip({ url: urlRef.current, seconds });
    onChange(picked);
  }

  /** A file picked: its length when the browser can read it, else the server checks. */
  function pick(picked: File) {
    const url = URL.createObjectURL(picked);
    const probe = new Audio();
    const done = (seconds: number | null) => {
      URL.revokeObjectURL(url);
      keep(picked, seconds);
    };
    probe.preload = "metadata";
    probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) ? probe.duration : null);
    probe.onerror = () => done(null);
    probe.src = url;
  }

  function discard() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setClip(null);
    setError("");
    onChange(null);
  }

  async function start() {
    setError("");
    if (!(await recorder.start())) {
      setFallback(true);
      setError(
        "Le micro n'est pas autorisé. Autorisez-le dans les réglages de votre navigateur, ou joignez un enregistrement fait avec votre téléphone.",
      );
    }
  }

  const picker = (
    <input
      ref={pickerRef}
      type="file"
      accept="audio/*"
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) pick(f);
      }}
    />
  );

  let body;
  if (file && clip) {
    body = (
      <div className="space-y-2.5 rounded-xl bg-background p-3">
        <audio controls src={clip.url} preload="metadata" className="h-10 w-full" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Check className="size-3.5 shrink-0 text-whatsapp-dark" />
            {clip.seconds !== null
              ? `Votre réponse (${formatClock(clip.seconds)}) : écoutez-la avant d'envoyer.`
              : "Votre enregistrement : écoutez-le avant d'envoyer."}
          </span>
          <span className="flex items-center gap-1">
            {!fallback && (
              <button
                type="button"
                onClick={() => {
                  discard();
                  void start();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium hover:bg-muted"
              >
                <RotateCcw className="size-4" />
                Recommencer
              </button>
            )}
            <button
              type="button"
              aria-label="Retirer cet enregistrement"
              title="Retirer cet enregistrement"
              onClick={discard}
              className="rounded-lg p-2 hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </span>
        </div>
      </div>
    );
  } else if (recorder.phase === "recording") {
    body = (
      <div className="flex items-center gap-3 rounded-xl bg-background px-3 py-2.5">
        <span aria-hidden className="relative flex size-2.5 shrink-0">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">
          {formatClock(recorder.seconds)} / {formatClock(VOICE_MAX_SECONDS)}
        </span>
        <LiveWaveform analyser={recorder.analyser} />
        <button
          type="button"
          onClick={recorder.stop}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-medium text-background"
        >
          <Square className="size-3.5 fill-current" />
          Arrêter
        </button>
      </div>
    );
  } else if (fallback) {
    body = (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pickerRef.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted"
        >
          <Upload className="size-5 shrink-0" />
          <span className="min-w-0">
            <span className="block text-sm font-medium">Joindre un enregistrement</span>
            <span className="block text-xs text-muted-foreground">Fichier audio, 2 minutes et 8 Mo au plus</span>
          </span>
        </button>
        {!error && (
          <p className="text-xs text-muted-foreground">
            Ce navigateur ne peut pas enregistrer. Sur un téléphone, touchez « Joindre un enregistrement » pour vous
            enregistrer, ou ouvrez cette page dans Chrome ou Safari.
          </p>
        )}
      </div>
    );
  } else {
    body = (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => void start()}
          disabled={recorder.phase === "starting"}
          className="flex w-full items-center gap-3 rounded-xl bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted disabled:opacity-60"
        >
          {recorder.phase === "starting" ? (
            <Loader2 className="size-5 shrink-0 animate-spin" />
          ) : (
            <Mic className="size-5 shrink-0" />
          )}
          <span className="min-w-0">
            <span className="block text-sm font-medium">Enregistrer ma réponse</span>
            <span className="block text-xs text-muted-foreground">
              2 minutes au plus. Votre navigateur vous demandera l'accès au micro.
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => pickerRef.current?.click()}
          className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          Ou joindre un enregistrement déjà fait
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {picker}
      {body}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
