import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { CategoryCombobox } from "@/components/common/category-combobox";
import { CountryCityFields } from "@/components/common/country-city-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { getCategories } from "@/lib/api/job-category-controller";
import {
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_VALUES,
  scheduledAtLabel,
  scheduledAtHelpText,
} from "@/lib/employment-type";
import { minTimeFor, toDateInput } from "@/lib/scheduled-at";
import { useCreateJobOffer } from "@/hooks/use-create-job-offer";
import type { CreatedJobOffer } from "@/lib/api/job-offer-controller";
import { EMPTY_JOB_OFFER_FORM, toCreatePayload } from "@/lib/job-offer-form";
import {
  clearJobOfferDraft,
  JOB_OFFER_STEPS,
  jobOfferDraftKey,
  readJobOfferDraft,
  stepOfFirstError,
  writeJobOfferDraft,
} from "@/lib/job-offer-steps";
import { scrollToTop } from "@/lib/app-scroll";
import { useProfileMe } from "@/hooks/use-profile-me";
import { useJobOfferAmountRules } from "@/hooks/use-job-offer-amount-rules";
import { isCfa, formatMoney } from "@/lib/money";
import { Skeleton } from "@/components/ui/skeleton";
import { OFFLINE_ACTION_HINT, useIsOnline } from "@/hooks/use-is-online";
import {
  jobOfferSchema,
  type AmountRules,
  type CreateJobOfferFormData,
  allowedPaymentFlows,
  PAYMENT_FLOW_LABELS,
} from "@/lib/validations/job-offer";

// The earliest instant the picker may offer: now. Mirrors the "still to come"
// rule in the schema and in the service, so a day or an hour that the server
// would refuse is never presented in the first place.
const MIN_HOURS_AHEAD = 0;
function minScheduledAt(): Date {
  return new Date(Date.now() + MIN_HOURS_AHEAD * 60 * 60 * 1000);
}

const buildCreateSchema = (amountRules?: AmountRules) =>
  jobOfferSchema({ amountRules });

/** « FCFA » for the CFA zone, the narrow symbol (« $ ») otherwise. */
function currencyLabel(currency: string): string {
  if (isCfa(currency)) return "FCFA";
  return formatMoney(0, currency).replace(/[\s\d]/g, "") || currency;
}

type Props = {
  onCreated: (offer: CreatedJobOffer, recap: CreateJobOfferFormData) => void;
};

export function CreateJobOfferForm({ onCreated }: Readonly<Props>) {
  const { mutate: createOffer, isPending } = useCreateJobOffer();
  const { data: profile } = useProfileMe();

  // The draft is per profile, so the form waits for the profile rather than
  // mounting empty and missing the draft it should have resumed.
  if (!profile) return <Skeleton className="m-4 h-96 rounded-xl" />;
  const draftKey = jobOfferDraftKey(profile.id);

  return (
    <JobOfferForm
      heading="Créer une offre"
      initialValues={EMPTY_JOB_OFFER_FORM}
      draftKey={draftKey}
      buildSchema={buildCreateSchema}
      submitLabel="Publier l'offre"
      pendingLabel="Publication…"
      // Only when there is nothing in the app to go back to (opened from
      // WhatsApp): the offers list, where a new offer would have landed.
      cancelTo="/jobs"
      isPending={isPending}
      onSubmit={(data) =>
        createOffer(toCreatePayload(data), {
          onSuccess: (offer) => {
            clearJobOfferDraft(localStorage, draftKey);
            onCreated(offer, data);
          },
        })
      }
    />
  );
}

type JobOfferFormProps = {
  heading: string;
  initialValues: CreateJobOfferFormData;
  /** The rules, given the server's pay bounds once they are known. */
  buildSchema: (amountRules?: AmountRules) => ReturnType<typeof jobOfferSchema>;
  /** The offer's own currency when editing; the next offer's currency when creating. */
  currency?: string;
  submitLabel: string;
  pendingLabel: string;
  /**
   * Where « Annuler » goes when the form is the first screen of the app (opened
   * from WhatsApp); otherwise it goes back to the screen the user came from.
   */
  cancelTo: string;
  /** Replaces `cancelTo` when the caller knows the way back better. */
  onCancel?: () => void;
  isPending: boolean;
  onSubmit: (data: CreateJobOfferFormData) => void;
  /** Save what is typed under this key, and resume it on return. New offers only. */
  draftKey?: string;
};

