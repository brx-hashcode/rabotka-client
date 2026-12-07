import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getTopUpOptions,
  getWalletBalance,
  topUpWallet,
} from "@/lib/api/wallet-controller";

export function useWalletBalance() {
  return useQuery({
    queryKey: ["profile", "wallet", "balance"],
    queryFn: getWalletBalance,
    staleTime: 30 * 1000,
  });
}

/** The profile's top-up currency, bounds and presets (dollars in the DRC). */
export function useTopUpOptions() {
  return useQuery({
    queryKey: ["profile", "wallet", "top-up-options"],
    queryFn: getTopUpOptions,
    staleTime: 10 * 60 * 1000,
  });
}

// Creates a WALLET_TOP_UP payment request; the returned token drives /pay/:token.
export function useTopUpWallet() {
  return useMutation({
    mutationFn: ({ amount, currency }: { amount: number; currency: string }) =>
      topUpWallet(amount, currency),
  });
}
