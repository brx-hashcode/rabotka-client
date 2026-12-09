import { silentWav } from "@/lib/silent-wav";

/**
 * The sound of a hands-free practice session, opened by ONE tap.
 *
 * Browsers, and the WhatsApp in-app WKWebView above all, only allow sound and
 * the microphone from inside a tap. `primePracticeAudio()` is therefore called
 * synchronously in the click handler of « Commencer l'entraînement » /
 * « Reprendre »: it creates and resumes the AudioContext, unlocks the one
 * audio element every question then plays through, unlocks the device voice
 * (speechSynthesis), and asks for the microphone. The session screen then
 * takes it (`takePracticeAudio`) and plays and listens on its own.
 *
 * Kept outside React: the tap happens on one screen, the session runs on the
 * next. Released when the session screen goes away; a release is deferred a
 * moment so a remount (React's dev double mount) takes it back.
 */
export type PracticeAudio = {
  context: AudioContext | null;
  /** The questions' voice, through `output` so the orb can follow it. */
  element: HTMLAudioElement;
  output: AnalyserNode | null;
  /** The microphone, asked for in the tap: rejected when refused or missing. */
  mic: Promise<MediaStream>;
  /** Set once `mic` is rejected: the next tap asks again. */
  micRefused: boolean;
};

let current: PracticeAudio | null = null;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let silentUrl: string | null = null;

function newContext(): AudioContext | null {
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function askMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    return Promise.reject(new Error("unsupported"));
  }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
}

/**
 * Call synchronously inside the tap. Safe to call again: it reuses what is
 * open. `mic: false` opens the sound only (listening to a bilan later).
 */
export function primePracticeAudio({ mic: withMic = true }: { mic?: boolean } = {}): PracticeAudio {
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = null;

  if (current) {
    void current.context?.resume().catch(() => {});
    if (withMic && current.micRefused) watchMic(current, askMic());
    return current;
  }

  const context = newContext();
  void context?.resume().catch(() => {});

  const element = new Audio();
  element.preload = "auto";
  // Inline on iOS, never full screen.
  element.setAttribute("playsinline", "");
  silentUrl ??= URL.createObjectURL(
    new Blob([silentWav() as BlobPart], { type: "audio/wav" }),
  );
  element.src = silentUrl;
  void element.play().catch(() => {});

  let output: AnalyserNode | null = null;
  if (context) {
    try {
      const source = context.createMediaElementSource(element);
      output = context.createAnalyser();
      output.fftSize = 1024;
      output.smoothingTimeConstant = 0.5;
      source.connect(output);
      output.connect(context.destination);
    } catch {
      output = null;
    }
  }

  // The device voice too, for questions with no recorded one.
  try {
    if (typeof speechSynthesis !== "undefined") {
      speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    }
  } catch {
    // No device voice: the question stays written.
  }

  current = { context, element, output, mic: notAsked(), micRefused: true };
  if (withMic) watchMic(current, askMic());
  return current;
}

function notAsked(): Promise<MediaStream> {
  const none = Promise.reject<MediaStream>(new Error("not asked"));
  none.catch(() => {});
  return none;
}

/** The session's answers are over: the microphone is let go, the sound kept. */
export function releasePracticeMic(): void {
  if (!current || current.micRefused) return;
  void current.mic.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
  current.mic = notAsked();
  current.micRefused = true;
}

function watchMic(audio: PracticeAudio, mic: Promise<MediaStream>) {
  audio.mic = mic;
  audio.micRefused = false;
  mic.catch(() => {
    if (audio.mic === mic) audio.micRefused = true;
  });
}

/** What the last tap opened, if it is still open. */
export function takePracticeAudio(): PracticeAudio | null {
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = null;
  return current;
}

/** Lets go of the microphone and the sound, a moment from now. */
export function releasePracticeAudioSoon(): void {
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = setTimeout(() => {
    releaseTimer = null;
    const open = current;
    current = null;
    if (!open) return;
    open.element.pause();
    open.element.removeAttribute("src");
    void open.mic.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
    void open.context?.close().catch(() => {});
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  }, 300);
}
