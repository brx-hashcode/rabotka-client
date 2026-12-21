import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Briefcase, FileText, Loader2, MapPin, Upload, Wallet, X } from "lucide-react";
import { isValidPhoneNumber, parsePhoneNumber, type Country } from "react-phone-number-input";

import { Seo } from "@/hooks/use-seo";
import { config } from "@/config";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  jobBoardApi,
  type BoardQuestion,
  type CareersCompany,
  type CareersOffer,
} from "@/lib/api/job-board-controller";
import { CompanyLogo } from "@/features/job-board/components/offer-parts";
import { boardOfferPath } from "@/features/job-board/links";
import { usePasted } from "@/features/job-board/use-pasted";
import {
  fieldClass,
  FileQuestionField,
  MAX_FILE_BYTES,
  QuestionField,
  QuestionTitle,
  VoiceQuestionField,
} from "@/features/job-board/components/question-fields";
import {
  answersWithFiles,
  contractLabel,
  markSentHere,
  offerPay,
  offerPlace,
  tabStorage,
  titleWithGender,
  wasSentHere,
} from "@/features/job-board/offer-text";
import { useBoardOffer } from "@/features/job-board/use-board-offer";

const CV_ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** Enough to catch a typo; the server checks it properly. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * The countries Rabotka Business is open in (rabotka-backend
 * `BUSINESS_COUNTRIES`), until the catalog answers: the backend refuses an
 * applicant's number from anywhere else.
 */
const APPLY_COUNTRIES = ["CG", "CD", "CM", "GA", "BJ", "CI", "SN", "SL", "KE", "UG", "RW", "ZM", "MZ"];

const noChanges = () => () => {};

/** The number when it is valid and from an offered country, else null. */
function applicantPhone(value: string, offered: readonly string[]): string | null {
  if (!value || !isValidPhoneNumber(value)) return null;
  const country = parsePhoneNumber(value)?.country;
  return country && offered.includes(country) ? value : null;
}

/**
 * Step 2 of an application from the job board: who they are, their CV and
 * the offer's own questions. No account: it reaches the business exactly
 * like an application from its careers page (source « job-board »).
 */
