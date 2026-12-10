import { useState } from "react";
import { useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Lock, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { refereesContent as content } from "@/content/references/referees";
import { ScreenHeader } from "@/features/employer/components/screen-header";
import { useGoBack } from "@/hooks/use-go-back";
import { isNetworkError, serverMessage } from "@/lib/api/errors";
import {
  addWorkerReferences,
  getWorkerReferences,
  workerReferencesKey,
  type WorkerReferences,
} from "@/lib/api/references-controller";
import { isRabotkaToken } from "@/lib/practical-test";
import { emptyReferee, refereesToSend, type RefereeDraft } from "@/lib/referees";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/**
 * « Références » a business asked of this worker, from the notice or the
 * WhatsApp button: they name the people who can speak about their work, each
 * gets a short questionnaire by e-mail. They see who answered, never what.
 * The signed link is the key; no sign-in is needed.
 */
export default function ReferencesPage() {
  const { token = "" } = useParams<{ token: string }>();
  const valid = isRabotkaToken(token);
  const query = useQuery({
    queryKey: workerReferencesKey(token),
    queryFn: () => getWorkerReferences(token),
    enabled: valid,
    retry: false,
  });
  const goBack = useGoBack("/notifications");
  const view = query.data;

  return (
    <>
      <ScreenHeader title={content.screenTitle} onBack={goBack} />
      <div className="mx-auto w-full space-y-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-2">
        {!valid || (query.isError && !isNetworkError(query.error)) ? (
          <Card>
            <h1 className="text-lg font-semibold">{content.invalidTitle}</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {serverMessage(query.error) ?? content.invalid}
            </p>
          </Card>
        ) : query.isError ? (
          <Card>
            <p className="text-sm leading-relaxed text-muted-foreground">{content.unavailable}</p>
            <Button variant="secondary" className="mt-4 w-full" onClick={() => void query.refetch()}>
              {content.retry}
            </Button>
          </Card>
        ) : !view ? (
          <Card className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {content.loading}
          </Card>
        ) : (
          <>
            <Header view={view} />
            <Card className="space-y-2">
              <h1 className="text-xl font-semibold leading-tight">{content.title(view.business.name)}</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {view.room > 0
                  ? content.body(view.room)
                  : view.open
                    ? content.allNamed(view.business.name)
                    : content.closed}
              </p>
            </Card>
            {view.references.length > 0 && <Named view={view} />}
            {view.room > 0 && <AddForm token={token} view={view} />}
          </>
        )}
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          {content.private}
        </p>
      </div>
    </>
  );
}

function Card({ className, children }: Readonly<{ className?: string; children: React.ReactNode }>) {
  return <section className={cn("rounded-2xl bg-card p-5 shadow-soft", className)}>{children}</section>;
}

function Header({ view }: Readonly<{ view: WorkerReferences }>) {
  return (
    <Card className="flex items-center gap-3">
      <Avatar className="size-11 shrink-0 rounded-xl">
        {view.business.logoUrl && <AvatarImage src={view.business.logoUrl} alt="" className="object-contain" />}
        <AvatarFallback className="rounded-xl bg-lime font-semibold text-lime-foreground">
          {initials(view.business.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{view.business.name}</p>
        <p className="truncate text-xs text-muted-foreground">{view.jobTitle}</p>
      </div>
    </Card>
  );
}

function Named({ view }: Readonly<{ view: WorkerReferences }>) {
  return (
    <Card className="space-y-3">
      <p className="text-sm font-medium">{content.named}</p>
      <ul className="space-y-2">
        {view.references.map((r) => (
          <li key={`${r.name}-${r.relationship}`} className="flex items-start justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{r.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {r.relationship}
                {r.company ? ` · ${r.company}` : ""}
              </span>
            </span>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                r.status === "DONE" ? "bg-primary/15 text-primary" : "bg-card text-muted-foreground",
              )}
            >
              {r.status === "DONE" && <CheckCircle2 className="size-3.5" />}
              {content.state[r.status]}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AddForm({ token, view }: Readonly<{ token: string; view: WorkerReferences }>) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<RefereeDraft[]>([emptyReferee()]);
  const [tried, setTried] = useState(false);
  const send = useMutation({
    mutationFn: (referees: NonNullable<ReturnType<typeof refereesToSend>>) => addWorkerReferences(token, referees),
    onSuccess: (next) => {
      queryClient.setQueryData(workerReferencesKey(token), next);
      setDrafts([emptyReferee()]);
      setTried(false);
      toast.success(content.sent);
    },
  });
  const ready = refereesToSend(drafts);
  const set = (i: number, field: keyof RefereeDraft, value: string) =>
    setDrafts((all) => all.map((d, j) => (j === i ? { ...d, [field]: value } : d)));

  return (
    <Card className="space-y-4">
      {drafts.map((d, i) => (
        <fieldset key={i} className="space-y-2">
          <legend className="flex w-full items-center justify-between pb-1 text-sm font-medium">
            {content.referee(view.references.length + i + 1)}
            {drafts.length > 1 && (
              <button
                type="button"
                aria-label={content.remove}
                onClick={() => setDrafts((all) => all.filter((_, j) => j !== i))}
                className="rounded-full p-1 text-muted-foreground active:bg-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </legend>
          <Input value={d.name} onChange={(e) => set(i, "name", e.target.value)} placeholder={content.name} maxLength={100} autoComplete="off" />
          <Input
            value={d.email}
            onChange={(e) => set(i, "email", e.target.value)}
            placeholder={content.email}
            type="email"
            inputMode="email"
            maxLength={200}
            autoComplete="off"
          />
          <Input value={d.relationship} onChange={(e) => set(i, "relationship", e.target.value)} placeholder={content.relationship} maxLength={100} />
          <Input value={d.company} onChange={(e) => set(i, "company", e.target.value)} placeholder={content.company} maxLength={120} />
        </fieldset>
      ))}
      {drafts.length < view.room && (
        <Button variant="secondary" className="w-full" onClick={() => setDrafts((all) => [...all, emptyReferee()])}>
          <Plus />
          {content.addAnother}
        </Button>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{content.privacy(view.business.name)}</p>
      {tried && !ready && <p className="text-sm text-destructive">{content.incomplete}</p>}
      {send.isError && <p className="text-sm text-destructive">{serverMessage(send.error) ?? content.failed}</p>}
      <Button
        size="lg"
        className="w-full"
        disabled={send.isPending}
        onClick={() => {
          setTried(true);
          if (ready) send.mutate(ready);
        }}
      >
        {send.isPending && <Loader2 className="animate-spin" />}
        {content.send}
      </Button>
    </Card>
  );
}
