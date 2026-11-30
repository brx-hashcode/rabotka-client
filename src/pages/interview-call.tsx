import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CalendarClock, ExternalLink, Video, VideoOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/config";
import { useInterview } from "@/hooks/use-interviews";
import { JitsiCall, VisioNotice } from "@/features/visio/jitsi-call";
import { interviewRoom } from "@/features/interview/interview-room";

/** What the API answers the candidate for an interview room. */
type InterviewJoin = {
  jobTitle: string;
  businessName: string;
  startsAt: string;
  displayName: string;
  endedAt: string | null;
} & (
  | { provider: "hosted"; domain: string; roomName: string; jwt: string }
  | { provider: "waiting"; opensAt: string }
  | { provider: "jitsi"; url: string }
);

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * The interview's call, inside the app: the candidate joins the business's
 * room on our own Jitsi without leaving Rabotka. Until the room opens (the day
 * before), it says when; after the call, or once it was cancelled, it says
 * so. A call the business holds on another service (a pasted Meet or Zoom
 * link) opens there.
 */
export default function InterviewCall() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: interview, isLoading, error: loadError } = useInterview(id);
  const room = interviewRoom(interview?.location);
  const [join, setJoin] = useState<InterviewJoin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const back = () => navigate(`/entretiens/${id}`);
  const onLeave = useCallback(() => setLeft(true), []);
  // Built once per answer: the call restarts whenever this object changes.
  const hosted = useMemo(
    () =>
      join?.provider === "hosted"
        ? {
            domain: join.domain,
            roomName: join.roomName,
            jwt: join.jwt,
            displayName: join.displayName,
            title: `Entretien · ${join.jobTitle}`,
          }
        : null,
    [join],
  );

  useEffect(() => {
    if (!room) return;
    let cancelled = false;
    setJoin(null);
    setError(null);
    fetch(`${config.apiUrl}/public/interviews/visio/${encodeURIComponent(room)}`, {
      credentials: "include",
    })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setError(
            typeof body?.message === "string"
              ? body.message
              : "Cette visio n'est plus disponible.",
          );
          return;
        }
        setJoin(body as InterviewJoin);
      })
      .catch(() => {
        if (!cancelled) {
          setError("La visio n'a pas pu être chargée. Vérifiez votre connexion.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [room, attempt]);

  const backButton = (
    <Button variant="outline" className="rounded-full" onClick={back}>
      Retour à l'entretien
    </Button>
  );

  if (isLoading) return <Skeleton className="h-dvh w-full rounded-none" />;

  if (!interview) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="Entretien introuvable"
        text={
          loadError instanceof Error && loadError.message
            ? loadError.message
            : "Cet entretien n'existe plus ou ne vous concerne pas."
        }
        action={
          <Button variant="outline" className="rounded-full" onClick={() => navigate(-1)}>
            Retour
          </Button>
        }
      />
    );
  }

  if (interview.status === "CANCELLED" || interview.status === "DECLINED") {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title={interview.status === "CANCELLED" ? "Entretien annulé" : "Entretien décliné"}
        text="Il n'y a pas de visio pour cet entretien."
        action={backButton}
      />
    );
  }

  // Not one of our rooms: the business gave another service's link.
  if (!room) {
    return (
      <VisioNotice
        icon={<Video className="size-6" />}
        title={interview.jobTitle}
        text={
          interview.location
            ? "Le recruteur a choisi un autre service de visio : elle s'ouvre à part."
            : "Le recruteur n'a pas encore donné de lien de visio."
        }
        action={
          <div className="flex flex-col items-center gap-2">
            {interview.location && (
              <Button asChild className="rounded-full">
                <a href={interview.location} target="_blank" rel="noopener noreferrer">
                  Ouvrir la visio <ExternalLink className="ml-1.5 size-3.5" />
                </a>
              </Button>
            )}
            {backButton}
          </div>
        }
      />
    );
  }

  if (error) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="Visio indisponible"
        text={error}
        action={backButton}
      />
    );
  }
  if (!join) return <Skeleton className="h-dvh w-full rounded-none" />;

  if (join.endedAt) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="L'entretien est terminé"
        text={`${join.businessName} a mis fin à la visio.`}
        action={backButton}
      />
    );
  }

  if (join.provider === "waiting") {
    return (
      <VisioNotice
        icon={<CalendarClock className="size-6" />}
        title={`Entretien · ${join.jobTitle}`}
        text={`L'entretien est prévu ${when(join.startsAt)}. La salle ouvre ${when(join.opensAt)} : revenez ici à ce moment-là.`}
        action={
          <div className="flex flex-col items-center gap-2">
            <Button className="rounded-full" onClick={() => setAttempt((n) => n + 1)}>
              Réessayer
            </Button>
            {backButton}
          </div>
        }
      />
    );
  }

  if (join.provider === "jitsi") {
    return (
      <VisioNotice
        icon={<Video className="size-6" />}
        title={`Entretien · ${join.jobTitle}`}
        text="La visio s'ouvre dans un nouvel onglet."
        action={
          <div className="flex flex-col items-center gap-2">
            <Button
              className="rounded-full"
              onClick={() => window.open(join.url, "_blank", "noopener")}
            >
              Rejoindre la visio
            </Button>
            {backButton}
          </div>
        }
      />
    );
  }

  if (left) {
    return (
      <VisioNotice
        icon={<VideoOff className="size-6" />}
        title="Vous avez quitté l'entretien"
        text={`${join.businessName} · ${join.jobTitle}`}
        action={
          <div className="flex flex-col items-center gap-2">
            <Button className="rounded-full" onClick={() => setLeft(false)}>
              Revenir dans l'entretien
            </Button>
            <Button variant="outline" className="rounded-full" onClick={back}>
              Retour aux détails
            </Button>
          </div>
        }
      />
    );
  }

  if (!hosted) return null;
  return (
    <main className="fixed inset-0 bg-neutral-950">
      <JitsiCall join={hosted} onLeave={onLeave} />
    </main>
  );
}
