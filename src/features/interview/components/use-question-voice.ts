import { useCallback, useEffect, useRef, useState } from "react";

import { useQuestionAudio } from "@/hooks/use-interview-practice";
import type { PracticeSession } from "@/lib/api/interview-practice-controller";
import { speechLang } from "@/lib/interview-practice";

export type VoiceStatus = "idle" | "loading" | "playing" | "played" | "blocked";

/**
 * A practice question said aloud, after a tap: the recorded voice (fetched
 * ahead, so the tap plays it at once), or the device's own voice
 * (`speechSynthesis`) where the question has none. `blocked`: the browser
 * refused to play without a fresh tap (the voice arrived late on a slow
 * network); the next tap plays it. The next question's voice is fetched
 * ahead too.
 */
export function useQuestionVoice(
  interviewId: string,
  session: PracticeSession,
  index: number,
) {
  const audio = useQuestionAudio(interviewId, session.id, index);
  // Ahead, while the worker answers this one.
  useQuestionAudio(
    interviewId,
    session.id,
    index + 1,
    index + 1 < session.questions.length,
  );
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const wantedRef = useRef(false);
  const text = session.questions[index]?.text ?? "";

  const stop = useCallback(() => {
    wantedRef.current = false;
    playerRef.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setStatus((s) => (s === "playing" || s === "loading" ? "played" : s));
  }, []);

  const speak = useCallback(() => {
    if (typeof speechSynthesis === "undefined" || !text) {
      // No voice at all: the question is on screen.
      setStatus("played");
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLang(session.language);
    utterance.onend = () => setStatus("played");
    utterance.onerror = () => setStatus("played");
    setStatus("playing");
    speechSynthesis.speak(utterance);
  }, [session.language, text]);

  const playBlob = useCallback((blob: Blob) => {
    if (!urlRef.current) urlRef.current = URL.createObjectURL(blob);
    const player = playerRef.current ?? new Audio();
    playerRef.current = player;
    player.src = urlRef.current;
    player.onended = () => setStatus("played");
    setStatus("playing");
    player.play().catch(() => setStatus("blocked"));
  }, []);

  const play = useCallback(() => {
    playerRef.current?.pause();
    if (audio.data) {
      playBlob(audio.data);
    } else if (audio.data === null || audio.isError) {
      speak();
    } else {
      // Still on its way: played when it lands.
      wantedRef.current = true;
      setStatus("loading");
    }
  }, [audio.data, audio.isError, playBlob, speak]);

  // The voice landed after the tap.
  useEffect(() => {
    if (!wantedRef.current || audio.isLoading) return;
    wantedRef.current = false;
    if (audio.data) playBlob(audio.data);
    else speak();
  }, [audio.data, audio.isLoading, playBlob, speak]);

  useEffect(
    () => () => {
      playerRef.current?.pause();
      playerRef.current = null;
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    },
    [],
  );

  return { status, play, stop };
}