/** The offer form itself, shared by creating and editing an offer. */
export function JobOfferForm({
  heading,
  initialValues,
  buildSchema,
  currency,
  submitLabel,
  pendingLabel,
  cancelTo,
  onCancel,
  isPending,
  onSubmit,
  draftKey,
}: Readonly<JobOfferFormProps>) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const online = useIsOnline();
  const isLast = step === JOB_OFFER_STEPS.length - 1;
  // Read once, at mount: it decides the form's starting values.
  const [draft] = useState(() =>
    draftKey ? readJobOfferDraft(localStorage, draftKey, initialValues) : null,
  );
  const [resumed, setResumed] = useState(draft != null);

  const { data: categories = [] } = useQuery({
    queryKey: ["job-categories"],
    queryFn: getCategories,
    staleTime: 10 * 60 * 1000,
  });

  // Never blocks the form: the server re-validates the amount.
  const { data: rules } = useJobOfferAmountRules();
  // An edited offer keeps its own currency; the bounds only apply to it when
  // they are in that same currency.
  const amountRules = rules && (!currency || currency === rules.currency) ? rules : undefined;
  const amountCurrency = currency ?? rules?.currency ?? "XAF";
  const schema = useMemo(() => buildSchema(amountRules), [buildSchema, amountRules]);

  const form = useForm<CreateJobOfferFormData>({
    resolver: zodResolver(schema),
    defaultValues: draft ?? initialValues,
    mode: "onChange",
  });
  // The date's or the hour's error, shown once under the pair.
  const scheduleError =
    form.formState.errors.scheduledDate?.message ??
    form.formState.errors.scheduledTime?.message;

  // Saved as it is typed, a beat after the last keystroke.
  useEffect(() => {
    if (!draftKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subscription = form.watch((values) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        writeJobOfferDraft(
          localStorage,
          draftKey,
          values as CreateJobOfferFormData,
          initialValues,
        );
      }, 400);
    });
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [form, draftKey, initialValues]);

  const goTo = (index: number) => {
    setStep(index);
    scrollToTop();
  };

  // Only this screen's fields: an empty amount must not hold up the title.
  const next = async () => {
    if (await form.trigger([...JOB_OFFER_STEPS[step].fields])) goTo(step + 1);
  };

  const publish = form.handleSubmit(onSubmit, (errors) => {
    // Refused on the last screen for an earlier one — the date can go stale
    // while the amount is typed. Show that screen.
    const target = stepOfFirstError(errors);
    if (target !== step) goTo(target);
  });

  const startOver = () => {
    if (draftKey) clearJobOfferDraft(localStorage, draftKey);
    form.reset(initialValues);
    setResumed(false);
    goTo(0);
  };

  const isRemote = form.watch("isRemote");
  const countryCode = form.watch("countryCode");
  // An offer is posted in the employer's own country: only the city is asked.
  // Without a country on the profile, the picker stays.
  const { data: profile } = useProfileMe();
  const homeCode = profile?.countryCode ?? "";
  const homeName = profile?.countryName ?? "";
  // Set whenever it is missing on site: a new offer, an old draft, an offer
  // that was online, or the « Mission en ligne » box unticked again.
  useEffect(() => {
    if (isRemote || countryCode || !homeCode) return;
    form.setValue("countryCode", homeCode);
    form.setValue("countryName", homeName);
  }, [form, isRemote, countryCode, homeCode, homeName]);
  const employmentType = form.watch("employmentType");
  // The time field is disabled and bounded by whichever day is chosen.
  const scheduledDate = form.watch("scheduledDate");

  return (
    // Square and edge to edge, at every width. It fills `AppShell`'s column,
    // which is 512px on a desktop just as on a phone — so rounding it from md
    // up drew a card floating inside a card, and `lg:p-8` doubled the gutter
    // the page was already paying. One 16px padding, once. See the page.
    <div className="bg-card p-4">
      <h2 className="text-2xl font-bold">{heading}</h2>

      <div className="mb-6 mt-3">
        <p className="text-sm font-medium text-muted-foreground">
          Étape {step + 1} sur {JOB_OFFER_STEPS.length} ·{" "}
          <span className="text-foreground">{JOB_OFFER_STEPS[step].title}</span>
        </p>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={JOB_OFFER_STEPS.length}
          aria-valuenow={step + 1}
        >
          <div
            className="h-full rounded-full bg-whatsapp transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${((step + 1) / JOB_OFFER_STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {resumed && (
        <div className="mb-6 flex items-center gap-3 rounded-xl bg-lime/60 p-3 text-lime-foreground">
          <p className="min-w-0 flex-1 text-sm">
            Votre brouillon a été repris là où vous l'aviez laissé.
          </p>
          <button
            type="button"
            onClick={startOver}
            className="shrink-0 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background"
          >
            Recommencer
          </button>
        </div>
      )}

      <Form {...form}>
        <form
          onSubmit={(event) => {
            // Only Enter in a field gets here — no button is type="submit"
            // (see the footer). Before the last screen it means "Continuer",
            // so a resumed draft can never publish from step one.
            event.preventDefault();
            if (isLast) publish();
            else void next();
          }}
          className="space-y-6"
        >
          {step === 0 && (
            <>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Titre *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex : Plombier pour réparation urgente"
                        maxLength={100}
                        disabled={isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Décrivez précisément la mission à réaliser."
                        rows={5}
                        maxLength={2500}
                        disabled={isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Always shown, even before the list loads: it is required, and a
                  hidden required field would block the form without saying why. */}
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Domaine</FormLabel>
                    <FormControl>
                      <CategoryCombobox
                        options={categories}
                        value={field.value || null}
                        onChange={(id) => field.onChange(id ?? "")}
                        placeholder="Choisir un domaine…"
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Hidden, not removed.
                  Rabotka is not yet authorised to recruit on anything but a
                  one-off mission, so an employer must not be able to pick CDD, CDI
                  or stage. The field stays mounted and registered on the form so it
                  keeps submitting its default of MISSION — unregistering it would
                  send no employment_type at all, and the backend would then apply
                  its own MISSION default, which happens to agree today but is a
                  coincidence rather than this decision.
                  To restore: delete the `hidden` class below. Nothing else. */}
              <FormField
                control={form.control}
                name="employmentType"
                render={({ field }) => (
                  <FormItem className="hidden">
                    <FormLabel>Type de contrat *</FormLabel>
                    <FormControl>
                      <NativeSelect
                        options={EMPLOYMENT_TYPE_VALUES.map((value) => ({
                          value,
                          label: EMPLOYMENT_TYPE_LABELS[value],
                        }))}
                        value={field.value}
                        onValueChange={(next) => {
                          field.onChange(next);
                          const flow = form.getValues("paymentFlow");
                          if (
                            flow &&
                            !allowedPaymentFlows(next).includes(flow)
                          ) {
                            form.setValue("paymentFlow", "");
                          }
                        }}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormDescription>
                      Une mission ponctuelle se termine à une date donnée. Un CDI,
                      un CDD ou un stage est un engagement continu.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

            </>
          )}

          {step === 1 && (
            <>
              {/* Shown for every type — every offer has a day it stops being open.
                  Only the label changes, and that matters: this used to be hidden
                  on a CDI/CDD/stage, which left them with no date at all, and every
                  scan that retires or closes an offer keys off it. They could never
                  expire and never close. */}
              {/* Side by side: they are two halves of one answer, and the hour is
                  the narrower question of the two. The shared help line sits under
                  the pair rather than inside either column — the date's
                  explanation is three lines long, and in half the width it would
                  have left the two columns wildly uneven. */}
              <div className="space-y-2">
                {/* `items-end`, not `items-start`. "Candidatures jusqu'au" and
                    "Ouverte jusqu'au" both wrap to two lines in half a column
                    while "Heure" stays on one, so aligning the tops left the two
                    inputs at different heights. Aligning the bottoms puts the
                    fields on one line and lets the labels sit where they fall. */}
                <div className="grid grid-cols-2 items-end gap-3">
                  <FormField
                    control={form.control}
                    name="scheduledDate"
                    render={({ field }) => (
                      // `min-w-0` because THIS is the grid child, and a grid child
                      // is `min-width: auto` by default — it refuses to shrink
                      // below its content's intrinsic width. A native date input
                      // reports a wide one (iOS renders "24.09.2026 г."), so the
                      // column pushed past its track and the whole page became
                      // pannable sideways. The `min-w-0` already on the Input
                      // could not help: the overflow was one level up.
                      <FormItem className="min-w-0">
                        <FormLabel>{scheduledAtLabel(employmentType)} *</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            // The native control blocks the days the server would
                            // refuse, so an invalid one is never offered rather
                            // than rejected after the fact.
                            min={toDateInput(minScheduledAt())}
                            className="w-full min-w-0"
                            disabled={isPending}
                            {...field}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {/* Its own field, and optional. `datetime-local` demanded both
                      halves; an employer often knows the day and settles the time
                      with whoever answers. Native, like the date beside it: on a
                      phone that is the platform's own wheel, already known and
                      already translated. */}
                  <FormField
                    control={form.control}
                    name="scheduledTime"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel>Heure</FormLabel>
                        <FormControl>
                          <Input
                            type="time"
                            // Only on the floor's own day — on any later one every
                            // hour is allowed, and a min there would be present
                            // and meaningless.
                            min={minTimeFor(scheduledDate, minScheduledAt())}
                            className="w-full min-w-0"
                            // Which hours are still legal depends on which day it
                            // is, so there is nothing to answer before the date.
                            disabled={isPending || !scheduledDate}
                            {...field}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                {/* One line under the pair for either error: inside its column,
                    the hour's message pushed that field up, out of line with
                    the date. */}
                {scheduleError && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {scheduleError}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {scheduledAtHelpText(employmentType)}
                </p>
              </div>

              <FormField
                control={form.control}
                name="isRemote"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-3 rounded-md bg-muted/40 p-3">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => {
                          const isRemote = checked === true;
                          field.onChange(isRemote);
                          // Clear the location rather than hide it: a stale address
                          // left in the form would be submitted the moment someone
                          // unticked and reticked the box.
                          if (isRemote) {
                            form.setValue("address", "");
                            form.setValue("countryCode", "");
                            form.setValue("countryName", "");
                            form.setValue("city", "");
                          }
                        }}
                        disabled={isPending}
                      />
                    </FormControl>
                    <div className="space-y-0.5 leading-none">
                      <FormLabel className="cursor-pointer">
                        Mission en ligne
                      </FormLabel>
                      <FormDescription>
                        La mission se fait à distance : aucune adresse n'est
                        demandée.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              {/* The whole location block disappears for a remote job — there is no
                  site, so a greyed-out address field would just be a question with
                  no answer. */}
              {!isRemote && (
                <>
                  <CountryCityFields form={form} hideCountry={!!homeCode} />

                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        {/* No asterisk. Optional on purpose — see the schema: a
                            tailor, a mechanic or a hairdresser works at their own
                            place and the client comes to them, so there is often
                            no address to give. The city above carries the
                            geography. */}
                        <FormLabel>Adresse</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ex : 123 Avenue de la Paix, Poto-Poto"
                            disabled={isPending}
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Facultatif. Laissez vide si le client vient sur votre lieu
                          de travail.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

            </>
          )}

          {step === 2 && (
            <>
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre de personnes *</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        disabled={isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Montant en {currencyLabel(amountCurrency)} (optionnel)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step={isCfa(amountCurrency) ? undefined : "any"}
                        min={amountRules?.min}
                        max={amountRules?.max}
                        placeholder={amountRules ? `Ex : ${Math.round(amountRules.min)}` : "Ex : 15000"}
                        disabled={isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentFlow"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type de rémunération (optionnel)</FormLabel>
                    <FormControl>
                      {/* Optional: the first option, « Aucun », clears it. */}
                      <NativeSelect
                        options={allowedPaymentFlows(employmentType).map((value) => ({
                          value,
                          label: PAYMENT_FLOW_LABELS[value],
                        }))}
                        value={field.value || ""}
                        allLabel="Aucun"
                        onValueChange={field.onChange}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note complémentaire (optionnel)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ex : Apporter vos propres outils"
                        rows={3}
                        maxLength={500}
                        disabled={isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

            </>
          )}

          <div className="flex flex-col gap-3">
            {/* Both type="button", and keyed apart. One element that changed
                from "Continuer" to a submit button was clicked once and did
                both: step 2's click finished validating, the button became
                type="submit" under it, and the browser then submitted the form
                for that same click — straight to « offre publiée » without step
                3 ever being seen. Publishing now takes its own click. */}
            {isLast ? (
              <Button
                key="publish"
                type="button"
                disabled={isPending || !online}
                onClick={() => void publish()}
              >
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                {isPending ? pendingLabel : online ? submitLabel : OFFLINE_ACTION_HINT}
              </Button>
            ) : (
              <Button key="continue" type="button" onClick={() => void next()}>
                Continuer
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                if (step > 0) return goTo(step - 1);
                if (onCancel) return onCancel();
                // Back to wherever « Créer une offre » was tapped (home, Mes
                // offres…) — it always sent people to Missions en cours. `idx`
                // is react-router's own position: 0 means the form opened the
                // session (the WhatsApp login hop REPLACES its entry), and -1
                // would leave the app.
                if ((globalThis.history.state?.idx ?? 0) > 0) return navigate(-1);
                return navigate(cancelTo, { replace: true });
              }}
            >
              {step > 0 ? "Retour" : "Annuler"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