export default function JobBoardApply() {
  const { slug = "", reference = "" } = useParams();
  const query = useBoardOffer(slug, reference);
  const page = query.data;
  const countries = useQuery({
    queryKey: ["job-board-apply-countries"],
    queryFn: () => jobBoardApi.applyCountries(),
    staleTime: Infinity,
    retry: false,
  });
  const offered = countries.data?.length ? countries.data : APPLY_COUNTRIES;

  const [details, setDetails] = useState({ lastName: "", firstName: "", email: "", phone: "" });
  const [cv, setCv] = useState<File | null>(null);
  const [cvError, setCvError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const pasted = usePasted();
  const [consent, setConsent] = useState(false);
  // Optional, unticked: kept for other posts only if they say so.
  const [keep, setKeep] = useState(false);
  const [trap, setTrap] = useState("");
  const [tried, setTried] = useState(false);
  const [dragging, setDragging] = useState(false);
  const cvInput = useRef<HTMLInputElement>(null);

  const offer = page?.offer;
  const questions = offer?.questions ?? [];
  const aiSignals = offer?.aiSignals === true;
  const offerCountry = offer?.countryCode?.toUpperCase();
  const defaultCountry = (offerCountry && offered.includes(offerCountry) ? offerCountry : "CG") as Country;
  const phone = applicantPhone(details.phone, offered);

  const required = "Ce champ est obligatoire.";
  const errors = {
    lastName: details.lastName.trim() ? "" : required,
    firstName: details.firstName.trim() ? "" : required,
    email: !details.email.trim()
      ? required
      : EMAIL.test(details.email.trim())
        ? ""
        : "Vérifiez l'adresse e-mail.",
    phone: !details.phone ? required : phone ? "" : "Ce numéro n'est pas valide pour ce pays.",
    cv: cv ? "" : "Ajoutez votre CV.",
    consent: consent ? "" : "Cochez cette case pour envoyer votre candidature.",
  };
  const answerError = (q: BoardQuestion) =>
    q.required && !answers[q.id]?.trim() ? "Répondez à cette question." : "";
  const ready = Object.values(errors).every((e) => !e) && questions.every((q) => !answerError(q));
  const shown = (error: string) => (tried ? error : "");

  // « Candidature envoyée » for this tab only: a refresh or « back » shows it
  // again, a link passed on never does.
  const sent = useSyncExternalStore(noChanges, () => wasSentHere(tabStorage(), slug, reference), () => false);
  const send = useMutation({
    mutationFn: () =>
      jobBoardApi.apply(slug, reference, {
        lastName: details.lastName.trim(),
        firstName: details.firstName.trim(),
        email: details.email.trim(),
        phone: phone ?? details.phone,
        cv: cv as File,
        website: trap,
        poolConsent: keep,
        ...answersWithFiles(questions, answers, files, aiSignals ? pasted.counts : undefined),
      }),
    onSuccess: () => markSentHere(tabStorage(), slug, reference),
  });

  function pickCv(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setCvError("Ce fichier dépasse 10 Mo.");
      return;
    }
    setCvError("");
    setCv(file);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ready) {
      send.mutate();
      return;
    }
    setTried(true);
    // To the first thing missing, once the errors are on screen.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>("[data-invalid='true']");
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.querySelector<HTMLElement>("input, textarea, button, select")?.focus({ preventScroll: true });
    });
  }

  const offerPath = boardOfferPath(slug, reference);

  let body;
  if (query.isLoading) {
    body = (
      <div className="space-y-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  } else if (!page || !offer) {
    body = (
      <div className="space-y-3 text-center">
        <h1 className="font-sans text-lg font-semibold">Cette offre n'est plus ouverte</h1>
        <Link to="/job-board" className="inline-block text-sm font-medium underline underline-offset-2">
          Voir les autres offres
        </Link>
      </div>
    );
  } else if (send.isSuccess || sent) {
    body = (
      <div className="space-y-8">
        <div className="space-y-3">
          <h1 className="text-2xl">Candidature envoyée</h1>
          <p className="text-[15px] leading-relaxed text-foreground/80">
            {page.company.name} a bien reçu votre dossier. Un e-mail de confirmation vous a été envoyé.
          </p>
        </div>
        <JoinRabotka />
        <Link to="/job-board" className="inline-block text-sm font-medium underline underline-offset-2">
          Voir les autres offres
        </Link>
      </div>
    );
  } else {
    body = (
      <form onSubmit={submit} noValidate className="space-y-10">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Link
              to={offerPath}
              aria-label="Retour à l'offre"
              title="Retour à l'offre"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/70"
            >
              <ArrowLeft className="size-5" />
            </Link>
            <span className="flex min-w-0 items-center gap-2.5">
              <CompanyLogo company={page.company} className="size-9 rounded-lg" />
              <span className="min-w-0 truncate text-sm">
                <span className="font-semibold">{page.company.name}</span>
                <span className="text-muted-foreground"> recrute</span>
              </span>
            </span>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl leading-tight sm:text-3xl">Postuler</h1>
            <p className="text-base text-muted-foreground sm:text-lg">{titleWithGender(offer.title, offer.language)}</p>
          </div>
        </div>

        <FormStep n={1} title="Vos coordonnées">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Nom first, as people here write their name (and as the CV and the ID do). */}
            <TextField
              title="Nom"
              placeholder="Mbemba"
              autoComplete="family-name"
              value={details.lastName}
              error={shown(errors.lastName)}
              onChange={(v) => setDetails({ ...details, lastName: v })}
            />
            <TextField
              title="Prénom"
              placeholder="Grâce"
              autoComplete="given-name"
              value={details.firstName}
              error={shown(errors.firstName)}
              onChange={(v) => setDetails({ ...details, firstName: v })}
            />
            <TextField
              title="E-mail"
              placeholder="grace.mbemba@exemple.com"
              type="email"
              autoComplete="email"
              value={details.email}
              error={shown(errors.email)}
              onChange={(v) => setDetails({ ...details, email: v })}
            />
            <div className="space-y-1.5" data-invalid={!!shown(errors.phone) || undefined}>
              <span className="text-sm font-medium">Téléphone</span>
              <PhoneInput
                defaultCountry={defaultCountry}
                countries={offered as Country[]}
                value={details.phone}
                onChange={(v) => setDetails({ ...details, phone: v })}
                autoComplete="tel"
                aria-label="Téléphone"
                aria-invalid={!!shown(errors.phone) || undefined}
                className={cn(
                  "rounded-xl bg-background text-base ring-0 focus-within:ring-2 focus-within:ring-inset focus-within:ring-whatsapp/40",
                  shown(errors.phone) && "ring-2 ring-destructive/60",
                )}
              />
              {shown(errors.phone) && <p className="text-sm text-destructive">{errors.phone}</p>}
            </div>
          </div>
        </FormStep>

        <FormStep n={2} title="Votre CV">
        <div className="space-y-1.5" data-invalid={!!shown(errors.cv) || undefined}>
          <input
            ref={cvInput}
            type="file"
            accept={CV_ACCEPT}
            className="hidden"
            onChange={(e) => pickCv(e.target.files?.[0])}
          />
          {cv ? (
            <div className="flex items-center gap-3 rounded-xl bg-background p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime text-lime-foreground">
                <FileText className="size-5" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{cv.name}</span>
              <button
                type="button"
                aria-label="Retirer ce CV"
                onClick={() => {
                  setCv(null);
                  if (cvInput.current) cvInput.current.value = "";
                }}
                className="rounded-lg p-2 hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => cvInput.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pickCv(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex w-full flex-col items-center gap-1.5 rounded-xl bg-background px-4 py-8 text-center transition-colors hover:bg-muted",
                dragging && "bg-lime/30 ring-2 ring-lime",
                shown(errors.cv) && "ring-2 ring-destructive/60",
              )}
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-lime text-lime-foreground">
                <Upload className="size-5" />
              </span>
              <span className="pt-1 font-medium">{dragging ? "Déposez votre CV ici" : "Ajouter votre CV"}</span>
              <span className="text-xs text-muted-foreground">PDF ou Word, 10 Mo au plus</span>
            </button>
          )}
          {(cvError || shown(errors.cv)) && <p className="text-sm text-destructive">{cvError || errors.cv}</p>}
        </div>

        </FormStep>

        {questions.length > 0 && (
          <FormStep n={3} title={`Les questions de ${page.company.name}`}>
        {aiSignals && (
          <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm leading-relaxed text-foreground/80">
            Écrivez avec vos mots : {page.company.name} peut voir si une réponse a été collée, ou si une réponse
            ou le CV semble rédigé par une IA. Votre candidature n'est jamais refusée automatiquement pour cela.
          </p>
        )}

        {questions.map((q) => {
          // A recording ends after the candidate may have typed elsewhere: from the latest state.
          const attach = (file: File | null) => {
            setFiles((prev) => {
              const next = { ...prev };
              if (file) next[q.id] = file;
              else delete next[q.id];
              return next;
            });
            setAnswers((prev) => ({ ...prev, [q.id]: file?.name ?? "" }));
          };
          const error = shown(answerError(q));
          return (
            <div key={q.id} className="space-y-1.5" data-invalid={!!error || undefined}>
              <QuestionTitle question={q} />
              {q.kind === "FILE" ? (
                <FileQuestionField file={files[q.id] ?? null} onChange={attach} />
              ) : q.kind === "VOICE" ? (
                <VoiceQuestionField file={files[q.id] ?? null} onChange={attach} />
              ) : (
                <QuestionField
                  question={q}
                  value={answers[q.id] ?? ""}
                  onChange={(v) => {
                    setAnswers((prev) => ({ ...prev, [q.id]: v }));
                    pasted.changed(q.id, v);
                  }}
                  pasteHandlers={pasted.handlers(q.id)}
                />
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          );
        })}

          </FormStep>
        )}

        {/* Out of sight and of tab order: only a bot fills it. Its name means
            nothing to autofill or a password manager. */}
        <input
          type="text"
          name="rbk_hp_3"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore="true"
          data-form-type="other"
          aria-hidden
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          className="absolute -left-[9999px] size-px opacity-0"
        />

        <FormStep n={questions.length > 0 ? 4 : 3} title="Envoyer">
        <div className="space-y-1.5" data-invalid={!!shown(errors.consent) || undefined}>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={consent}
              onCheckedChange={(c) => setConsent(c === true)}
              aria-invalid={!!shown(errors.consent) || undefined}
              className="mt-0.5"
            />
            <span>
              J'accepte que {page.company.name} traite ces informations pour ma candidature.{" "}
              <Link to="/privacy" target="_blank" rel="noreferrer" className="underline underline-offset-2">
                Confidentialité
              </Link>
            </span>
          </label>
          {shown(errors.consent) && <p className="pl-7 text-sm text-destructive">{errors.consent}</p>}
        </div>

        <label className="flex items-start gap-3 text-sm">
          <Checkbox checked={keep} onCheckedChange={(c) => setKeep(c === true)} className="mt-0.5" />
          <span>
            J'accepte que {page.company.name} garde ma candidature pour me proposer d'autres postes.{" "}
            <span className="text-muted-foreground">Facultatif ; vous pourrez la retirer à tout moment.</span>
          </span>
        </label>

        {send.isError && (
          <p className="text-sm text-destructive">
            {send.error instanceof Error && send.error.message && send.error.message !== "Network error occurred"
              ? send.error.message
              : "La candidature n'a pas pu être envoyée. Réessayez."}
          </p>
        )}

        <button
          type="submit"
          // Never greyed out for something missing: pressing it says what.
          disabled={send.isPending}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-whatsapp text-[17px] font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-50"
        >
          {send.isPending && <Loader2 className="size-5 animate-spin" />}
          Envoyer ma candidature
        </button>
        </FormStep>
      </form>
    );
  }

  const showRecap = !!page && !!offer && !query.isLoading;
  return (
    <div className="section-container pb-16 pt-24 lg:pt-28">
      <Seo title="Postuler – Rabotka" noIndex />
      <div className={cn(showRecap && "lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8")}>
        <section className="rounded-3xl bg-card p-5 sm:p-10">{body}</section>
        {showRecap && page && offer && (
          <OfferRecap
            company={page.company}
            offer={offer}
            offerPath={offerPath}
            sent={send.isSuccess || sent}
          />
        )}
      </div>
    </div>
  );
}

