import mtnLogo from "@/assets/MTN-logo.jpg?format=webp";
import airtelLogo from "@/assets/airtel-new-logo.jpg?format=webp";
import type {
  PaymentGateway,
  PaymentGatewayInfo,
  PaymentOperator,
} from "@/lib/api/payment-controller";

/*
 * Mobile-money helpers both pay pages share: the in-app `/pay/:token` and the
 * partners' desktop `/checkout/:token`.
 */

/** The gateway in use: the live one, as the backend names it. */
export function activeGateway(
  gateways: PaymentGatewayInfo[] | undefined,
  key: PaymentGateway | null | undefined,
): PaymentGatewayInfo | null {
  if (!gateways || !key) return null;
  return gateways.find((g) => g.key === key) ?? null;
}

/** The logo we have for a network, matched on its code's network part. */
export function operatorLogo(code: string): string | undefined {
  if (code.startsWith("MTN")) return mtnLogo;
  if (code.startsWith("AIRTEL")) return airtelLogo;
  return undefined;
}

export function initials(label: string): string {
  return label
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * What the payer actually used, in their words: the network they picked, or
 * for a single-network gateway (MTN MoMo) the gateway itself.
 */
export function methodLabel(
  gateway: PaymentGateway | null,
  operator: PaymentOperator | null,
): string {
  if (operator) return operator.label;
  if (gateway === "MTN_MOMO") return "MTN Mobile Money";
  return "Mobile Money";
}
