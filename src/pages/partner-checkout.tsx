import { useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router";
import type { Value as PhoneValue } from "react-phone-number-input";
import {
  formatPhoneNumberIntl,
  isValidPhoneNumber,
} from "react-phone-number-input";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Smartphone,
  XCircle,
} from "lucide-react";
import rabotkaLogo from "@/assets/rabotka-logo.png?format=webp";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/phone-input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Seo } from "@/hooks/use-seo";
import { usePaymentByToken } from "@/hooks/use-payment-by-token";
import { usePaymentGateways } from "@/hooks/use-payment-gateways";
import { useInitiatePayment } from "@/hooks/use-initiate-payment";
import { usePaymentSocket } from "@/hooks/use-payment-socket";
import { OFFLINE_ACTION_HINT, useIsOnline } from "@/hooks/use-is-online";
import {
  PaymentReceipt,
  activeGateway,
  methodLabel,
  operatorLogo,
} from "@/features/payments";
import {
  initialPayCountry,
  operatorsIn,
  payCountries,
  type PayCountry,
} from "@/lib/pay-country";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

type Status = "form" | "processing" | "approved" | "rejected" | "timeout";

/**
 * Where a partner's payer starts when the link says nothing of their country:
 * Rabotka's own market.
 */
const DEFAULT_COUNTRY = "CG";

/**
 * The checkout a partner app's wallet top-up is paid on (`/checkout/:token`).
 *
 * Not the in-app `/pay/:token`: that one is a phone screen inside the Rabotka
 * app, for a Rabotka user, and leads back into the app (home, invoices,
 * WhatsApp receipt). Here the payer is someone at the partner's company, on a
 * computer, without a Rabotka account: a two-column web checkout — what is
 * being paid on the left, how on the right — whose only way onward is back to
 * the partner's own site.
 *
 * One screen for the whole attempt: while the operator asks the payer for
 * their PIN, the form stays where it is, locked, and the wait lives in the
 * button. Only the confirmed payment replaces it.
 */
