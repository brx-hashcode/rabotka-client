import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useApplySession, useSendPracticeAnswer } from "@/hooks/use-interview-practice";
import { pickVoiceMime } from "@/hooks/use-voice-recorder";
import {
  createEndpoint,
  heardSpeech,
  resumeEndpoint,
  rmsLevel,
  stepEndpoint,
  type EndpointState,
} from "@/lib/answer-endpoint";
import {
  getQuestionAudio,
  getReactionAudio,
  PracticeRequestError,
  type PracticeSession,
} from "@/lib/api/interview-practice-controller";
import { serverMessage } from "@/lib/api/errors";
import { speechLang } from "@/lib/interview-practice";
import { elapsedSeconds, voiceFileExtension } from "@/lib/voice-recording";
import {
  primePracticeAudio,
  releasePracticeAudioSoon,
  takePracticeAudio,
  type PracticeAudio,
} from "../practice-audio";
import type { OrbMode } from "./practice-orb";

export type ConversationPhase =
  /** Opened without the tap (a link, a reload): one tap starts. */
  | "ready"
  /** The question's voice is on its way. */
  | "loading"
  | "speaking"
  /** The browser refused to play without a tap: the orb is the button. */
  | "blocked"
  | "listening"
  /** Sent, being transcribed. */
  | "sending"
  /** The recruiter's word on the answer (« Merci, c'est très clair. »), before the next question. */
  | "reacting"
  /** Not sent (no network, or transcription down): the recording is kept. */
  | "retry"
  /** Nothing was heard: nothing was sent. */
  | "silent"
  /** Refused by the server: answer again. */
  | "failed"
  | "paused"
  /** No microphone: the manual screen takes over. */
  | "no-mic";

type LevelSource = "none" | "output" | "synthetic" | "mic" | "thinking";
type Pending = { index: number; file: File; seconds: number };

const ORB: Record<ConversationPhase, OrbMode> = {
  ready: "idle",
  loading: "speaking",
  speaking: "speaking",
  blocked: "idle",
  listening: "listening",
  sending: "thinking",
  reacting: "speaking",
  retry: "idle",
  silent: "idle",
  failed: "idle",
  paused: "idle",
  "no-mic": "idle",
};

/**
 * The hands-free practice: each question said aloud on its own, then the
 * answer heard until it ends (lib/answer-endpoint), sent, transcribed, a word
 * from the recruiter on it (« Merci, c'est très clair. »), and the next
 * question. The sound comes from the tap that opened the session
 * (practice-audio); opened without one, `start` is that tap.
 *
 * Every step carries a run number: replaying or leaving bumps it, and
 * whatever was still under way from the old run stops there. Pausing holds
 * what is under way when it can (the question being said, the answer being
 * recorded) and « Reprendre » goes on from there; otherwise it is a new run.
 */
