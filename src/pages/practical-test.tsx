import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Lock, TimerOff } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ScreenHeader } from "@/features/employer/components/screen-header";
import { useGoBack } from "@/hooks/use-go-back";
import { practicalTestContent as content } from "@/content/practical-test/test";
import { isNetworkError, serverMessage } from "@/lib/api/errors";
import {
  getPracticalTest,
  leavePracticalTest,
  practicalTestKey,
  savePracticalTest,
  startPracticalTest,
  submitPracticalTest,
  type PracticalTestView,
  type TestQuestion,
} from "@/lib/api/practical-test-controller";
import { isRabotkaToken, leaveWarning, LOW_TIME_MS, remainingText, unanswered } from "@/lib/practical-test";
import { cn } from "@/lib/utils";

/** Answers are saved this long after the last change. */
const SAVE_DELAY_MS = 800;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/**
 * « Test pratique » a business sent this worker, taken here in the app (and
 * in WhatsApp's browser, where its button opens): the same test and rules as
 * a careers-page candidate's on the business site. Leaving the screen counts:
 * the first time a warning, the second the test ends and the saved answers
 * are graded. The signed link is the key; no sign-in is needed.
 */
export default function PracticalTestPage() {
  const { token = "" } = useParams<{ token: string }>();
  const valid = isRabotkaToken(token);
  const query = useQuery({
    queryKey: practicalTestKey(token),
    queryFn: () => getPracticalTest(token),
    enabled: valid,
    retry: false,
    // Answers are saved as typed: a refetch must not wipe what is on screen.
    refetchOnWindowFocus: false,
  });
  const view = query.data;
  // From WhatsApp there is no history: back to the notices, where the test came from.
  const goBack = useGoBack("/notifications");
  // No way back while it runs: leaving counts.
  const running = view?.state === "STARTED";

  return (
    <>
      {!running && <ScreenHeader title={content.screenTitle} onBack={goBack} />}
      <div className={cn("mx-auto w-full space-y-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))]", running ? "pt-6" : "pt-2")}>
        {!valid || (query.isError && !isNetworkError(query.error)) ? (
          <Card>
            <h1 className="text-lg font-semibold">{content.invalidTitle}</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{content.invalid}</p>
          </Card>
        ) : query.isError ? (
          <Card>
            <p className="text-sm leading-relaxed text-muted-foreground">{content.unavailable}</p>
            <Button variant="secondary" className="mt-4 w-full" onClick={() => void query.refetch()}>
              {content.retry}
            </Button>
          </Card>
        ) : !view ? (
          <Card className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {content.loading}
          </Card>
        ) : (
          <>
            <Header view={view} />
            {view.state === "TODO" && <Intro token={token} view={view} />}
            {view.state === "STARTED" && view.questions && (
              <Running token={token} view={view} questions={view.questions} initialAnswers={view.answers ?? []} />
            )}
            {(view.state === "DONE" || view.state === "CLOSED") && <Ended view={view} />}
          </>
        )}
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          {content.private}
        </p>
      </div>
    </>
  );
}

function Card({ className, children }: Readonly<{ className?: string; children: React.ReactNode }>) {
  return <section className={cn("rounded-2xl bg-card p-5 shadow-soft", className)}>{children}</section>;
}