export default function PartnerCheckout() {
  const { token = "" } = useParams<{ token: string }>();
  const { data: payment, isLoading, error } = usePaymentByToken(token);
  const { data: gateways } = usePaymentGateways();
  const { mutate: initiate, isPending } = useInitiatePayment(token);
  const online = useIsOnline();

  const [phone, setPhone] = useState<PhoneValue | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [pickedCountry, setPickedCountry] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("form");
  const [phoneError, setPhoneError] = useState("");
  const [paidAt, setPaidAt] = useState<Date | null>(null);

  usePaymentSocket(
    token,
    // Still listening after a timeout: the operator's answer often lands later.
    status === "processing" || status === "timeout",
    (next) => {
      if (next === "APPROVED") {
        setPaidAt(new Date());
        setStatus("approved");
      } else if (next === "TIMEOUT") setStatus("timeout");
      else setStatus("rejected");
    },
  );

  const partner = payment?.partnerTopUp ?? null;
  const appName = partner?.appName ?? payment?.profileName ?? "l'application";
  const appLogoUrl = partner?.appLogoUrl ?? null;
  const returnUrl = partner?.returnUrl ?? null;

  const gateway = activeGateway(
    gateways?.gateways,
    gateways?.active ?? payment?.gateway,
  );
  const needsOperator = gateway?.requiresOperator ?? false;
  const covered = useMemo(() => payCountries(gateway), [gateway]);
  const country =
    pickedCountry ??
    initialPayCountry(payment?.payerCountryCode ?? DEFAULT_COUNTRY, covered)
      ?.code ??
    null;
  const current: PayCountry | null =
    covered.find((c) => c.code === country) ?? null;
  const operators = useMemo(
    () => operatorsIn(gateway, country),
    [gateway, country],
  );
  const selectedOperator =
    operators.find((o) => o.code === operator) ?? operators[0] ?? null;

  // What the wallet receives is the XAF amount; what the phone is charged is
  // that amount in the chosen network's currency (the backend's figures).
  const credited =
    typeof payment?.amount === "number"
      ? formatMoney(payment.amount, "XAF")
      : null;
  const chargeCurrency =
    selectedOperator?.currency ?? current?.currency ?? "XAF";
  const charge =
    payment?.prices?.find((p) => p.currency === chargeCurrency) ?? null;
  const charged = charge ? formatMoney(charge.amount, charge.currency) : credited;

  // Sent, and the operator has not answered yet: nothing on the form may
  // change under a request the payer is confirming on their phone.
  const waiting = status === "processing" || status === "timeout";
  const locked = isPending || waiting;

  const chooseCountry = (next: string) => {
    if (next === country) return;
    setPickedCountry(next);
    setOperator(null);
    setPhone(null);
    setPhoneError("");
  };

  const handlePay = () => {
    if (!phone || !isValidPhoneNumber(phone)) {
      setPhoneError("Saisissez un numéro de téléphone valide.");
      return;
    }
    if (needsOperator && !selectedOperator) {
      setPhoneError("Choisissez un opérateur.");
      return;
    }
    setPhoneError("");
    setStatus("form");
    initiate(
      {
        phone,
        ...(needsOperator && selectedOperator
          ? { operator: selectedOperator.code }
          : {}),
      },
      {
        onSuccess: () => setStatus("processing"),
        onError: () => setStatus("rejected"),
      },
    );
  };

  // Back to the partner's `return_url`, saying which top-up and how it ended,
  // the way a hosted checkout hands back. The partner confirms with
  // `GET /partner/top-ups/:id`: a query string is not proof of payment.
  const backTo = (outcome: "paid" | "cancelled") => {
    if (!returnUrl || !payment) return;
    const url = new URL(returnUrl);
    url.searchParams.set("top_up_id", payment.id);
    url.searchParams.set("status", outcome);
    globalThis.location.assign(url.toString());
  };
  const canGoBack = Boolean(returnUrl && payment);

  // The socket is the authority once it says APPROVED: the token is spent and
  // `GET /pay/:token` fails from then on, which must not hide the success.
  if (status !== "approved") {
    if (isLoading) return <CheckoutSkeleton />;
    if (error || !payment) return <InvalidLink />;
  }

  const summary = (
    <Summary
      appName={appName}
      logoUrl={appLogoUrl}
      credited={credited}
      charged={charged !== credited ? charged : null}
      paid={status === "approved"}
      onBack={
        canGoBack && !waiting
          ? () => backTo(status === "approved" ? "paid" : "cancelled")
          : null
      }
    />
  );

  let panel: ReactNode;
  if (status === "approved") {
    panel = (
      <PaidPanel
        appName={appName}
        credited={credited}
        rows={[
          ...(payment
            ? [{ label: "Référence", value: payment.id.slice(0, 8).toUpperCase() }]
            : []),
          ...(paidAt
            ? [
                {
                  label: "Date",
                  value: paidAt.toLocaleString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                },
              ]
            : []),
          ...(payment
            ? [
                {
                  label: "Moyen de paiement",
                  value: methodLabel(payment.gateway, selectedOperator),
                },
              ]
            : []),
          ...(phone ? [{ label: "Numéro", value: formatPhone(phone) }] : []),
          ...(charged ? [{ label: "Montant payé", value: charged }] : []),
        ]}
        onClose={canGoBack ? () => backTo("paid") : null}
      />
    );
  } else {
    let buttonLabel: ReactNode;
    if (isPending) buttonLabel = "Envoi de la demande…";
    else if (waiting) buttonLabel = "Validez sur votre téléphone…";
    else if (!online) buttonLabel = OFFLINE_ACTION_HINT;
    else buttonLabel = `Payer ${charged ?? ""}`.trim();

    panel = (
      <div>
        <h2 className="font-display text-[28px] font-extrabold leading-[1.1] tracking-[-0.02em] text-foreground">
          Payer par mobile money
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Vous recevrez une demande de confirmation sur votre téléphone.
        </p>

        <fieldset
          disabled={locked}
          className={cn(
            "mt-8 space-y-6 transition-opacity",
            locked && "opacity-60",
          )}
        >
          {needsOperator && covered.length > 0 && (
            <Field label="Pays" htmlFor="checkout-country">
              <NativeSelect
                id="checkout-country"
                options={covered.map((c) => ({
                  value: c.code,
                  label: c.currency ? `${c.name} - ${c.currency}` : c.name,
                }))}
                value={country}
                placeholder="Choisir un pays"
                onValueChange={chooseCountry}
              />
            </Field>
          )}

          {needsOperator && (
            <Field label="Opérateur">
              {operators.length > 0 ? (
                <div
                  role="radiogroup"
                  aria-label="Opérateur"
                  className="grid gap-3 sm:grid-cols-2"
                >
                  {operators.map((o) => (
                    <OperatorOption
                      key={o.code}
                      label={o.label}
                      selected={selectedOperator?.code === o.code}
                      logo={o.logo ?? operatorLogo(o.code)}
                      onClick={() => setOperator(o.code)}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                  Le mobile money n'est pas encore disponible dans ce pays.
                </p>
              )}
            </Field>
          )}

          <Field
            label={
              selectedOperator
                ? `Numéro ${selectedOperator.label}`
                : "Numéro de téléphone"
            }
            htmlFor="phone-input"
          >
            <PhoneInput
              key={current?.alpha2}
              defaultCountry={current?.alpha2}
              countries={
                covered.flatMap((c) => (c.alpha2 ? [c.alpha2] : [])).length
                  ? covered.flatMap((c) => (c.alpha2 ? [c.alpha2] : []))
                  : undefined
              }
              onCountryChange={(next) => {
                const picked = covered.find((c) => c.alpha2 === next);
                if (picked && picked.code !== country) chooseCountry(picked.code);
              }}
              value={phone}
              onChange={(value) => {
                setPhone(value);
                if (phoneError) setPhoneError("");
                if (status === "rejected") setStatus("form");
              }}
              placeholder={current?.dialCode ? `+${current.dialCode}` : ""}
              disabled={locked}
            />
            {phoneError && (
              <p className="text-xs text-destructive">{phoneError}</p>
            )}
          </Field>
        </fieldset>

        {status === "rejected" && (
          <Notice tone="error" icon={<XCircle className="h-4 w-4" />}>
            <span className="font-semibold text-foreground">
              Paiement non abouti.
            </span>{" "}
            Rien n'a été prélevé. Vérifiez le numéro et le solde de votre mobile
            money, puis réessayez.
          </Notice>
        )}

        <Button
          className="mt-6 h-12 w-full text-base font-semibold disabled:opacity-100"
          onClick={handlePay}
          disabled={
            locked || !online || (needsOperator && operators.length === 0)
          }
        >
          {locked && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
          {buttonLabel}
        </Button>

        {status === "processing" && (
          <Notice icon={<Smartphone className="h-4 w-4" />}>
            Une demande de {charged ?? "paiement"} a été envoyée
            {phone ? ` au ${formatPhone(phone)}` : ""}. Ouvrez-la sur votre
            téléphone et saisissez votre code secret : cette page se met à jour
            toute seule.
          </Notice>
        )}
        {status === "timeout" && (
          <Notice icon={<Smartphone className="h-4 w-4" />}>
            L'opérateur met plus de temps que prévu à confirmer. Le solde sera
            crédité dès sa réponse, même si vous fermez cette page.
          </Notice>
        )}
        {status === "form" && (
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Ce paiement ajoute du crédit au solde de {appName} chez Rabotka. Ce
            crédit paie les services Rabotka que {appName} utilise.
          </p>
        )}
      </div>
    );
  }

  return (
    <CheckoutLayout summary={summary}>
      <Seo
        title={`Recharger le solde Rabotka — ${appName}`}
        description="Paiement sécurisé par mobile money."
        noIndex
      />
      {panel}
    </CheckoutLayout>
  );
}

/**
 * The confirmed payment: what happened in one line, the receipt the payer may
 * want to keep, and the one way on — back to the partner's site, which learns
 * the top-up's id and outcome from the redirect.
 */
function PaidPanel({
  appName,
  credited,
  rows,
  onClose,
}: Readonly<{
  appName: string;
  credited: string | null;
  rows: readonly { label: string; value: string }[];
  onClose: (() => void) | null;
}>) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-white">
        <Check className="h-7 w-7" strokeWidth={3} />
      </span>
      <h2 className="mt-6 font-display text-[28px] font-extrabold leading-[1.1] tracking-[-0.02em] text-foreground">
        Paiement confirmé
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        {credited ? (
          <span className="font-semibold text-foreground">{credited}</span>
        ) : (
          "Le montant"
        )}{" "}
        {credited ? "ont" : "a"} été ajouté{credited ? "s" : ""} au solde Rabotka
        de <span className="font-semibold text-foreground">{appName}</span>.
      </p>

      {rows.length > 0 && (
        <div className="mt-8 rounded-2xl bg-muted/60 px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Reçu
          </p>
          <dl className="mt-3 divide-y divide-foreground/[0.06] text-sm">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 py-2.5"
              >
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-right font-medium tabular-nums text-foreground">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="mt-8">
        {onClose ? (
          <>
            <Button
              className="h-12 w-full text-base font-semibold"
              onClick={onClose}
            >
              Fermer et revenir à {appName}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Faites une capture de ce reçu si vous souhaitez le conserver.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Vous pouvez fermer cette page.
          </p>
        )}
      </div>
    </div>
  );
}

/** A line under the form: the wait, or why the last attempt failed. */
function Notice({
  tone = "info",
  icon,
  children,
}: Readonly<{
  tone?: "info" | "error";
  icon: ReactNode;
  children: ReactNode;
}>) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mt-4 flex gap-3 rounded-xl px-4 py-3 text-sm leading-relaxed",
        tone === "error"
          ? "bg-destructive/10 text-muted-foreground"
          : "bg-muted/70 text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "mt-0.5 shrink-0",
          tone === "error" ? "text-destructive" : "text-foreground",
        )}
      >
        {icon}
      </span>
      <p>{children}</p>
    </div>
  );
}

