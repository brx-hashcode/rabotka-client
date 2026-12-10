import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  buyPractice,
  buyPracticeWithWallet,
  getPracticeSession,
  getPracticeState,
  getQuestionAudio,
  sendPracticeAnswer,
  startPractice,
  type PracticeSession,
  type PracticeState,
} from "@/lib/api/interview-practice-controller";
import { debriefPending } from "@/lib/interview-practice";

const stateKey = (interviewId: string) => ["interview-practice", interviewId] as const;
const sessionKey = (interviewId: string, practiceId: string) =>
  ["interview-practice", interviewId, "session", practiceId] as const;

// Every practice mutation returns what changed, applied below: the app-wide
// refetch after a mutation (app/providers) would only repeat it.
const OWN_CACHE = { skipGlobalInvalidation: true } as const;

/** The practice card's state; `poll` asks again every 3 s (a payment landing). */
export function usePracticeState(
  interviewId: string | undefined,
  { poll = false }: { poll?: boolean } = {},
) {
  return useQuery({
    queryKey: stateKey(interviewId ?? ""),
    queryFn: () => getPracticeState(interviewId as string),
    enabled: Boolean(interviewId),
    staleTime: 30_000,
    refetchInterval: poll ? 3000 : false,
  });
}

/** One session; asks again every 3 s while its debrief is being written. */
export function usePracticeSession(
  interviewId: string | undefined,
  practiceId: string | null,
) {
  return useQuery({
    queryKey: sessionKey(interviewId ?? "", practiceId ?? ""),
    queryFn: () => getPracticeSession(interviewId as string, practiceId as string),
    enabled: Boolean(interviewId && practiceId),
    staleTime: 30_000,
    refetchInterval: (query) => (debriefPending(query.state.data) ? 3000 : false),
  });
}

/** A question's voice, fetched ahead so a tap plays it at once; null: none. */
export function useQuestionAudio(
  interviewId: string,
  practiceId: string,
  index: number,
  enabled = true,
) {
  return useQuery({
    queryKey: ["interview-practice", interviewId, "audio", practiceId, index],
    queryFn: () => getQuestionAudio(interviewId, practiceId, index),
    enabled,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: 1,
  });
}

export function useApplySession(interviewId: string) {
  const queryClient = useQueryClient();
  return (session: PracticeSession) => {
    queryClient.setQueryData(sessionKey(interviewId, session.id), session);
  };
}

/** Starts a session (or resumes the one under way): the session. */
export function useStartPractice(interviewId: string) {
  const queryClient = useQueryClient();
  const apply = useApplySession(interviewId);
  return useMutation({
    mutationFn: () => startPractice(interviewId),
    meta: OWN_CACHE,
    onSuccess: (session) => {
      apply(session);
      // The state counts the session and lists it; the start returns the
      // session only.
      void queryClient.invalidateQueries({ queryKey: stateKey(interviewId), exact: true });
    },
    // Refused (closed, daily cap, must pay): the state changed under the card.
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: stateKey(interviewId), exact: true }),
  });
}

/** Sends one answer, transcribed in the request: the session as it now is. */
/**
 * An answer sent. `hold`: the session is not moved on here — the caller says
 * the recruiter's reaction first, then applies it (useApplySession).
 */
export function useSendPracticeAnswer(interviewId: string, { hold = false } = {}) {
  const queryClient = useQueryClient();
  const apply = useApplySession(interviewId);
  return useMutation({
    mutationFn: (v: { practiceId: string; index: number; file: File; seconds: number }) =>
      sendPracticeAnswer(interviewId, v.practiceId, v.index, v.file, v.seconds),
    meta: OWN_CACHE,
    onSuccess: ({ reaction: _said, ...session }) => {
      if (!hold) apply(session);
      if (session.status === "DONE") {
        void queryClient.invalidateQueries({ queryKey: stateKey(interviewId), exact: true });
      }
    },
  });
}

/** One more session from the wallet: the new state. */
export function useBuyPracticeWithWallet(interviewId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => buyPracticeWithWallet(interviewId),
    meta: OWN_CACHE,
    onSuccess: (state: PracticeState) => {
      queryClient.setQueryData(stateKey(interviewId), state);
      void queryClient.invalidateQueries({ queryKey: ["profile", "wallet"] });
    },
  });
}

/** One more session by mobile money: the pay page's token. */
export function useBuyPractice(interviewId: string) {
  return useMutation({
    mutationFn: () => buyPractice(interviewId),
    meta: OWN_CACHE,
  });
}
