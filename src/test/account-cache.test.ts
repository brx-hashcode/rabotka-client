// @vitest-environment node
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  clearQueryCache,
  loadAccountCache,
  saveAccountCache,
} from "@/lib/offline-cache";
import {
  accountEpoch,
  accountScope,
  announceAccountSwitch,
  landedOnAccount,
  listenForAccountSwitch,
  remountAccountScope,
  subscribeAccountEpoch,
} from "@/lib/account-switch";

/** A cache signed in as `id`, with a feed and an unlocked contact. */
function signedIn(id: string) {
  const client = new QueryClient();
  client.setQueryData(["profile", "me"], { id, linkedAccounts: [] });
  client.setQueryData(["job-feed", "x"], [{ id: "j1", title: `offre de ${id}` }]);
  client.setQueryData(["profile", "contacts"], [{ phone: "+242060000000" }]);
  return client;
}

const dataOf = (state: Awaited<ReturnType<typeof loadAccountCache>>, key: string) =>
  state?.queries.find((q) => q.queryKey[0] === key)?.state.data;

describe("a linked account's data, kept when leaving it", () => {
  it("comes back for the way back, whole, in this page load", async () => {
    saveAccountCache(signedIn("worker-1"));
    const back = await loadAccountCache("worker-1");
    expect(dataOf(back, "job-feed")).toEqual([{ id: "j1", title: "offre de worker-1" }]);
    // In memory, for the same person: the unlocked contact may stay.
    expect(back?.queries.some((q) => q.queryKey[1] === "contacts")).toBe(true);
  });

  it("is per account: another one's is not handed out", async () => {
    saveAccountCache(signedIn("worker-2"));
    expect(await loadAccountCache("employer-unknown")).toBeNull();
  });

  it("keeps nothing for a cache that is signed out", async () => {
    const client = new QueryClient();
    client.setQueryData(["job-feed", "x"], [{ id: "j1" }]);
    saveAccountCache(client);
    expect(await loadAccountCache("undefined")).toBeNull();
  });

  it("is forgotten at logout (clearQueryCache), every account", async () => {
    saveAccountCache(signedIn("worker-3"));
    saveAccountCache(signedIn("employer-3"));
    await clearQueryCache();
    expect(await loadAccountCache("worker-3")).toBeNull();
    expect(await loadAccountCache("employer-3")).toBeNull();
  });
});

describe("the account scope", () => {
  it("remounts: each switch moves the epoch and tells its listeners", () => {
    const seen: number[] = [];
    const stop = subscribeAccountEpoch(() => seen.push(accountEpoch()));
    const before = accountEpoch();
    remountAccountScope();
    remountAccountScope();
    stop();
    remountAccountScope();
    expect(seen).toEqual([before + 1, before + 2]);
  });

  it("holds the landing page until the router is there, then lets go", () => {
    remountAccountScope("/home");
    expect(accountScope().landing).toBe("/home");
    landedOnAccount();
    expect(accountScope().landing).toBeNull();
  });
});

describe("other tabs follow a switch", () => {
  const settle = () => new Promise((r) => setTimeout(r, 50));

  it("but the tab that switched does not follow itself (it used to load /home twice)", async () => {
    let followed = 0;
    const stop = listenForAccountSwitch(() => (followed += 1));
    announceAccountSwitch("employer-1");
    await settle();
    stop();
    expect(followed).toBe(0);
  });

  it("another tab's switch is followed", async () => {
    let followed = 0;
    const stop = listenForAccountSwitch(() => (followed += 1));
    const other = new BroadcastChannel("rabotka-account");
    other.postMessage({ tab: "another-tab", profileId: "employer-1" });
    await settle();
    other.close();
    stop();
    expect(followed).toBe(1);
  });
});