/**
 * One wide card on the page: the order in an inset tinted panel at left, the
 * payment at right, stacked on a phone. Rabotka's name and the secure-payment
 * line sit above the card, outside the merchant's part of the page.
 */
function CheckoutLayout({
  summary,
  children,
}: Readonly<{ summary: ReactNode; children: ReactNode }>) {
  return (
    <div className="min-h-dvh bg-background px-3 py-5 sm:px-6 sm:py-10 lg:flex lg:items-center lg:justify-center lg:py-14">
      <div className="mx-auto w-full max-w-5xl">
        <header className="mb-4 flex items-center justify-between gap-4 px-2 sm:mb-5">
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <img src={rabotkaLogo} alt="" className="h-6 w-6 rounded-md" />
            Rabotka
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" />
            Paiement sécurisé
          </span>
        </header>
        <div className="grid gap-2 rounded-[28px] bg-card p-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <aside className="rounded-[22px] bg-secondary/60 p-6 sm:p-8 lg:p-10">
            {summary}
          </aside>
          <main className="px-4 pb-6 pt-4 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
            {children}
          </main>
        </div>
        <p className="mt-5 px-2 text-center text-xs text-muted-foreground">
          Rabotka ne voit jamais votre code mobile money : vous validez le
          paiement sur votre téléphone.
        </p>
      </div>
    </div>
  );
}