/** A part of the form, numbered: where the candidate is, and what is left. */
function FormStep({ n, title, children }: Readonly<{ n: number; title: string; children: React.ReactNode }>) {
  return (
    <section className="space-y-4">
      <h2 className="flex items-center gap-3 font-sans text-lg font-semibold">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-lime text-sm tabular-nums text-lime-foreground">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Wide screens: the offer applied to stays in sight beside the form, with
 * what happens once it is sent, so the candidate never wonders where it goes.
 */
function OfferRecap({
  company,
  offer,
  offerPath,
  sent,
}: Readonly<{ company: CareersCompany; offer: CareersOffer; offerPath: string; sent: boolean }>) {
  const place = offerPlace(offer);
  const pay = offerPay(offer);
  const steps = [
    "Vous recevez un e-mail de confirmation.",
    `${company.name} étudie votre candidature.`,
    `${company.name} vous recontacte si votre profil correspond.`,
  ];
  return (
    <aside aria-label="L'offre" className="hidden space-y-4 lg:sticky lg:top-28 lg:block">
      <div className="space-y-4 rounded-3xl bg-card p-5">
        <div className="flex items-center gap-3">
          <CompanyLogo company={company} className="size-11" />
          <div className="min-w-0">
            <p className="truncate text-sm text-muted-foreground">{company.name}</p>
            <p className="font-semibold leading-snug">{titleWithGender(offer.title, offer.language)}</p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-1.5 text-xs font-medium">
          {place && (
            <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
              <MapPin className="size-3.5" />
              {place}
            </li>
          )}
          <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground/80">
            <Briefcase className="size-3.5" />
            {contractLabel(offer.employmentType)}
          </li>
          {pay && (
            <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-foreground">
              <Wallet className="size-3.5" />
              {pay}
            </li>
          )}
        </ul>
        <Link to={offerPath} className="inline-block text-sm font-medium underline underline-offset-2">
          Revoir l'offre
        </Link>
      </div>
      {!sent && (
        <div className="space-y-4 rounded-3xl bg-lime p-5 text-lime-foreground">
          <p className="font-semibold">Après l'envoi</p>
          <ol className="space-y-3">
            {steps.map((text, i) => (
              <li key={text} className="flex items-start gap-3 text-sm leading-relaxed">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lime-foreground text-xs font-semibold tabular-nums text-lime">
                  {i + 1}
                </span>
                <span className="pt-0.5">{text}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-lime-foreground/75">Aucun compte à créer.</p>
        </div>
      )}
    </aside>
  );
}

function TextField({
  title,
  value,
  onChange,
  type = "text",
  autoComplete,
  placeholder,
  error,
}: Readonly<{
  title: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  error?: string;
}>) {
  return (
    <label className="block space-y-1.5" data-invalid={!!error || undefined}>
      <span className="text-sm font-medium">{title}</span>
      <Input
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
        className={cn(fieldClass, "placeholder:text-muted-foreground/60", error && "ring-2 ring-destructive/60")}
      />
      {error && <span className="block text-sm text-destructive">{error}</span>}
    </label>
  );
}

/**
 * After applying: the moment to keep the candidate. A Rabotka account, made on
 * WhatsApp where candidates are, brings the next matching offers to their phone.
 */
function JoinRabotka() {
  const steps = [
    "Écrivez à Rabotka sur WhatsApp : votre compte se crée en quelques messages.",
    "Complétez votre profil : vos métiers, votre expérience, votre ville.",
    "Faites valider votre profil : les recruteurs vous font davantage confiance.",
  ];
  return (
    <section className="space-y-4 rounded-2xl bg-muted/60 p-5">
      <h2 className="text-lg">Recevez les prochaines offres sur WhatsApp</h2>
      <p className="text-[15px] leading-relaxed text-foreground/80">
        Créez votre compte Rabotka et faites valider votre profil : les offres qui vous correspondent arrivent sur
        votre téléphone, et les recruteurs peuvent vous trouver.
      </p>
      <ol className="space-y-2.5">
        {steps.map((text, i) => (
          <li key={text} className="flex items-start gap-3 text-[15px] leading-relaxed">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lime text-xs font-semibold tabular-nums text-lime-foreground">
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <a
        href={config.whatsapp.links.worker}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-whatsapp px-6 font-medium text-primary-foreground hover:brightness-95 sm:w-auto"
      >
        Créer mon compte sur WhatsApp
      </a>
      <p className="text-xs text-muted-foreground">Gratuit · sans application à installer</p>
    </section>
  );
}
