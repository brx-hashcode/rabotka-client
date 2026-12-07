/**
 * Formatting only. Rabotka's prices are set in XAF, and a profile outside the
 * CFA zone sees them in its country's currency (dollars in the DRC); the
 * backend converts and rounds them (`payment-currency/:country/prices`),
 * exactly as checkout charges. Nothing here computes a price.
 */

export function isCfa(currency: string): boolean {
  return currency === "XAF" || currency === "XOF";
}

/** « 1 000 FCFA », « 1,70 $ », « 220 Ksh » — an amount already in `currency`. */
export function formatMoney(amount: number, currency: string): string {
  if (isCfa(currency)) return `${Math.round(amount).toLocaleString("fr-FR")} FCFA`;
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    // A code Intl does not know: the figure and the code.
    return `${amount.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${currency}`;
  }
}

/** « FCFA » for the CFA zone, the narrow symbol (« $ ») otherwise. */
export function currencyLabel(currency: string): string {
  if (isCfa(currency)) return "FCFA";
  return formatMoney(0, currency).replace(/[\s\d]/g, "") || currency;
}