function Summary({
  appName,
  logoUrl,
  credited,
  charged,
  paid,
  onBack,
}: Readonly<{
  appName: string;
  logoUrl: string | null;
  credited: string | null;
  /** What the phone is charged, when its currency is not the franc CFA. */
  charged: string | null;
  paid: boolean;
  onBack: (() => void) | null;
}>) {
  return (
    <div className="flex h-full flex-col">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="group flex h-9 items-center gap-2 self-start rounded-full bg-card py-1 pl-1 pr-4 text-sm font-medium text-foreground transition-colors hover:bg-card/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary transition-transform group-hover:-translate-x-0.5">
            <ArrowLeft className="h-3.5 w-3.5" />
          </span>
          {paid ? `Revenir à ${appName}` : `Annuler et revenir à ${appName}`}
        </button>
      ) : null}

      <div className={cn("flex items-center gap-4", onBack && "mt-8")}>
        <AppLogo name={appName} url={logoUrl} />
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold leading-tight text-foreground">
            {appName}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Recharge du solde Rabotka
          </p>
        </div>
      </div>

      <p className="mt-10 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {paid ? "Montant payé" : "Montant à payer"}
      </p>
      <Amount value={charged ?? credited} />

      <dl className="mt-10 space-y-3.5 text-sm">
        <SummaryRow label="Crédit ajouté au solde" value={credited ?? "—"} />
        {charged && (
          <SummaryRow label="Débité sur votre mobile money" value={charged} />
        )}
        <div className="h-px bg-foreground/10" />
        <SummaryRow
          label={paid ? "Total payé" : "Total"}
          value={charged ?? credited ?? "—"}
          strong
        />
      </dl>

    </div>
  );
}

