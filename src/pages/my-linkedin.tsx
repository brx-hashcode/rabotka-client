import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";

import { Seo } from "@/hooks/use-seo";
import { useProfileMe } from "@/hooks/use-profile-me";
import {
  useProfileLinkedin,
  useRemoveProfileLinkedin,
  useSetProfileLinkedin,
} from "@/hooks/use-profile-linkedin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryErrorState } from "@/components/common/query-error-state";
import { LinkedinIcon } from "@/components/icons/linkedin-icon";
import { ScreenHeader } from "@/features/employer";
import { ConfirmDialog } from "@/features/portfolio/components/confirm-dialog";
import { linkedinContent as content } from "@/content/profile/linkedin";

/**
 * « LinkedIn »: the worker pastes their public LinkedIn profile link, and it
 * goes with every application. No LinkedIn sign-in: it would take them out of
 * Rabotka (opened from WhatsApp, there is no popup to stay in).
 */
export default function MyLinkedin() {
  const navigate = useNavigate();
  const { data: profile, isLoading: profileLoading } = useProfileMe();
  const isWorker = profile?.profileType === "WORKER";
  const { data, isLoading, isError, refetch, isRefetching } =
    useProfileLinkedin(isWorker);
  const save = useSetProfileLinkedin();
  const remove = useRemoveProfileLinkedin();
  const [value, setValue] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const current = data?.url ?? null;
  // The field shows what is saved, and follows it when it changes.
  useEffect(() => {
    setValue(current ?? "");
  }, [current]);

  if (!profileLoading && profile && !isWorker) {
    return <Navigate to="/profile" replace />;
  }

  const trimmed = value.trim();
  const dirty = trimmed !== "" && trimmed !== (current ?? "");

  return (
    <div className="flex min-h-full flex-col">
      <Seo title={content.seoTitle} noIndex />
      <ScreenHeader title={content.title} onBack={() => navigate("/profile")} />

      <div className="space-y-4 p-4">
        {isError ? (
          <QueryErrorState
            message={content.loadError}
            onRetry={() => void refetch()}
            isRetrying={isRefetching}
          />
        ) : isLoading || !data ? (
          <Skeleton className="h-56 rounded-xl" />
        ) : (
          <>
            <section className="space-y-4 rounded-xl bg-card p-4 shadow-soft">
              <div className="flex items-start gap-3">
                <LinkedinIcon className="size-11 shrink-0 rounded-md text-[#0A66C2]" />
                <div className="min-w-0 flex-1 space-y-1">
                  {current ? (
                    <>
                      <a
                        href={current}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 font-medium text-[#0A66C2]"
                      >
                        <span className="truncate">{content.open}</span>
                        <ExternalLink className="size-3.5 shrink-0" />
                      </a>
                      <p className="text-sm text-muted-foreground">
                        {content.sent}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-foreground">
                        {content.intro.title}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {content.intro.body}
                      </p>
                    </>
                  )}
                </div>
                {current && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={content.remove}
                    disabled={remove.isPending}
                    onClick={() => setConfirmRemove(true)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>

              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (dirty) save.mutate(trimmed);
                }}
              >
                <Label htmlFor="linkedin-url">{content.field.label}</Label>
                <Input
                  id="linkedin-url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={content.field.placeholder}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={!dirty || save.isPending}
                >
                  {save.isPending && <Loader2 className="size-4 animate-spin" />}
                  {content.save}
                </Button>
              </form>
            </section>

            <section className="space-y-2 rounded-xl bg-card p-4 shadow-soft">
              <p className="font-medium text-foreground">{content.how.title}</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {content.how.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
          </>
        )}

        <ConfirmDialog
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title={content.confirm.title}
          description={content.confirm.body}
          actionLabel={content.confirm.action}
          isPending={remove.isPending}
          onConfirm={() =>
            remove.mutate(undefined, {
              onSuccess: () => setConfirmRemove(false),
            })
          }
        />
      </div>
    </div>
  );
}
