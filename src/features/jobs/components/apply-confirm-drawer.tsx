import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  IdCard,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  Square,
  Upload,
  X,
} from "lucide-react";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useApplicationTerms } from "@/hooks/use-application-terms";
import { useJobDetail } from "@/hooks/use-jobs";
import {
  uploadAnswerFile,
  type ApplyAnswer,
  type ApplyQuestion,
} from "@/lib/api/job-feed-controller";
import { cn } from "@/lib/utils";
import { useProfileMe } from "@/hooks/use-profile-me";
import { useProfileCv } from "@/hooks/use-profile-cv";
import type { CvChoice } from "@/lib/api/profile-cv-controller";
import { initialCvChoice } from "@/lib/profile-cv";
import { CvUploadButton } from "@/features/profile-cv/components/cv-upload-button";
import { LiveWaveform } from "@/components/common/live-waveform";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { formatClock, VOICE_MAX_BYTES, VOICE_MAX_SECONDS } from "@/lib/voice-recording";
import { formatDateTime, formatOfferAmount } from "@/lib/utils";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { isDatedMission } from "@/lib/employment-type";

type Props = {
  /** The offer: its questions, if any, are asked here before applying. */
  readonly jobOfferId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  /** MISSION, CDD, CDI…: the engagement warning is a mission's only. */
  readonly employmentType: string | null | undefined;
  /** The mission's start; null (or a closing date) for a CDI, CDD or stage. */
  readonly scheduledAt: string | null;
  readonly address: string;
  readonly amount?: number | null;
  /** ISO code of the offer's pay; XAF when absent. */
  readonly currency?: string;
  readonly isPending?: boolean;
  /** `answers` is set only when the offer asks questions; `cv` is the CV sent. */
  readonly onConfirm: (answers: ApplyAnswer[] | undefined, cv: CvChoice) => void;
};

/**
 * Bottom sheet shown before a worker applies, carrying the engagement warning
 * the WhatsApp flow used to show.
 *
 * Applying to a mission is not a free action — it binds the worker to be there
 * on the day, and to a penalty if they cancel late. That has to be visible
 * before they commit, not discovered afterwards. A CDI, CDD or stage has no
 * start to be late for (the backend never penalises leaving one), so its sheet
 * has neither the warning nor a date: the profile sent is shown below either way.
 */
