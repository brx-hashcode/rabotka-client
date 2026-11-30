import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { CalendarClock, VideoOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/config";
import { JitsiCall, VisioNotice } from "@/features/visio/jitsi-call";

/**
 * The visio of a Rabotka event (a meeting the team invited you to): the
 * personal link from the email or WhatsApp opens the call under your name,
 * with no account. Our own Jitsi serves the call; the token comes from the API.
 */
type Join =
  | {
      provider: "hosted";
      domain: string;
      roomName: string;
      jwt: string;
      title: string;
      startsAt: string;
      displayName: string;
    }
  | { provider: "jitsi"; url: string; title: string }
  | { provider: "waiting"; opensAt: string; title: string; startsAt: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function Reunion() {
  const { room = "" } = useParams();
  const [params] = useSearchParams();
  const t = params.get("t") ?? "";
  const [join, setJoin] = useState<Join | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setJoin(null);
    setError(null);
    fetch(
      `${config.apiUrl}/public/event-visio/${encodeURIComponent(room)}?t=${encodeURIComponent(t)}`,
    )
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setError(
            typeof body?.message === "string"
              ? body.message
              : "Lien invalide ou expiré.",
          );
          return;
        }
        setJoin(body as Join);
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            "La réunion n'a pas pu être chargée. Vérifiez votre connexion.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [room, t, attempt]);

  if (error) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="Visio indisponible"
        text={error}
      />
    );
  }
  if (!join) return <Skeleton className="h-dvh w-full rounded-none" />;

  if (join.provider === "waiting") {
    return (
      <VisioNotice
        icon={<CalendarClock className="size-6" />}
        title={join.title}
        text={`La réunion commence ${when(join.startsAt)}. La visio ouvre 15 minutes avant : revenez par ce même lien.`}
        action={
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Réessayer
          </Button>
        }
      />
    );
  }

  if (join.provider === "jitsi") {
    return (
      <VisioNotice
        icon={<CalendarClock className="size-6" />}
        title={join.title}
        text="La visio s'ouvre dans un nouvel onglet."
        action={
          <Button
            className="rounded-full"
            onClick={() => window.open(join.url, "_blank", "noopener")}
          >
            Rejoindre la visio
          </Button>
        }
      />
    );
  }

  if (left) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="Vous avez quitté la réunion"
        text={join.title}
        action={
          <Button className="rounded-full" onClick={() => setLeft(false)}>
            Revenir dans la réunion
          </Button>
        }
      />
    );
  }

  return (
    <main className="fixed inset-0 bg-neutral-950">
      <JitsiCall join={join} onLeave={() => setLeft(true)} />
    </main>
  );
}
