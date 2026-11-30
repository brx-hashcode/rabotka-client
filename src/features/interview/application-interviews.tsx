import { Link } from "react-router";
import { CalendarDays, ChevronRight, Video } from "lucide-react";

import { useApplicationInterviews } from "@/hooks/use-interviews";
import type { WorkerInterview } from "@/lib/api/interview-controller";

const STATUS: Record<WorkerInterview["status"], string> = {
  PENDING: "Réponse attendue",
  CONFIRMED: "Confirmé",
  DECLINED: "Décliné",
  RESCHEDULE_REQUESTED: "Autre moment demandé",
  CANCELLED: "Annulé",
};

const shortWhen = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * The interviews the business proposed for this application, at the top of
 * its screen: each opens the interview screen (details, answer, the call).
 * Nothing when there is none.
 */
export function ApplicationInterviews({
  applicationId,
}: Readonly<{ applicationId: string | undefined }>) {
  const { data: interviews } = useApplicationInterviews(applicationId);
  if (!interviews?.length) return null;

  return (
    <div className="space-y-2">
      {interviews.map((i) => {
        const pending = i.status === "PENDING" && !i.past;
        const Icon = i.mode === "VIDEO" ? Video : CalendarDays;
        return (
          <Link
            key={i.id}
            to={`/entretiens/${i.id}`}
            className={
              "flex items-center gap-3 rounded-xl p-4 shadow-soft active:opacity-80 " +
              (pending ? "bg-lime text-lime-foreground" : "bg-card")
            }
          >
            <span
              className={
                "flex size-10 shrink-0 items-center justify-center rounded-full " +
                (pending ? "bg-lime-foreground/10" : "bg-muted")
              }
            >
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {pending
                  ? "Entretien proposé"
                  : // A past one that was never settled is just past now.
                    `Entretien · ${i.past && i.status !== "CANCELLED" && i.status !== "CONFIRMED" ? "Passé" : STATUS[i.status]}`}
              </span>
              <span className="block truncate text-xs opacity-80">
                {i.options.length > 0
                  ? `${i.options.length} créneaux au choix`
                  : shortWhen(i.startsAt)}
                {pending ? " · répondez ici" : ""}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 opacity-60" />
          </Link>
        );
      })}
    </div>
  );
}
