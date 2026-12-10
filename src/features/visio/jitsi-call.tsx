import { useEffect, useRef, useState } from "react";
import { VideoOff } from "lucide-react";

/**
 * A call on our own Jitsi, embedded in the page: the event visio (/meeting)
 * and the interview visio (/interviews/:id/video) both use it. The token and
 * the room come from the API.
 */
export type HostedJoin = {
  domain: string;
  roomName: string;
  jwt: string;
  displayName: string;
  /** Shown as the call's subject. */
  title: string;
};

type JitsiApi = {
  addListener: (event: string, listener: () => void) => void;
  dispose: () => void;
};

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: object) => JitsiApi;
  }
}

/** The same guest tools as the calls on Rabotka Business. */
const TOOLBAR = [
  "microphone",
  "camera",
  "toggle-camera",
  "select-background",
  "desktop",
  "chat",
  "raisehand",
  "closedcaptions",
  "participants-pane",
  "tileview",
  "settings",
  "fullscreen",
  "hangup",
];

/** Jitsi's own embed script, from our server: loaded once. */
function loadExternalApi(domain: string): Promise<void> {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://${domain}/external_api.js`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("external_api"));
    document.head.appendChild(script);
  });
}

/** A full-screen message: waiting, ended, unavailable. */
export function VisioNotice({
  icon,
  title,
  text,
  action,
}: Readonly<{
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="max-w-sm space-y-3 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          {icon}
        </span>
        <p className="text-lg font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
        {action}
      </div>
    </div>
  );
}

/** The call itself, filling its parent. `onLeave` when the person hangs up. */
export function JitsiCall({
  join,
  onLeave,
}: Readonly<{ join: HostedJoin; onLeave: () => void }>) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let api: JitsiApi | null = null;
    let cancelled = false;
    loadExternalApi(join.domain)
      .then(() => {
        const ExternalApi = window.JitsiMeetExternalAPI;
        if (cancelled || !box.current || !ExternalApi) return;
        api = new ExternalApi(join.domain, {
          roomName: join.roomName,
          jwt: join.jwt,
          parentNode: box.current,
          width: "100%",
          height: "100%",
          lang: "fr",
          userInfo: { displayName: join.displayName },
          configOverwrite: {
            subject: join.title,
            prejoinConfig: {
              enabled: true,
              hideExtraJoinButtons: ["no-audio", "by-phone"],
            },
            toolbarButtons: TOOLBAR,
            recordings: { showPrejoinWarning: false },
            disableDeepLinking: true,
            disableInviteFunctions: true,
            enableWelcomePage: false,
            enableClosePage: false,
            disableThirdPartyRequests: true,
            notifications: [],
            logging: { defaultLogLevel: "error", loggers: {} },
          },
          interfaceConfigOverwrite: {
            SHOW_PROMOTIONAL_CLOSE_PAGE: false,
            MOBILE_APP_PROMO: false,
            SHOW_CHROME_EXTENSION_BANNER: false,
          },
        });
        api.addListener("readyToClose", onLeave);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      api?.dispose();
    };
  }, [join, onLeave]);

  if (failed) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="La visio n'a pas pu se charger"
        text="Vérifiez votre connexion, puis rechargez la page."
      />
    );
  }
  return <div ref={box} className="size-full" />;
}
