import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Check, ChevronRight, Clock, Loader2, Mic, Smartphone, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  useBuyPractice,
  useBuyPracticeWithWallet,
  useStartPractice,
} from "@/hooks/use-interview-practice";
import type { PracticeState } from "@/lib/api/interview-practice-controller";
import { serverMessage } from "@/lib/api/errors";
import {
  allowanceHint,
  formatSessionDate,
  formatWhen,
  practiceAction,
  practicePath,
  practiceSessionPath,
} from "@/lib/interview-practice";
import { cn } from "@/lib/utils";
import { primePracticeAudio } from "../practice-audio";

/**
 * « S'entraîner à l'entretien »: what it is, what can be done now (start,
 * resume, pay for one more session, wait for the daily cap) and the past
 * sessions with their score, each opening its debrief. On the interview
 * screen and at the top of the practice page.
 *
 * `waitingPayment`: back from the pay page while the session is not counted
 * yet (the payment may still be landing, or may have been left): the page
 * asks again for a minute, and says so above the way to pay.
 */
export function PracticeCard({
  interviewId,
  state,
  waitingPayment = false,
  className,
}: Readonly<{
  interviewId: string;
  state: PracticeState;
  waitingPayment?: boolean;
  className?: string;
}>) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const start = useStartPractice(interviewId);
  const action = practiceAction(state);
  const hint = allowanceHint(state);

  // `prime`: inside the tap, sound and microphone for the hands-free session
  // (not after a wallet payment, which is no longer the tap: the session
  // screen then asks for one).
  const begin = (prime = true) => {
    if (prime) primePracticeAudio();
    start.mutate(undefined, {
      onSuccess: (session) => navigate(practiceSessionPath(interviewId, session.id)),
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
    <section className={cn("space-y-4 rounded-xl bg-card p-4", className)}>
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lime text-lime-foreground">
          <Mic className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 className="font-semibold leading-snug">S'entraîner à l'entretien</h2>
          <p className="text-sm text-muted-foreground">
            {state.questions} questions d'entretien à l'oral, comme le jour J. Vous
            répondez à voix haute, l'IA vous écoute et vous fait un bilan, que vous
            seul voyez.
          </p>
        </div>
      </div>

      {action.kind === "start" && (
        <div className="space-y-1.5">
          <Button
            type="button"
            className="h-12 w-full rounded-full"
            disabled={start.isPending}
            onClick={() => begin()}
          >
            {start.isPending ? (
              <Loader2 className="mr-2 animate-spin" />
            ) : (
              <Mic className="mr-2" />
            )}
            {start.isPending
              ? "Préparation de vos questions…"
              : "Commencer l'entraînement"}
          </Button>
          {hint && !start.isPending && (
            <p className="text-center text-xs text-muted-foreground">{hint}</p>
          )}
        </div>
      )}

      {action.kind === "resume" && (
        <Button
          type="button"
          className="h-12 w-full rounded-full"
          onClick={() => {
            primePracticeAudio();
            navigate(practiceSessionPath(interviewId, action.practiceId));
          }}
        >
          <Mic className="mr-2" />
          Reprendre
        </Button>
      )}

      {action.kind === "pay" && (
        <>
          {waitingPayment && (
            <p className="flex items-center gap-2 rounded-lg bg-background px-3 py-3 text-sm">
              <Loader2 className="size-4 shrink-0 animate-spin" />
              Vous venez de payer ? Votre séance s'ajoute dans quelques secondes.
            </p>
          )}
          <PayChoice
            interviewId={interviewId}
            state={state}
            onPaid={() => begin(false)}
          />
        </>
      )}

      {action.kind === "wait" && (
        <p className="flex gap-2 rounded-lg bg-background px-3 py-3 text-sm">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span>
            Vous avez fait 3 séances en 24 heures.
            {action.nextAt
              ? ` Vous pourrez recommencer ${formatWhen(action.nextAt)}.`
              : " Vous pourrez recommencer demain."}
          </span>
        </p>
      )}

      {action.kind === "closed" && (
        <p className="text-sm text-muted-foreground">
          {state.sessions.length > 0
            ? "L'entraînement est fermé pour cet entretien. Vos bilans restent ici."
            : "L'entraînement n'est plus possible pour cet entretien."}
        </p>
      )}

      {state.sessions.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Vos séances</p>
          <ul className="-mx-2">
            {state.sessions.map((s) => (
              <li key={s.id}>
                <Link
                  to={practiceSessionPath(interviewId, s.id)}
                  onClick={() => {
                    if (s.status === "IN_PROGRESS") primePracticeAudio();
                  }}
                  className="flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-sm active:bg-muted"
                >
                  <span className="min-w-0 flex-1">{formatSessionDate(s.createdAt)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {s.status === "IN_PROGRESS"
                      ? "En cours"
                      : s.score !== null
                        ? `${s.score}/100`
                        : "Bilan en cours"}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * One more session: from the wallet when its balance covers the price,
 * otherwise (or by choice) by mobile money on the pay page, which comes back
 * to the practice. The price is the backend's label, shown as is.
 */
function PayChoice({
  interviewId,
  state,
  onPaid,
}: Readonly<{ interviewId: string; state: PracticeState; onPaid: () => void }>) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const withWallet = useBuyPracticeWithWallet(interviewId);
  const byMobile = useBuyPractice(interviewId);
  const walletOk = !!state.wallet?.enough;
  const [method, setMethod] = useState<"wallet" | "mobile">(walletOk ? "wallet" : "mobile");
  const busy = withWallet.isPending || byMobile.isPending;
  const label = state.price?.label ?? "";

  const fail = (err: unknown) =>
    toast({
      variant: "destructive",
      description:
        serverMessage(err) ?? "Le paiement n'a pas pu commencer. Vérifiez votre connexion et réessayez.",
    });

  const pay = () => {
    if (method === "wallet" && walletOk) {
      withWallet.mutate(undefined, {
        onSuccess: (next) => {
          if (next.canStart) onPaid();
        },
        onError: fail,
      });
      return;
    }
    byMobile.mutate(undefined, {
      onSuccess: ({ payToken }) =>
        navigate(
          `/pay/${payToken}?return=${encodeURIComponent(`${practicePath(interviewId)}?paye=1`)}`,
        ),
      onError: fail,
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-sm">
        Votre séance offerte est utilisée. Une nouvelle séance coûte{" "}
        <span className="font-semibold">{label}</span>.
      </p>
      {walletOk && (
        <div role="radiogroup" aria-label="Moyen de paiement" className="grid grid-cols-2 gap-2">
          <MethodTile
            icon={<Wallet className="size-5" />}
            label="Mon portefeuille"
            selected={method === "wallet"}
            disabled={busy}
            onSelect={() => setMethod("wallet")}
          />
          <MethodTile
            icon={<Smartphone className="size-5" />}
            label="Mobile Money"
            selected={method === "mobile"}
            disabled={busy}
            onSelect={() => setMethod("mobile")}
          />
        </div>
      )}
      <Button
        type="button"
        className="h-12 w-full rounded-full"
        disabled={busy}
        onClick={pay}
      >
        {busy && <Loader2 className="mr-2 animate-spin" />}
        {`Payer ${label} et s'entraîner`}
      </Button>
      {!walletOk && (
        <p className="text-center text-xs text-muted-foreground">
          Par Mobile Money : vous confirmez sur votre téléphone.
        </p>
      )}
    </div>
  );
}

function MethodTile({
  icon,
  label,
  selected,
  disabled,
  onSelect,
}: Readonly<{
  icon: React.ReactNode;
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "flex min-h-14 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors disabled:opacity-60",
        selected ? "bg-lime text-lime-foreground" : "bg-background active:bg-muted",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1">{label}</span>
      {selected && <Check className="size-4 shrink-0" strokeWidth={3} />}
    </button>
  );
}