export function ApplyConfirmDrawer({
  jobOfferId,
  open,
  onOpenChange,
  title,
  employmentType,
  scheduledAt,
  address,
  amount,
  currency,
  isPending,
  onConfirm,
}: Props) {
  const mission = isDatedMission(employmentType);
  const { data: terms } = useApplicationTerms();
  const { price } = useDisplayCurrency(
    terms ? [terms.lateCancellationPenaltyFcfa] : [],
  );
  const { data: me } = useProfileMe();
  // The feed's cards carry no questions: the offer detail does.
  const detail = useJobDetail(open ? jobOfferId : undefined);
  const questions = detail.data?.questions ?? [];
  const [values, setValues] = useState<Record<string, string>>({});
  // « Fichier » questions whose file is still being sent: not yet an answer.
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const busy = Object.values(uploading).some(Boolean);
  const missing = questions.some(
    (q) => q.required && !(values[q.id] ?? "").trim(),
  );
  // « Mon CV » or the Rabotka CV: the worker's default until they pick.
  const profileCv = useProfileCv(open);
  const [picked, setPicked] = useState<CvChoice | null>(null);
  const cv: CvChoice = profileCv.data?.uploaded
    ? (picked ?? initialCvChoice(profileCv.data))
    : "RABOTKA";
  const answers = questions.length
    ? questions
        .filter((q) => (values[q.id] ?? "").trim())
        .map((q) => ({ questionId: q.id, value: values[q.id].trim() }))
    : undefined;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <div className="mx-auto flex max-h-[85vh] w-full flex-col">
          <DrawerHeader className="text-center">
            <DrawerTitle>Confirmer votre candidature</DrawerTitle>
            <DrawerDescription>
              Vous êtes sur le point de postuler à « {title} ».
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-2">
            <CvPicker
              uploadedName={profileCv.data?.uploaded?.fileName ?? null}
              loading={profileCv.isLoading}
              value={cv}
              onChange={setPicked}
            />
            {questions.length > 0 && (
              <Questions
                jobOfferId={jobOfferId}
                questions={questions}
                values={values}
                onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))}
                onUploading={(id, on) => setUploading((s) => ({ ...s, [id]: on }))}
              />
            )}
            <dl className="space-y-2 rounded-xl bg-card p-3 text-left text-sm shadow-soft">
              {mission && (
                <RecapRow label="Date" value={formatDateTime(scheduledAt)} />
              )}
              {amount != null && (
                <RecapRow label="Montant" value={formatOfferAmount(amount, currency)} />
              )}
              <RecapRow label="Adresse" value={address} />
            </dl>

            {mission && (
              <div className="flex gap-3 rounded-xl bg-destructive/10 p-3 text-left">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="space-y-1 text-sm">
                  <p className="font-medium text-destructive">
                    Engagement important
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                    <li>Vos informations seront partagées avec le recruteur.</li>
                    <li>Vous vous engagez à être présent et ponctuel.</li>
                    <li>
                      {terms ? (
                        <>
                          Une annulation moins de {terms.cancellationThresholdHours}{" "}
                          heures avant le début entraîne une pénalité de{" "}
                          <span className="font-medium text-foreground">
                            {price(terms.lateCancellationPenaltyFcfa)}
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          Une annulation tardive entraîne une pénalité.
                        </>
                      )}
                    </li>
                    <li>Votre score de fiabilité est impacté.</li>
                  </ul>
                </div>
              </div>
            )}

            {me && (
              <div className="space-y-2 rounded-xl bg-card p-3 text-left shadow-soft">
                <p className="text-xs font-medium text-muted-foreground">
                  Votre profil sera envoyé
                </p>
                <dl className="space-y-2 text-sm">
                  <RecapRow
                    label="Nom"
                    value={`${me.firstName} ${me.lastName}`}
                  />
                  <RecapRow label="Téléphone" value={me.phone} />
                  {me.email && <RecapRow label="Email" value={me.email} />}
                  {me.reliabilityScore != null && (
                    <RecapRow
                      label="Score de fiabilité"
                      value={`${me.reliabilityScore}/100`}
                    />
                  )}
                </dl>
              </div>
            )}
          </div>

          <DrawerFooter>
            <Button
              className="bg-whatsapp text-white hover:bg-whatsapp active:bg-whatsapp-dark"
              disabled={isPending || detail.isLoading || missing || busy}
              onClick={() => onConfirm(answers, cv)}
            >
              {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Oui, je postule
            </Button>
            <DrawerClose asChild>
              <Button variant="outline" disabled={isPending}>
                Retour
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/**
 * Which CV goes with the application. Without one of their own, the worker is
 * told the Rabotka CV is sent, and may add theirs right here.
 */
function CvPicker({
  uploadedName,
  loading,
  value,
  onChange,
}: Readonly<{
  uploadedName: string | null;
  loading: boolean;
  value: CvChoice;
  onChange: (cv: CvChoice) => void;
}>) {
  if (loading) return null;
  if (!uploadedName) {
    return (
      <div className="space-y-2 rounded-xl bg-card p-3 text-left shadow-soft">
        <p className="text-xs font-medium text-muted-foreground">CV envoyé</p>
        <p className="flex items-start gap-2 text-sm text-foreground">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          Votre CV Rabotka sera envoyé. Vous pouvez aussi ajouter le vôtre.
        </p>
        <CvUploadButton
          variant="outline"
          className="w-full"
          onUploaded={() => onChange("UPLOADED")}
        />
      </div>
    );
  }
  const options: {
    value: CvChoice;
    icon: typeof FileText;
    title: string;
    detail: React.ReactNode;
  }[] = [
    {
      value: "UPLOADED",
      icon: FileText,
      title: "Mon CV",
      detail: <FileName name={uploadedName} />,
    },
    {
      value: "RABOTKA",
      icon: IdCard,
      title: "CV Rabotka",
      detail: "Fait à partir de votre profil",
    },
  ];
  return (
    // `min-w-0`: a fieldset is as wide as its content by default, so a long
    // file name pushed the sheet sideways instead of being cut.
    <fieldset className="min-w-0 space-y-2 rounded-xl bg-card p-3 text-left shadow-soft">
      <legend className="sr-only">CV envoyé</legend>
      <p className="text-xs font-medium text-muted-foreground">CV envoyé</p>
      <div role="radiogroup" aria-label="CV envoyé" className="space-y-1.5">
        {options.map((o) => {
          const selected = value === o.value;
          const Icon = o.icon;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                "flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                selected ? "bg-whatsapp/10" : "bg-background hover:bg-muted",
              )}
            >
              <Icon
                className={cn(
                  "size-5 shrink-0",
                  selected ? "text-whatsapp-dark" : "text-muted-foreground",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {o.title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {o.detail}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full",
                  selected ? "bg-whatsapp text-white" : "bg-muted",
                )}
              >
                {selected && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * A file name on one line, cut in the middle of the name so the extension
 * stays readable: « Fariol-Blondeau-NZIO….pdf ». The full name is the title.
 */
function FileName({ name }: Readonly<{ name: string }>) {
  const dot = name.lastIndexOf(".");
  const [base, ext] =
    dot > 0 && name.length - dot <= 6
      ? [name.slice(0, dot), name.slice(dot)]
      : [name, ""];
  return (
    <span className="flex min-w-0" title={name}>
      <span className="truncate">{base}</span>
      <span className="shrink-0">{ext}</span>
    </span>
  );
}

/** The employer's questions: Oui / Non and choices as pills, a short text otherwise. */
function Questions({
  jobOfferId,
  questions,
  values,
  onChange,
  onUploading,
}: Readonly<{
  jobOfferId: string;
  questions: ApplyQuestion[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
  onUploading: (id: string, on: boolean) => void;
}>) {
  return (
    <div className="space-y-3 rounded-xl bg-card p-3 text-left shadow-soft">
      <p className="text-xs font-medium text-muted-foreground">
        Questions du recruteur
      </p>
      {questions.map((q) => {
        const value = values[q.id] ?? "";
        const choices: [string, string][] =
          q.kind === "YES_NO"
            ? [
                ["yes", "Oui"],
                ["no", "Non"],
              ]
            : q.options.map((o) => [o, o]);
        return (
          // `min-w-0`: see CvPicker, a long file name pushed the sheet sideways.
          <fieldset key={q.id} className="min-w-0 space-y-2">
            <legend className="text-sm font-medium">
              {q.label}
              {!q.required && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  (facultatif)
                </span>
              )}
            </legend>
            {q.kind === "VOICE" ? (
              <VoiceAnswer
                jobOfferId={jobOfferId}
                value={value}
                onChange={(v) => onChange(q.id, v)}
                onUploading={(on) => onUploading(q.id, on)}
              />
            ) : q.kind === "FILE" ? (
              <FileAnswer
                jobOfferId={jobOfferId}
                value={value}
                onChange={(v) => onChange(q.id, v)}
                onUploading={(on) => onUploading(q.id, on)}
              />
            ) : q.kind === "SHORT_TEXT" || q.kind === "LONG_TEXT" ? (
              <textarea
                value={value}
                onChange={(e) => onChange(q.id, e.target.value)}
                maxLength={q.kind === "LONG_TEXT" ? 3000 : 300}
                rows={q.kind === "LONG_TEXT" ? 6 : 2}
                placeholder="Votre réponse"
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-whatsapp/40"
              />
            ) : q.kind === "NUMBER" || q.kind === "DATE" ? (
              <input
                type={q.kind === "NUMBER" ? "number" : "date"}
                inputMode={q.kind === "NUMBER" ? "decimal" : undefined}
                min={q.kind === "NUMBER" ? 0 : undefined}
                value={value}
                onChange={(e) => onChange(q.id, e.target.value)}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-whatsapp/40"
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {choices.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={value === v}
                    onClick={() => onChange(q.id, value === v ? "" : v)}
                    className={cn(
                      "inline-flex items-center rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                      value === v
                        ? "border-whatsapp bg-whatsapp/10 text-whatsapp-dark"
                        : "bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}

/** Up to 10 MB: a diploma, a letter, a photo of a certificate. */
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp";

/**
 * A « Fichier » question: the file is sent as soon as it is picked, and its
 * answer (`<id>:<name>`) goes with the application.
 */
function FileAnswer({
  jobOfferId,
  value,
  onChange,
  onUploading,
}: Readonly<{
  jobOfferId: string;
  value: string;
  onChange: (value: string) => void;
  onUploading: (on: boolean) => void;
}>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // The name the candidate gave the file, after the id.
  const name = value ? value.slice(value.indexOf(":") + 1) : "";

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("Ce fichier dépasse 10 Mo.");
      return;
    }
    setError("");
    setPending(true);
    onUploading(true);
    try {
      const sent = await uploadAnswerFile(jobOfferId, file);
      onChange(sent.value);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Le fichier n'a pas pu être envoyé. Réessayez.",
      );
    } finally {
      setPending(false);
      onUploading(false);
    }
  }

  if (name) {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
        <Paperclip className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-sm font-medium">
          <FileName name={name} />
        </span>
        <button
          type="button"
          aria-label="Retirer ce fichier"
          onClick={() => onChange("")}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <label
        className={cn(
          "flex cursor-pointer items-center gap-2 rounded-lg border border-dashed bg-background px-3 py-2.5 text-sm hover:bg-muted",
          pending && "pointer-events-none opacity-60",
        )}
      >
        {pending ? (
          <Loader2 className="size-4 shrink-0 animate-spin" />
        ) : (
          <Paperclip className="size-4 shrink-0" />
        )}
        <span className="min-w-0">
          <span className="block font-medium">
            {pending ? "Envoi du fichier…" : "Joindre un fichier"}
          </span>
          <span className="block text-xs text-muted-foreground">
            PDF, Word ou photo, 10 Mo au plus
          </span>
        </span>
        <input
          type="file"
          accept={FILE_ACCEPT}
          className="sr-only"
          disabled={pending}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/**
 * A « Réponse vocale » question: up to 2 minutes recorded in the app, sent as
 * soon as it stops (so an optional answer is never silently left out), and
 * listened back; its answer (`<id>:<name>`) goes with the application. Where
 * the mic is unavailable or refused, a file picker (the phone's recorder).
 * Laid out like the business careers page: a tile to start, the voice as a
 * live waveform while it records, the recording to play back once done.
 */
function VoiceAnswer({
  jobOfferId,
  value,
  onChange,
  onUploading,
}: Readonly<{
  jobOfferId: string;
  value: string;
  onChange: (value: string) => void;
  onUploading: (on: boolean) => void;
}>) {
  const recorder = useVoiceRecorder({
    onRecorded: (recorded) => {
      if (!recorded) {
        setError("Rien n'a été enregistré. Réessayez.");
        return;
      }
      keep(recorded.file, recorded.seconds);
    },
  });
  const { phase, seconds, analyser } = recorder;
  const [fallback, setFallback] = useState(!recorder.canRecord);
  const [clip, setClip] = useState<{
    file: File;
    url: string;
    seconds: number | null;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const urlRef = useRef<string | null>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  function keep(file: File, length: number | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setClip({ file, url, seconds: length });
    void send(file);
  }

  function discard() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setClip(null);
    setError("");
    onChange("");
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

  const stop = recorder.stop;

  function restart() {
    discard();
    void start();
  }

  async function send(file: File) {
    if (file.size > VOICE_MAX_BYTES) {
      setError("Cet enregistrement dépasse 8 Mo.");
      return;
    }
    setError("");
    setPending(true);
    onUploading(true);
    try {
      const sent = await uploadAnswerFile(jobOfferId, file, "VOICE");
      onChange(sent.value);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "L'enregistrement n'a pas pu être envoyé. Réessayez.",
      );
    } finally {
      setPending(false);
      onUploading(false);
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
        if (f) keep(f, null);
      }}
    />
  );

  let body: ReactNode;
  if (clip) {
    body = (
      <div className="space-y-2.5 rounded-xl bg-background p-3">
        <audio controls src={clip.url} preload="metadata" className="h-10 w-full" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {pending ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Envoi…
            </span>
          ) : value ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Check className="size-3.5 shrink-0 text-whatsapp-dark" />
              {clip.seconds !== null
                ? `Votre réponse (${formatClock(clip.seconds)}) est prête.`
                : "Votre enregistrement est prêt."}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void send(clip.file)}
              className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-medium text-background"
            >
              Réessayer l'envoi
            </button>
          )}
          <span className="flex items-center gap-1">
            {!fallback && (
              <button
                type="button"
                onClick={restart}
                disabled={pending}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium hover:bg-card disabled:opacity-60"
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
              disabled={pending}
              className="rounded-lg p-2 hover:bg-card disabled:opacity-60"
            >
              <X className="size-4" />
            </button>
          </span>
        </div>
      </div>
    );
  } else if (value) {
    // Sent earlier (the drawer was reopened): nothing to play back here.
    body = (
      <div className="flex items-center gap-2 rounded-xl bg-background px-3 py-2.5">
        <Check className="size-4 shrink-0 text-whatsapp-dark" />
        <span className="min-w-0 flex-1 text-sm font-medium">
          Réponse vocale prête
        </span>
        <button
          type="button"
          onClick={discard}
          className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium hover:bg-card"
        >
          <RotateCcw className="size-4" />
          Recommencer
        </button>
      </div>
    );
  } else if (phase === "recording") {
    body = (
      <div className="flex items-center gap-3 rounded-xl bg-background px-3 py-2.5">
        <span aria-hidden className="relative flex size-2.5 shrink-0">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">
          {formatClock(seconds)} / {formatClock(VOICE_MAX_SECONDS)}
        </span>
        <LiveWaveform analyser={analyser} />
        <button
          type="button"
          onClick={stop}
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
            <span className="block text-sm font-medium">
              Joindre un enregistrement
            </span>
            <span className="block text-xs text-muted-foreground">
              Fichier audio, 2 minutes et 8 Mo au plus
            </span>
          </span>
        </button>
        {!error && (
          <p className="text-xs text-muted-foreground">
            L'enregistrement n'est pas disponible ici : touchez « Joindre un
            enregistrement » pour vous enregistrer avec votre téléphone.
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
          disabled={phase === "starting"}
          className="flex w-full items-center gap-3 rounded-xl bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted disabled:opacity-60"
        >
          {phase === "starting" ? (
            <Loader2 className="size-5 shrink-0 animate-spin" />
          ) : (
            <Mic className="size-5 shrink-0" />
          )}
          <span className="min-w-0">
            <span className="block text-sm font-medium">
              Enregistrer ma réponse
            </span>
            <span className="block text-xs text-muted-foreground">
              2 minutes au plus. Votre téléphone vous demandera l'accès au micro.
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
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function RecapRow({
  label,
  value,
}: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere] font-medium text-foreground">
        {value}
      </dd>
    </div>
  );
}