/**
 * The figure in the display face, the unit beside it in the text face and
 * smaller: « 10 000 » is what is read, « FCFA » only qualifies it. Splits the
 * string `formatMoney` made; it computes nothing.
 */
function Amount({ value }: Readonly<{ value: string | null }>) {
  if (!value) {
    return <p className="mt-2 font-display text-6xl font-extrabold text-foreground">—</p>;
  }
  const match = /^(.*\d)\s*(\D+)$/.exec(value);
  const figure = match ? match[1] : value;
  const unit = match ? match[2].trim() : "";
  return (
    <p className="mt-2 flex items-baseline gap-2.5 text-foreground">
      <span className="font-display text-6xl font-extrabold leading-none tracking-[-0.03em] tabular-nums">
        {figure}
      </span>
      {unit && (
        <span className="text-xl font-medium text-muted-foreground">
          {unit}
        </span>
      )}
    </p>
  );
}

/** The partner's logo as registered in Rabotka, else its initials. */
function AppLogo({
  name,
  url,
}: Readonly<{ name: string; url: string | null }>) {
  const [broken, setBroken] = useState(false);
  if (url && !broken) {
    return (
      <img
        src={url}
        alt=""
        onError={() => setBroken(true)}
        className="h-14 w-14 shrink-0 rounded-md bg-card object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-foreground font-display text-lg font-extrabold text-background"
    >
      {appInitials(name)}
    </span>
  );
}

/**
 * A network to pay with, as a wide row: room for its logo and a line of
 * help, which the phone page's small tiles had no space for. Selection is a
 * tinted fill and a radio dot, no shadow.
 */
function OperatorOption({
  label,
  selected,
  logo,
  onClick,
}: Readonly<{
  label: string;
  selected: boolean;
  logo?: string;
  onClick: () => void;
}>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left ring-inset transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "bg-whatsapp-light ring-2 ring-whatsapp"
          : "bg-muted/70 hover:bg-muted",
      )}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-card">
        {logo ? (
          <img src={logo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden className="text-xs font-bold text-foreground">
            {appInitials(label)}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold leading-tight text-foreground">
          {label}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          Mobile money
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
          selected ? "bg-whatsapp text-white" : "bg-card",
        )}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </button>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
}: Readonly<{ label: string; value: string; strong?: boolean }>) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt
        className={cn(
          strong ? "font-semibold text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "text-right tabular-nums text-foreground",
          strong ? "font-semibold" : "font-medium",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: Readonly<{ label: string; htmlFor?: string; children: ReactNode }>) {
  return (
    <div className="space-y-2">
      {htmlFor ? (
        <label
          htmlFor={htmlFor}
          className="text-[13px] font-medium text-foreground/80"
        >
          {label}
        </label>
      ) : (
        <p className="text-[13px] font-medium text-foreground/80">{label}</p>
      )}
      {children}
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <CheckoutLayout
      summary={
        <div className="space-y-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-48" />
          <Skeleton className="h-14 w-56" />
          <Skeleton className="h-24 w-full" />
        </div>
      }
    >
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </CheckoutLayout>
  );
}

/**
 * A spent or unknown link. A token is spent once its payment settles, so this
 * is also what a payer sees reopening a link they paid.
 */
function InvalidLink() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/60 px-6">
      <div className="w-full max-w-md rounded-2xl bg-background p-10 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-muted-foreground" />
        <h1 className="mt-5 text-xl font-bold text-foreground">
          Ce lien n'est plus valable
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Il a déjà été payé, ou il n'existe pas. Si vous venez de payer, le
          solde a bien été crédité. Vous pouvez fermer cette page.
        </p>
      </div>
    </div>
  );
}

function formatPhone(phone: string): string {
  return formatPhoneNumberIntl(phone) || phone;
}

function appInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
