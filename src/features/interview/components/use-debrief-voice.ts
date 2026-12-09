import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getDebriefAudio, type PracticeSession } from "@/lib/api/interview-practice-controller";
import { rmsLevel } from "@/lib/answer-endpoint";
import { debriefSpeech, speechLang } from "@/lib/interview-practice";
import {
  primePracticeAudio,
  releasePracticeAudioSoon,
  releasePracticeMic,
  takePracticeAudio,
  type PracticeAudio,
} from "../practice-audio";

export type DebriefVoiceStatus = "idle" | "loading" | "playing" | "paused" | "ended";

/**
 * The bilan said aloud. Right after a hands-free session (the sound its tap
 * opened is still there) it plays on its own as soon as the bilan is
 * written; opened later, it waits for « Écouter mon bilan ». The recorded
 * voice plays through the practice's audio element, so the orb follows it;
 * without one (404), the device voice says `debrief.spoken`, or the mark
 * and the tips. Stopped when the page is left.
 */
export function useDebriefVoice(interviewId: string, session: PracticeSession) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<DebriefVoiceStatus>("idle");
  const audioRef = useRef<PracticeAudio | null>(null);
  const autoplayRef = useRef(false);
  const startedRef = useRef(false);
  const runRef = useRef(0);
  const sourceRef = useRef<"none" | "element" | "device">("none");
  const urlRef = useRef<string | null>(null);
  const samplesRef = useRef(new Uint8Array(1024));
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  });

  const stop = useCallback(() => {
    runRef.current++;
    const el = audioRef.current?.element;
    if (el && sourceRef.current === "element") {
      el.onended = null;
      el.pause();
    }
    if (sourceRef.current === "device" && typeof speechSynthesis !== "undefined") {
      speechSynthesis.cancel();
    }
    sourceRef.current = "none";
  }, []);

  const speakWithDevice = useCallback((run: number) => {
    const current = sessionRef.current;
    if (typeof speechSynthesis === "undefined" || !current.debrief) {
      setStatus("idle");
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      debriefSpeech(current.debrief, current.language),
    );
    utterance.lang = speechLang(current.language);
    const end = () => {
      if (run === runRef.current) {
        sourceRef.current = "none";
        setStatus("ended");
      }
    };
    utterance.onend = end;
    utterance.onerror = end;
    sourceRef.current = "device";
    setStatus("playing");
    speechSynthesis.speak(utterance);
  }, []);

  const play = useCallback(async () => {
    stop();
    const run = runRef.current;
    const audio = audioRef.current;
    if (!audio || !sessionRef.current.debrief) return;
    setStatus("loading");
    let blob: Blob | null = null;
    try {
      blob = await queryClient.fetchQuery({
        queryKey: ["interview-practice", interviewId, "debrief-audio", sessionRef.current.id],
        queryFn: () => getDebriefAudio(interviewId, sessionRef.current.id),
        staleTime: Infinity,
      });
    } catch {
      blob = null;
    }
    if (run !== runRef.current) return;
    if (!blob) {
      speakWithDevice(run);
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(blob);
    const el = audio.element;
    el.onended = () => {
      if (run === runRef.current) {
        sourceRef.current = "none";
        setStatus("ended");
      }
    };
    el.src = urlRef.current;
    void audio.context?.resume().catch(() => {});
    sourceRef.current = "element";
    setStatus("playing");
    try {
      await el.play();
    } catch {
      // Refused without a tap: the button plays it.
      if (run === runRef.current) {
        sourceRef.current = "none";
        setStatus("idle");
      }
    }
  }, [interviewId, queryClient, speakWithDevice, stop]);

  // Right after the session, the sound its tap opened; the microphone is done.
  useEffect(() => {
    audioRef.current = takePracticeAudio();
    autoplayRef.current = !!audioRef.current;
    releasePracticeMic();
    return () => {
      stop();
      audioRef.current = null;
      startedRef.current = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
      releasePracticeAudioSoon();
    };
  }, [stop]);

  // Once the bilan is written: said on its own, once.
  const written = !!session.debrief;
  useEffect(() => {
    if (!written || !autoplayRef.current || startedRef.current) return;
    startedRef.current = true;
    void play();
  }, [written, play]);

  /** « Écouter mon bilan » / « Réécouter le bilan »: in the tap. */
  const listen = useCallback(() => {
    audioRef.current = primePracticeAudio({ mic: false });
    startedRef.current = true;
    void play();
  }, [play]);

  const pause = useCallback(() => {
    if (sourceRef.current === "element") audioRef.current?.element.pause();
    else if (sourceRef.current === "device") speechSynthesis.pause();
    else return;
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (sourceRef.current === "element") {
      const audio = primePracticeAudio({ mic: false });
      audio.element.play().catch(() => setStatus("idle"));
    } else if (sourceRef.current === "device") {
      speechSynthesis.resume();
    } else {
      listen();
      return;
    }
    setStatus("playing");
  }, [listen]);

  const getLevel = useCallback(() => {
    const now = performance.now();
    if (status !== "playing") return 0.05;
    if (sourceRef.current === "element" && audioRef.current?.output) {
      audioRef.current.output.getByteTimeDomainData(samplesRef.current);
      return Math.min(1, rmsLevel(samplesRef.current) * 4);
    }
    return 0.35 + 0.2 * Math.sin(now / 180) * Math.sin(now / 530);
  }, [status]);

  return { status, listen, pause, resume, getLevel };
}
