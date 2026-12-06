import { RabotkaBaseController } from "./base-controller";

/**
 * How the profile tops up, from the backend: its own currency (dollars in the
 * DRC, francs in the CFA zone), the bounds and round preset amounts in it.
 */
export type TopUpOptions = {
  currency: string;
  /** Digits allowed after the decimal point (0 for francs). */
  decimals: number;
  min: number;
  max: number;
  presets: number[];
};

class WalletController extends RabotkaBaseController {
  // Backend: GET /profile/wallet/balance → { balance } (FCFA).
  async getBalance(): Promise<number> {
    try {
      const res = await this.get<{ balance: number }>(
        "/profile/wallet/balance",
      );
      return res.balance;
    } catch (error) {
      this.handleError(error);
    }
  }

  async getTopUpOptions(): Promise<TopUpOptions> {
    try {
      return await this.get<TopUpOptions>("/profile/wallet/top-up-options");
    } catch (error) {
      this.handleError(error);
    }
  }

  // Backend: POST /profile/wallet/top-up { amount, currency } → { token } for
  // /pay/:token. The amount is in `currency` and is what the phone is charged;
  // the backend credits the wallet its XAF value.
  async topUp(amount: number, currency: string): Promise<{ token: string }> {
    try {
      return await this.post<{ token: string }>("/profile/wallet/top-up", {
        amount,
        currency,
      });
    } catch (error) {
      this.handleError(error);
    }
  }
}

export const {
  getBalance: getWalletBalance,
  getTopUpOptions,
  topUp: topUpWallet,
} = new WalletController();