function Header({ view }: Readonly<{ view: PracticalTestView }>) {
  return (
    <Card className="flex items-center gap-3">
      <Avatar className="size-11 shrink-0 rounded-xl">
        {view.business.logoUrl && <AvatarImage src={view.business.logoUrl} alt="" className="object-contain" />}
        <AvatarFallback className="rounded-xl bg-lime font-semibold text-lime-foreground">
          {initials(view.business.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{view.business.name}</p>
        <p className="truncate text-xs text-muted-foreground">{content.eyebrow(view.jobTitle)}</p>
      </div>
    </Card>
  );
}

function Intro({ token, view }: Readonly<{ token: string; view: PracticalTestView }>) {
  const queryClient = useQueryClient();
  const start = useMutation({
    mutationFn: () => startPracticalTest(token),
    onSuccess: (next) => queryClient.setQueryData(practicalTestKey(token), next),
    onError: () => void queryClient.invalidateQueries({ queryKey: practicalTestKey(token) }),
  });
  const day = format(new Date(view.expiresAt), "d MMMM", { locale: fr });
  const rules = [
    content.rules.stayOnPage,
    content.rules.count(view.questionCount),
    view.timeLimitMinutes ? content.rules.time(view.timeLimitMinutes) : content.rules.noTime,
    content.rules.saved,
    content.rules.once,
  ];
  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold leading-tight">{content.title(view.business.name)}</h1>
        <p className="text-sm text-muted-foreground">{content.until(day)}</p>
      </div>
      <ul className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
        {rules.map((r, i) => (
          <li key={r} className={cn("flex gap-2", i === 0 && "font-medium")}>
            <span aria-hidden className="text-muted-foreground">
              •
            </span>
            {r}
          </li>
        ))}
      </ul>
      {start.isError && <p className="text-sm text-destructive">{serverMessage(start.error) ?? content.failed}</p>}
      <Button size="lg" className="w-full" onClick={() => start.mutate()} disabled={start.isPending}>
        {start.isPending && <Loader2 className="animate-spin" />}
        {content.start}
      </Button>
    </Card>
  );
}

function Running({
  token,
  view,
  questions,
  initialAnswers,
}: Readonly<{ token: string; view: PracticalTestView; questions: TestQuestion[]; initialAnswers: (string | null)[] }>) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<string[]>(() => questions.map((_, i) => initialAnswers[i] ?? ""));
  const [confirming, setConfirming] = useState(false);
  const [left, setLeft] = useState<number | null>(() =>
    view.deadlineAt ? new Date(view.deadlineAt).getTime() - Date.now() : null,
  );
  const dirty = useRef(false);
  // The departures already read in the warning (a reload counts as one too).
  const [seen, setSeen] = useState(0);
  // The answers as they are now, for the message sent as the screen hides.
  const latest = useRef(answers);
  useEffect(() => {
    latest.current = answers;
  }, [answers]);

  const save = useMutation({ mutationFn: (a: string[]) => savePracticalTest(token, a) });
  const submit = useMutation({
    mutationFn: () => submitPracticalTest(token, answers),
    onSuccess: (next) => queryClient.setQueryData(practicalTestKey(token), next),
    // The time ran out meanwhile: the screen shows what the server made of it.
    onError: () => void queryClient.invalidateQueries({ queryKey: practicalTestKey(token) }),
  });

  // Saved a moment after each change, so leaving loses nothing.
  useEffect(() => {
    if (!dirty.current) return;
    const id = setTimeout(() => save.mutate(answers), SAVE_DELAY_MS);
    return () => clearTimeout(id);
    // Only a change of answers saves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);

  // The clock; at zero the server grades what was saved.
  useEffect(() => {
    if (!view.deadlineAt) return;
    const end = new Date(view.deadlineAt).getTime();
    const id = setInterval(() => {
      const ms = end - Date.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(id);
        void savePracticalTest(token, latest.current)
          .catch(() => undefined)
          .finally(() => void queryClient.invalidateQueries({ queryKey: practicalTestKey(token) }));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [view.deadlineAt, token, queryClient]);

  // Handing in: the screen hiding meanwhile is not leaving the test.
  const handingIn = useRef(false);
  useEffect(() => {
    handingIn.current = submit.isPending;
  }, [submit.isPending]);

  // Leaving: told to the server as the screen hides (answers kept); on
  // return, the test as the server now sees it — warned, or ended. Going to
  // another screen of the app hides nothing, so it is read from the address.
  useEffect(() => {
    const path = window.location.pathname;
    let sent: Promise<unknown> | null = null;
    const leave = () => {
      if (handingIn.current) return;
      sent ??= leavePracticalTest(token, latest.current)
        .then((next) => queryClient.setQueryData(practicalTestKey(token), next))
        .catch(() => undefined);
    };
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        leave();
        return;
      }
      const after = sent ?? Promise.resolve();
      sent = null;
      void after.then(() => queryClient.invalidateQueries({ queryKey: practicalTestKey(token) }));
    };
    document.addEventListener("visibilitychange", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      if (window.location.pathname !== path) leave();
    };
  }, [token, queryClient]);

  const set = (i: number, value: string) => {
    dirty.current = true;
    setAnswers((all) => all.map((a, j) => (j === i ? value : a)));
  };
  const blank = unanswered(answers);
  const low = left !== null && left <= LOW_TIME_MS;
  const choice = (on: boolean) =>
    cn(
      "flex min-h-11 w-full items-center rounded-xl px-4 py-2.5 text-left text-sm transition-colors",
      on ? "bg-primary font-medium text-primary-foreground" : "bg-muted/60 active:bg-muted",
    );

  return (
    <>
      <Dialog open={leaveWarning(view.leftCount, view.leaveLimit, seen)} onOpenChange={(o) => !o && setSeen(view.leftCount)}>
        <DialogContent hideClose className="w-[calc(100vw-2rem)] max-w-sm gap-3 rounded-2xl p-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <AlertTriangle className="size-5" />
          </span>
          <DialogTitle className="text-lg font-semibold">{content.leftTitle}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">{content.left}</DialogDescription>
          <Button size="lg" className="w-full" onClick={() => setSeen(view.leftCount)}>
            {content.leftOk}
          </Button>
        </DialogContent>
      </Dialog>

      <div className="sticky top-2 z-10 flex items-center justify-between gap-3 rounded-2xl bg-card/95 px-4 py-3 shadow-soft backdrop-blur">
        <span className="text-xs text-muted-foreground">
          {save.isPending ? content.saving : save.isSuccess ? content.saved : content.answered(answers.length - blank, answers.length)}
          {view.leftCount > 0 && <span className="block text-amber-700">{content.leftOnce}</span>}
        </span>
        {left !== null ? (
          <span
            role="timer"
            aria-label={content.timeLeft}
            className={cn("inline-flex items-center gap-1.5 font-semibold tabular-nums", low ? "text-destructive" : "text-foreground")}
          >
            <Clock className="size-4" />
            {remainingText(left)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{content.noTimeShort}</span>
        )}
      </div>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.label} className="space-y-3 rounded-2xl bg-card p-5 shadow-soft">
            <p className="font-medium leading-snug">
              <span className="text-muted-foreground">{i + 1}. </span>
              {q.label}
            </p>
            {q.kind === "CHOICE" && (
              <div role="radiogroup" aria-label={q.label} className="space-y-2">
                {q.options.map((o, j) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={answers[i] === String(j)}
                    onClick={() => set(i, String(j))}
                    className={choice(answers[i] === String(j))}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            {q.kind === "YES_NO" && (
              <div role="radiogroup" aria-label={q.label} className="flex gap-2">
                {(["yes", "no"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={answers[i] === v}
                    onClick={() => set(i, v)}
                    className={cn(choice(answers[i] === v), "justify-center")}
                  >
                    {content[v]}
                  </button>
                ))}
              </div>
            )}
            {q.kind === "NUMBER" && (
              <input
                value={answers[i]}
                onChange={(e) => set(i, e.target.value)}
                inputMode="decimal"
                maxLength={40}
                aria-label={q.label}
                placeholder={content.numberPlaceholder}
                className={cn(
                  "block min-h-11 w-full rounded-xl px-4 py-2.5 text-base tabular-nums outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  answers[i]?.trim() ? "bg-primary/10 font-medium" : "bg-muted/60",
                )}
              />
            )}
          </li>
        ))}
      </ol>

      <Card className="space-y-3">
        {confirming && blank > 0 && <p className="text-sm">{content.confirmBlank(blank)}</p>}
        {submit.isError && <p className="text-sm text-destructive">{serverMessage(submit.error) ?? content.failed}</p>}
        <Button
          size="lg"
          className="w-full"
          disabled={submit.isPending}
          onClick={() => (blank > 0 && !confirming ? setConfirming(true) : submit.mutate())}
        >
          {submit.isPending && <Loader2 className="animate-spin" />}
          {confirming && blank > 0 ? content.submitAnyway : content.submit}
        </Button>
      </Card>
    </>
  );
}

function Ended({ view }: Readonly<{ view: PracticalTestView }>) {
  const done = view.state === "DONE";
  const leftPage = view.endedBy === "LEFT_PAGE";
  const Icon = leftPage ? AlertTriangle : done ? CheckCircle2 : TimerOff;
  return (
    <Card>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            leftPage ? "bg-amber-100 text-amber-800" : done ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">{leftPage ? content.leftEndedTitle : done ? content.doneTitle : content.closedTitle}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {leftPage ? content.leftEnded(view.business.name) : done ? content.done(view.business.name) : content.closed}
          </p>
        </div>
      </div>
    </Card>
  );
}