export function usePracticeConversation({
  interviewId,
  session,
  maxSeconds,
}: {
  interviewId: string;
  session: PracticeSession;
  maxSeconds: number;
}) {
  const queryClient = useQueryClient();
  const send = useSendPracticeAnswer(interviewId, { hold: true });
  const apply = useApplySession(interviewId);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  const [reaction, setReaction] = useState("");
  const [phase, setPhaseState] = useState<ConversationPhase>("loading");
  const [index, setIndex] = useState(session.answered);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");

  const phaseRef = useRef<ConversationPhase>("loading");
  const setPhase = useCallback((p: ConversationPhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  });
  const sendRef = useRef(send.mutateAsync);
  useEffect(() => {
    sendRef.current = send.mutateAsync;
  });

  const audioRef = useRef<PracticeAudio | null>(null);
  const runRef = useRef(0);
  const indexRef = useRef(-1);
  const levelSourceRef = useRef<LevelSource>("none");
  const samplesRef = useRef(new Uint8Array(1024));
  const urlRef = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const endpointRef = useRef<EndpointState | null>(null);
  const beganRef = useRef(0);
  const micRef = useRef<{ stream: MediaStream; analyser: AnalyserNode | null } | null>(null);
  const micLevelRef = useRef(0);
  const pendingRef = useRef<Pending | null>(null);
  /**
   * What « Pause » held, to go on with: the question's recording where it
   * stopped, or the answer being recorded (with when it was paused). Null:
   * nothing held, « Reprendre » says the question again.
   */
  const heldRef = useRef<{ what: "question" } | { what: "answer"; at: number } | null>(null);

  const audioKey = useCallback(
    (i: number) => ["interview-practice", interviewId, "audio", session.id, i],
    [interviewId, session.id],
  );

  // ── Stopping ────────────────────────────────────────────────────────

  const dropRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec && rec.state !== "inactive") {
      rec.onstop = null;
      rec.ondataavailable = null;
      rec.stop();
    }
  }, []);

  const stopActivity = useCallback(() => {
    const el = audioRef.current?.element;
    if (el) {
      el.onended = null;
      el.pause();
    }
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    dropRecording();
    levelSourceRef.current = "none";
  }, [dropRecording]);

  // ── Reacting ────────────────────────────────────────────────────────

  /**
   * The recruiter's word on an answer, said aloud: its recording, else the
   * device's voice. Resolves when it is said, or stopped (pause, leaving).
   */
  const sayReaction = useCallback(
    async (run: number, at: number, text: string) => {
      const audio = audioRef.current;
      if (!audio || run !== runRef.current) return;
      setReaction(text);
      setPhase("reacting");
      const blob = await getReactionAudio(interviewId, sessionRef.current.id, at).catch(
        () => null,
      );
      if (run !== runRef.current) return;
      await new Promise<void>((resolve) => {
        let over = false;
        const el = audio.element;
        // Some devices never say `end`: the length of the text, then on.
        const safety = setTimeout(
          () => done(),
          (blob ? 15_000 : 4000) + text.split(/\s+/).length * 450,
        );
        function done() {
          if (over) return;
          over = true;
          clearTimeout(safety);
          el.onended = null;
          el.onpause = null;
          resolve();
        }
        const speakIt = () => {
          if (typeof speechSynthesis === "undefined") return done();
          speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = speechLang(sessionRef.current.language);
          utterance.onend = done;
          utterance.onerror = done;
          levelSourceRef.current = "synthetic";
          speechSynthesis.speak(utterance);
        };
        if (!blob) return speakIt();
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        el.src = urlRef.current;
        // Ended, or paused by a pause or by leaving: over either way.
        el.onended = done;
        el.onpause = done;
        void audio.context?.resume().catch(() => {});
        levelSourceRef.current = "output";
        el.play().catch((err: unknown) => {
          el.onpause = null;
          // Refused without a tap: not worth one, the next question asks for it.
          if (err instanceof DOMException && err.name === "NotAllowedError") done();
          else speakIt();
        });
      });
    },
    [interviewId, setPhase],
  );

  // ── Sending ─────────────────────────────────────────────────────────

  const sendAnswer = useCallback(
    async (run: number, pending: Pending) => {
      pendingRef.current = pending;
      levelSourceRef.current = "thinking";
      setError("");
      setPhase("sending");
      try {
        const { reaction: said, ...next } = await sendRef.current({
          practiceId: sessionRef.current.id,
          index: pending.index,
          file: pending.file,
          seconds: pending.seconds,
        });
        pendingRef.current = null;
        if (said) await sayReaction(run, pending.index, said);
        // The session in the cache moves on: the effect below says the next one.
        applyRef.current(next);
      } catch (err) {
        if (run !== runRef.current) return;
        levelSourceRef.current = "none";
        const status = err instanceof PracticeRequestError ? err.status : 0;
        if (status === 0 || status >= 500) {
          setError(
            serverMessage(err) ??
              "Votre réponse n'a pas pu être envoyée. Vérifiez votre connexion.",
          );
          setPhase("retry");
          return;
        }
        pendingRef.current = null;
        setError(serverMessage(err) ?? "Votre réponse n'a pas pu être envoyée.");
        setPhase("failed");
        if (status === 400 || status === 409) {
          void queryClient.invalidateQueries({
            queryKey: ["interview-practice", interviewId, "session", sessionRef.current.id],
          });
        }
      }
    },
    [interviewId, queryClient, sayReaction, setPhase],
  );

  /** Ends the answer under way: sent when something was said. */
  const finishAnswer = useCallback(
    (run: number) => {
      const rec = recorderRef.current;
      if (!rec || run !== runRef.current) return;
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      // Without a level (no Web Audio) the length is all there is to go by.
      const said = micRef.current?.analyser
        ? !!endpointRef.current && heardSpeech(endpointRef.current)
        : Date.now() - beganRef.current >= 1500;
      if (!said) {
        dropRecording();
        levelSourceRef.current = "none";
        setPhase("silent");
        return;
      }
      const length = elapsedSeconds(beganRef.current, Date.now(), maxSeconds);
      const at = indexRef.current;
      // The last piece arrives just before `stop`, into the same list.
      const parts = chunksRef.current;
      rec.onstop = () => {
        if (run !== runRef.current) return;
        const type = rec.mimeType || pickVoiceMime() || "audio/webm";
        const blob = new Blob(parts, { type });
        if (blob.size === 0) {
          setPhase("silent");
          return;
        }
        const file = new File([blob], `reponse-${at + 1}.${voiceFileExtension(type)}`, {
          type,
        });
        void sendAnswer(run, { index: at, file, seconds: length });
      };
      recorderRef.current = null;
      levelSourceRef.current = "thinking";
      setPhase("sending");
      rec.stop();
    },
    [dropRecording, maxSeconds, sendAnswer, setPhase],
  );

  // ── Listening ───────────────────────────────────────────────────────

  /** Reads the answer as it is said: its length, and when it is over. */
  const watch = useCallback(
    (run: number) => {
      if (timerRef.current) clearInterval(timerRef.current);
      let shown = -1;
      timerRef.current = setInterval(() => {
        if (run !== runRef.current) return;
        const analyser = micRef.current?.analyser ?? null;
        const s = Math.floor((Date.now() - beganRef.current) / 1000);
        if (s !== shown) {
          shown = s;
          setSeconds(s);
        }
        if (!analyser) {
          if (s >= maxSeconds) finishAnswer(run);
          return;
        }
        analyser.getByteTimeDomainData(samplesRef.current);
        const level = rmsLevel(samplesRef.current);
        micLevelRef.current = Math.min(1, level * 5);
        const step = stepEndpoint(
          endpointRef.current ?? createEndpoint(performance.now()),
          performance.now(),
          level,
        );
        endpointRef.current = step.state;
        if (step.verdict === "done" || step.verdict === "max" || s >= maxSeconds) {
          finishAnswer(run);
        } else if (step.verdict === "silent") {
          dropRecording();
          levelSourceRef.current = "none";
          setPhase("silent");
        }
      }, 50);
    },
    [dropRecording, finishAnswer, maxSeconds, setPhase],
  );

  const listen = useCallback(
    async (run: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      dropRecording();
      pendingRef.current = null;
      setError("");
      let stream: MediaStream;
      try {
        stream = await audio.mic;
      } catch {
        if (run === runRef.current) setPhase("no-mic");
        return;
      }
      if (run !== runRef.current) return;
      // A suspended context reads silence, and the answer would never end.
      void audio.context?.resume().catch(() => {});

      if (micRef.current?.stream !== stream) {
        let analyser: AnalyserNode | null = null;
        if (audio.context) {
          try {
            analyser = audio.context.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = 0.3;
            audio.context.createMediaStreamSource(stream).connect(analyser);
          } catch {
            analyser = null;
          }
        }
        micRef.current = { stream, analyser };
      }

      const mimeType = pickVoiceMime();
      let rec: MediaRecorder;
      try {
        rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      } catch {
        setPhase("no-mic");
        return;
      }
      const chunks: Blob[] = [];
      chunksRef.current = chunks;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorderRef.current = rec;
      rec.start(1000);
      beganRef.current = Date.now();
      endpointRef.current = createEndpoint(performance.now());
      micLevelRef.current = 0;
      levelSourceRef.current = "mic";
      setSeconds(0);
      setPhase("listening");
      watch(run);
    },
    [dropRecording, setPhase, watch],
  );

  // ── Speaking ────────────────────────────────────────────────────────

  const speakWithDevice = useCallback(
    (run: number) => {
      const current = sessionRef.current;
      const text = current.questions[indexRef.current]?.text ?? "";
      if (typeof speechSynthesis === "undefined" || !text) {
        // No voice at all: the question is written; on to the answer.
        void listen(run);
        return;
      }
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLang(current.language);
      let over = false;
      // Some devices never say `end`: the length of the text, then on.
      const safety = setTimeout(
        () => end(),
        4000 + text.split(/\s+/).length * 450,
      );
      function end() {
        if (over) return;
        over = true;
        clearTimeout(safety);
        if (run === runRef.current) void listen(run);
      }
      utterance.onend = end;
      utterance.onerror = end;
      levelSourceRef.current = "synthetic";
      setPhase("speaking");
      speechSynthesis.speak(utterance);
    },
    [listen, setPhase],
  );

  const speak = useCallback(
    async (at: number) => {
      const run = ++runRef.current;
      stopActivity();
      indexRef.current = at;
      setIndex(at);
      setError("");
      const audio = audioRef.current;
      if (!audio) {
        setPhase("ready");
        return;
      }
      setPhase("loading");
      let blob: Blob | null = null;
      try {
        blob = await queryClient.fetchQuery({
          queryKey: audioKey(at),
          queryFn: () => getQuestionAudio(interviewId, sessionRef.current.id, at),
          staleTime: Infinity,
        });
      } catch {
        blob = null;
      }
      if (run !== runRef.current) return;
      const total = sessionRef.current.questions.length;
      if (at + 1 < total) {
        void queryClient.prefetchQuery({
          queryKey: audioKey(at + 1),
          queryFn: () => getQuestionAudio(interviewId, sessionRef.current.id, at + 1),
          staleTime: Infinity,
        });
      }
      if (!blob) {
        speakWithDevice(run);
        return;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      const el = audio.element;
      el.onended = () => {
        if (run === runRef.current) void listen(run);
      };
      el.src = urlRef.current;
      void audio.context?.resume().catch(() => {});
      levelSourceRef.current = "output";
      setPhase("speaking");
      try {
        await el.play();
      } catch (err) {
        if (run !== runRef.current) return;
        levelSourceRef.current = "none";
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setPhase("blocked");
        } else {
          speakWithDevice(run);
        }
      }
    },
    [audioKey, interviewId, listen, queryClient, setPhase, speakWithDevice, stopActivity],
  );

  // ── Opening, moving on, leaving ─────────────────────────────────────

  // Everything under way stops, and the sound is let go (a moment later, so
  // a remount takes it back).
  const leave = useCallback(() => {
    runRef.current++;
    stopActivity();
    indexRef.current = -1;
    audioRef.current = null;
    micRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    releasePracticeAudioSoon();
  }, [stopActivity]);

  useEffect(() => {
    audioRef.current = takePracticeAudio();
    if (!audioRef.current) setPhase("ready");
    return leave;
  }, [leave, setPhase]);

  // The next question, as soon as the session says the answer is in.
  useEffect(() => {
    // Paused (even while the answer was being sent): « Reprendre » goes on.
    if (!audioRef.current || ["no-mic", "paused"].includes(phaseRef.current)) return;
    if (session.status !== "IN_PROGRESS") return;
    if (session.answered !== indexRef.current) void speak(session.answered);
  }, [session.answered, session.status, speak]);

  /**
   * « Pause »: the question being said stops where it is, the answer being
   * recorded is held (its timer and its end-of-answer watch too); either
   * goes on with « Reprendre ». Anything else (the question on its way, the
   * recruiter's word) stops, and « Reprendre » says the question again.
   */
  const pause = useCallback(() => {
    const from = phaseRef.current;
    const rec = recorderRef.current;
    const el = audioRef.current?.element;
    if (from === "listening" && rec?.state === "recording" && typeof rec.pause === "function") {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      rec.pause();
      heldRef.current = { what: "answer", at: Date.now() };
      levelSourceRef.current = "none";
      setPhase("paused");
      return;
    }
    if (from === "speaking" && levelSourceRef.current === "output" && el && !el.paused) {
      el.pause();
      heldRef.current = { what: "question" };
      levelSourceRef.current = "none";
      setPhase("paused");
      return;
    }
    heldRef.current = null;
    runRef.current++;
    stopActivity();
    setPhase("paused");
  }, [setPhase, stopActivity]);

  // Leaving the app: paused, so it neither talks nor listens to the room.
  useEffect(() => {
    const onHide = () => {
      if (
        document.hidden &&
        ["loading", "speaking", "listening", "blocked", "reacting"].includes(phaseRef.current)
      ) {
        pause();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [pause]);

  // ── The taps ────────────────────────────────────────────────────────

  /** The one tap, when the screen was opened without it. */
  const start = useCallback(() => {
    audioRef.current = primePracticeAudio();
    void speak(sessionRef.current.answered);
  }, [speak]);

  /**
   * The question again, from the start; the answer after it. The session's
   * own count, not ours: paused while an answer was being sent, it is the
   * next question.
   */
  const replay = useCallback(() => {
    audioRef.current = primePracticeAudio();
    heldRef.current = null;
    pendingRef.current = null;
    void speak(sessionRef.current.answered);
  }, [speak]);

  /** Played in the tap itself, after the browser refused to on its own. */
  const tapToListen = useCallback(() => {
    const audio = primePracticeAudio();
    audioRef.current = audio;
    const run = runRef.current;
    levelSourceRef.current = "output";
    setPhase("speaking");
    audio.element.play().catch(() => {
      if (run === runRef.current) speakWithDevice(run);
    });
  }, [setPhase, speakWithDevice]);

  /** A new answer to the same question, without hearing it again. */
  const restartAnswer = useCallback(() => {
    audioRef.current = primePracticeAudio();
    heldRef.current = null;
    const run = ++runRef.current;
    stopActivity();
    pendingRef.current = null;
    void listen(run);
  }, [listen, stopActivity]);

  /**
   * « Reprendre »: what « Pause » held goes on where it stopped — the
   * question's last words, or the answer, its timer and its watch as they
   * were. When it cannot (nothing held, the microphone lost while away, the
   * sound refused), the question is said again.
   */
  const resume = useCallback(() => {
    const held = heldRef.current;
    heldRef.current = null;
    const audio = primePracticeAudio();
    audioRef.current = audio;
    const run = runRef.current;
    const rec = recorderRef.current;
    const live = micRef.current?.stream.getAudioTracks().some((t) => t.readyState === "live");
    if (held?.what === "answer" && rec?.state === "paused" && live) {
      const pausedMs = Date.now() - held.at;
      beganRef.current += pausedMs;
      if (endpointRef.current) endpointRef.current = resumeEndpoint(endpointRef.current, pausedMs);
      void audio.context?.resume().catch(() => {});
      rec.resume();
      levelSourceRef.current = "mic";
      setPhase("listening");
      watch(run);
      return;
    }
    if (held?.what === "question" && audio.element.src && !audio.element.ended) {
      void audio.context?.resume().catch(() => {});
      levelSourceRef.current = "output";
      setPhase("speaking");
      audio.element.play().catch(() => {
        if (run === runRef.current) replay();
      });
      return;
    }
    replay();
  }, [replay, setPhase, watch]);

  /** « J'ai terminé »: the answer is sent, even one held by « Pause ». */
  const finish = useCallback(() => {
    const held = heldRef.current;
    if (held?.what === "answer") {
      heldRef.current = null;
      // The pause is no part of the answer's length.
      beganRef.current += Date.now() - held.at;
    }
    finishAnswer(runRef.current);
  }, [finishAnswer]);

  const retrySend = useCallback(() => {
    const pending = pendingRef.current;
    if (pending) void sendAnswer(runRef.current, pending);
  }, [sendAnswer]);

  /** The orb's level, 0 to 1: read every frame, never rendered. */
  const getLevel = useCallback(() => {
    const now = performance.now();
    switch (levelSourceRef.current) {
      case "output": {
        const analyser = audioRef.current?.output;
        if (!analyser) return 0.35 + 0.2 * Math.sin(now / 180) * Math.sin(now / 530);
        analyser.getByteTimeDomainData(samplesRef.current);
        return Math.min(1, rmsLevel(samplesRef.current) * 4);
      }
      case "synthetic":
        return 0.35 + 0.2 * Math.sin(now / 180) * Math.sin(now / 530);
      case "mic":
        return micLevelRef.current;
      case "thinking":
        return 0.15 + 0.08 * Math.sin(now / 400);
      default:
        return 0.05;
    }
  }, []);

  return {
    phase,
    orbMode: ORB[phase],
    /** What the recruiter says, while `reacting`. */
    reaction,
    index,
    seconds,
    error,
    getLevel,
    start,
    pause,
    resume,
    replay,
    /** An answer is held by « Pause »: « Recommencer » would drop it. */
    holdsAnswer: heldRef.current?.what === "answer",
    tapToListen,
    restartAnswer,
    finish,
    retrySend,
  };
}
