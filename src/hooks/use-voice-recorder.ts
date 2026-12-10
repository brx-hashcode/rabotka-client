import { useCallback, useEffect, useRef, useState } from "react";

import {
  elapsedSeconds,
  VOICE_MAX_SECONDS,
  voiceFileExtension,
} from "@/lib/voice-recording";

export type VoiceClip = { file: File; seconds: number };
export type RecorderPhase = "idle" | "starting" | "recording";

/** The recording format this browser can make (Safari: mp4). */
export function pickVoiceMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/mp4"].find((m) =>
    MediaRecorder.isTypeSupported(m),
  );
}

/** Whether this browser can record from the microphone at all. */
export function canRecordVoice(): boolean {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== "undefined"
  );
}

/**
 * Recording a voice answer from the microphone, up to `maxSeconds`: the
 * clock, the level for a live waveform (`analyser`, null where the browser
 * has no Web Audio), and the recording handed to `onRecorded` when it stops
 * (null when nothing was recorded). Shared by « Réponse vocale » and
 * « S'entraîner à l'entretien ».
 *
 * `start` resolves false when the microphone is refused or missing: the
 * caller then offers a file picker (the phone's own recorder). The mic is
 * released as soon as recording stops, and on unmount without delivering.
 */
export function useVoiceRecorder({
  onRecorded,
  maxSeconds = VOICE_MAX_SECONDS,
  fileName = "reponse-vocale",
}: {
  onRecorded: (clip: VoiceClip | null) => void;
  maxSeconds?: number;
  fileName?: string;
}) {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // The latest callback, so a recording started under an older render
  // still reaches the current one.
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  });

  const releaseMic = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void contextRef.current?.close().catch(() => {});
    contextRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }, []);

  /** Stops without delivering anything, and lets go of the microphone. */
  const cancel = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.onstop = null;
      rec.stop();
    }
    recorderRef.current = null;
    releaseMic();
    setAnalyser(null);
    setPhase("idle");
  }, [releaseMic]);

  useEffect(
    () => () => {
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        rec.onstop = null;
        rec.stop();
      }
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      void contextRef.current?.close().catch(() => {});
    },
    [],
  );

  const start = useCallback(async (): Promise<boolean> => {
    if (recorderRef.current?.state === "recording") return true;
    setPhase("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickVoiceMime();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      const began = Date.now();
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const length = elapsedSeconds(began, Date.now(), maxSeconds);
        releaseMic();
        setAnalyser(null);
        setPhase("idle");
        recorderRef.current = null;
        const type = rec.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        onRecordedRef.current(
          blob.size === 0
            ? null
            : {
                file: new File([blob], `${fileName}.${voiceFileExtension(type)}`, {
                  type,
                }),
                seconds: length,
              },
        );
      };
      // The level, for the waveform; recording goes on without it.
      try {
        const context = new AudioContext();
        const node = context.createAnalyser();
        node.fftSize = 1024;
        node.smoothingTimeConstant = 0.6;
        context.createMediaStreamSource(stream).connect(node);
        contextRef.current = context;
        setAnalyser(node);
      } catch {
        contextRef.current = null;
      }
      recorderRef.current = rec;
      rec.start();
      setSeconds(0);
      setPhase("recording");
      timerRef.current = setInterval(() => {
        const s = Math.floor((Date.now() - began) / 1000);
        setSeconds(Math.min(s, maxSeconds));
        if (s >= maxSeconds && rec.state !== "inactive") rec.stop();
      }, 250);
      return true;
    } catch {
      releaseMic();
      setAnalyser(null);
      setPhase("idle");
      return false;
    }
  }, [fileName, maxSeconds, releaseMic]);

  return {
    canRecord: canRecordVoice(),
    phase,
    seconds,
    analyser,
    start,
    stop,
    cancel,
  };
}
