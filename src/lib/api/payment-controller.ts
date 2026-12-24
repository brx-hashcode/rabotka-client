import { RabotkaBaseController } from "./base-controller";

/** Gateway key, as the backend registry names it (e.g. `PAWAPAY`, `MTN_MOMO`). */
export type PaymentGateway = string;

/** One mobile-money network a gateway can charge. */
export type PaymentOperator = {
  /** The gateway's own code, sent back as-is (e.g. `MTN_MOMO_COG`). */
  code: string;
  label: string;
  /** ISO 3166-1 alpha-3 country the network serves, when the gateway says. */
  country?: string;
  /** That country's name, from the gateway's live configuration. */
  countryName?: string;
  /** Its international calling code, digits only (`242`). */
  dialCode?: string;
  /** The gateway's flag image for the country. */
  countryFlag?: string;
  /** The gateway's logo for the network. */
  logo?: string;
  /** The currency the network is charged in (`XAF`, `XOF`, `USD` in the DRC…). */
  currency?: string;
};

export type PaymentGatewayInfo = {
  key: PaymentGateway;
  label: string;
  requiresOperator: boolean;
  operators: PaymentOperator[];
};

export type PaymentGatewaysResponse = {
  /** Null when payments are switched off server-side. */
  active: PaymentGateway | null;
  gateways: PaymentGatewayInfo[];
};

export type PaymentByTokenResponse = {
  id: string;
  status: "PENDING" | "PROCESSING" | "APPROVED" | "REJECTED";
  gateway: PaymentGateway | null;
  profileName: string;
  amount: number | null;
  description: string | null;
  /** The payer's country (ISO3), to offer that country's networks only. */
  payerCountry?: string | null;
  /** The payer's profile country, ISO alpha-2 (`CG`). */
  payerCountryCode?: string | null;
  /**
   * What `amount` (XAF) costs in each currency on offer: the chosen
   * network's is what is charged (dollars in the DRC).
   */
  prices?: { currency: string; amount: number }[];
  /**
   * A partner app topping its Rabotka wallet up: the payer has no Rabotka
   * account, so the page offers no receipt, no profile and no home — only the
   * way back to the partner's site, when it gave one. Null otherwise.
   */
  partnerTopUp?: {
    appName: string | null;
    appLogoUrl?: string | null;
    returnUrl: string | null;
  } | null;
};

/**
 * `GET payment-currency/:country/prices`: XAF prices in a country's currency,
 * converted and rounded by the backend exactly as checkout charges them.
 */
export type LocalPricesResponse = {
  country: string;
  currency: string;
  asOf: string | null;
  prices: { xaf: number; amount: number }[];
};

export type InitiatePaymentPayload = {
  phone: string;
  operator?: string;
};

export type InitiatePaymentResponse = {
  success: boolean;
};

export class PaymentController extends RabotkaBaseController {
  async getByToken(token: string): Promise<PaymentByTokenResponse> {
    try {
      return await this.get<PaymentByTokenResponse>(`/pay/${token}`);
    } catch (error) {
      this.handleError(error);
    }
  }

  async getLocalPrices(
    country: string,
    xafs: readonly number[],
  ): Promise<LocalPricesResponse> {
    try {
      return await this.get<LocalPricesResponse>(
        `/payment-currency/${encodeURIComponent(country)}/prices?xaf=${xafs.join(",")}`,
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async getGateways(): Promise<PaymentGatewaysResponse> {
    try {
      return await this.get<PaymentGatewaysResponse>("/payment-gateways");
    } catch (error) {
      this.handleError(error);
    }
  }

  async initiatePayment(
    token: string,
    data: InitiatePaymentPayload,
  ): Promise<InitiatePaymentResponse> {
    try {
      return await this.post<InitiatePaymentResponse>(
        `/pay/${token}/initiate`,
        data as Record<string, unknown>,
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const { getByToken, getGateways, getLocalPrices, initiatePayment } =
  new PaymentController();
