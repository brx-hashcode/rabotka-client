import { lazy, Suspense, useState } from "react";
import { Link, useLocation } from "react-router";
import { useProfileMe } from "@/hooks/use-profile-me";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { tapFeedback } from "@/lib/haptics";
import { getTabsForProfileType } from "../config/tabs";
import { activeTab } from "../config/active-tab";
import { useUnreadDiscussionsCount } from "@/hooks/use-discussions";
import { useSwitchAccount } from "@/hooks/use-switch-account";
import { subscribeAccountEpoch } from "@/lib/account-switch";
import { badgeText } from "@/features/notifications/read-state";

/**
 * The tab screen the person was last on. Module state rather than React
 * state: the bar remounts with each screen's AppShell, and this has to
 * outlive that. A reload forgets it, and the prefixes take over.
 */
// Loaded when a double tap first opens it: the sheet library is not needed
// for the bar to show.
const AddAccountDrawer = lazy(() =>
  import("@/features/profile/components/add-account-drawer").then((m) => ({
    default: m.AddAccountDrawer,
  })),
);

let lastTab: string | null = null;
// Another account, other tabs: the remembered one no longer applies.
subscribeAccountEpoch(() => {
  lastTab = null;
});

/**
 * Double tap on Profil switches to the person's other account (worker ⇄
 * employer on the same number), as on Instagram; with no other account yet,
 * it offers to add one. Module state for the same reason as `lastTab`: the
 * first tap opens Profil, which remounts the bar.
 */
const DOUBLE_TAP_MS = 350;
let lastProfileTap = 0;

export function BottomNav() {
  const { data: profile } = useProfileMe();
  const tabs = getTabsForProfileType(profile?.profileType);
  const { pathname } = useLocation();
  if (tabs.some((t) => t.to === pathname)) lastTab = pathname;
  const current = activeTab(pathname, tabs, lastTab)?.to ?? null;
  // Messages are where an engagement gets settled; the bell alone did not say
  // one was waiting. Same "9+" cap as the bell.
  const unreadMessages = useUnreadDiscussionsCount();
  const switchAccount = useSwitchAccount();
  const otherAccount = profile?.linkedAccounts?.[0];
  const addableType = profile?.canAddAccountType ?? null;
  const [offerAdd, setOfferAdd] = useState(false);

  const onProfileTap = (event: React.MouseEvent) => {
    const now = Date.now();
    const second = now - lastProfileTap < DOUBLE_TAP_MS;
    lastProfileTap = second ? 0 : now;
    if (!second || switchAccount.isPending) return;
    if (otherAccount) {
      event.preventDefault();
      switchAccount.mutate(otherAccount.id);
    } else if (addableType) {
      event.preventDefault();
      setOfferAdd(true);
    }
  };

  const initials =
    `${profile?.firstName?.[0] ?? ""}${profile?.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <nav
      aria-label="Navigation principale"
      // Part of AppShell's column, under the scrolling <main> — not fixed —
      // so it never moves while the page scrolls. The safe-area inset alone is
      // 0 on most Android phones and in the browser, which left the labels
      // flush against the bottom edge; adding a little to it rather than
      // max()-ing lifts the bar everywhere while still clearing an iPhone home
      // indicator. Kept small: on top of the inset, a full rem read as a gap.
      className="z-50 w-full shrink-0 border-t border-border bg-background pb-[calc(env(safe-area-inset-bottom)+0.25rem)]"
    >
      <ul className="flex items-stretch">
        {tabs.map(({ to, label, icon: Icon }) => {
          const isProfile = to === "/profile";
          const isActive = current === to;
          const badge = to === "/discussions" ? badgeText(unreadMessages) : null;
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                // Lit by `activeTab`, not NavLink's exact match, so a detail
                // screen keeps the tab it belongs to (see active-tab.ts).
                aria-current={isActive ? "page" : undefined}
                // Fired on every tap, including one on the already-active tab:
                // a real button clicks whether or not it changes anything, and
                // swallowing the feedback there would read as the tap having
                // missed. No-ops on iOS and on desktop — see `haptics.ts`.
                onClick={(event) => {
                  tapFeedback();
                  if (isProfile) onProfileTap(event);
                }}
                title={
                  isProfile && otherAccount
                    ? "Touchez deux fois pour changer de compte"
                    : isProfile && addableType
                      ? "Touchez deux fois pour ajouter un compte"
                      : undefined
                }
                className={cn(
                  // No double-tap zoom on the tab a double tap means something on.
                  isProfile && "touch-manipulation",
                  "flex flex-col items-center justify-center gap-1 py-2",
                  // `transition`, not `transition-transform` alongside
                  // `transition-colors`: both set the same CSS property, so
                  // tailwind-merge keeps only the last and the dip would snap
                  // instead of animating. The shorthand covers colour and
                  // transform together.
                  //
                  // `active:` is the touch-DOWN state, so the press happens
                  // under the thumb rather than once the route has changed.
                  // Feedback that arrives after the thing it confirms is not
                  // feedback.
                  "transition duration-100 active:scale-90",
                  // Vestibular safety. The colour still changes, so nothing
                  // here is carried by motion alone.
                  "motion-reduce:transition-none motion-reduce:active:scale-100",
                  isActive
                    ? "text-whatsapp"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isProfile ? (
                  <>
                    {switchAccount.isPending ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Avatar
                        className={cn(
                          "h-5 w-5",
                          isActive && "ring-2 ring-whatsapp ring-offset-1",
                        )}
                      >
                        {profile?.avatarUrl && (
                          <AvatarImage
                            src={profile.avatarUrl}
                            alt={label}
                            className="object-cover"
                          />
                        )}
                        <AvatarFallback className="bg-muted text-[9px] font-medium text-muted-foreground">
                          {initials || <User className="h-3 w-3" />}
                        </AvatarFallback>
                      </Avatar>
                    )}
                    <span className="text-[11px] font-medium leading-none">
                      {label}
                    </span>
                  </>
                ) : (
                  <>
                    {/* Phosphor duotone, filled on the tab one is on: the
                        weight carries « you are here » along with the colour.
                        Set here rather than per icon in `tabs.tsx`, so the
                        bar cannot drift out of step with itself. 22px: its
                        glyphs sit smaller in their box than lucide's. */}
                    <span className="relative">
                      <Icon
                        weight={isActive ? "fill" : "duotone"}
                        className="h-[22px] w-[22px] shrink-0"
                      />
                      {badge && (
                        <span
                          aria-hidden
                          className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground ring-2 ring-background"
                        >
                          {badge}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] font-medium leading-none">
                      {label}
                      {badge && (
                        <span className="sr-only">
                          {` (${unreadMessages} non lu${unreadMessages > 1 ? "s" : ""})`}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {offerAdd && (
        <Suspense fallback={null}>
          <AddAccountDrawer
            type={addableType}
            open={offerAdd}
            onOpenChange={setOfferAdd}
          />
        </Suspense>
      )}
    </nav>
  );
}
