import {
  BriefcaseIcon,
  CalendarCheckIcon,
  ChatCircleIcon,
  FileTextIcon,
  HouseIcon,
  UserIcon,
  UsersIcon,
  type Icon,
} from "@phosphor-icons/react";
import type { ProfileMeResponse } from "@/lib/api/profile-controller";
import type { TabMatch } from "./active-tab";

export type NavTab = TabMatch & {
  readonly label: string;
  /** Phosphor: duotone in the bar, filled on the tab one is on (`BottomNav`). */
  readonly icon: Icon;
};

/**
 * Five slots, and they stay five.
 *
 * A sixth entry does not break anything technically — the bar is a flex row
 * with `flex-1` per cell — but at phone width with 11px labels six cells are
 * cramped, and "Candidatures" is already the longest label in either bar. So
 * Discussion REPLACES rather than adds.
 *
 * What it replaced, in each case, moved into the Profile menu rather than
 * disappearing: `/claims` was already a row there, and `/missions` was added to
 * it in the same change. Neither route lost its only way in.
 *
 * ONE SHAPE PER ICON, and that is the rule this set is picked on. At 20px a
 * glyph made of several overlapping parts turns to mush — the first draft used
 * MessagesSquare (two stacked bubbles), Inbox (a tray with slots) and
 * ClipboardList (a board plus ruled lines), and the bar read as busy rather
 * than as five clear targets. Single silhouettes survive the size; detail does
 * not. The weight (duotone, filled when active) is set once in `BottomNav`,
 * not here.
 */
// `match`: the detail screens each tab owns when someone lands on them cold
// (a notification, a shared link). See active-tab.ts.
export const WORKER_TABS: readonly NavTab[] = [
  {
    to: "/home",
    label: "Accueil",
    icon: HouseIcon,
    match: ["/offres", "/recherche-offres", "/favoris"],
  },
  // The applications this worker SENT — one document, not a clipboard.
  { to: "/mes-candidatures", label: "Candidatures", icon: FileTextIcon },
  // Confirmed engagements, so a calendar with a tick rather than a clock: the
  // clock said "time", which is not what a mission is.
  {
    to: "/applications",
    label: "Missions",
    icon: CalendarCheckIcon,
    match: ["/missions"],
  },
  // Réclamations gave up this slot; it lives in the Profile menu, where it
  // already had a row.
  { to: "/discussions", label: "Discussion", icon: ChatCircleIcon },
  {
    to: "/profile",
    label: "Profil",
    icon: UserIcon,
    match: ["/claims", "/portefeuille"],
  },
];

export const EMPLOYER_TABS: readonly NavTab[] = [
  {
    to: "/home",
    label: "Accueil",
    icon: HouseIcon,
    match: ["/recherche", "/recommandations"],
  },
  { to: "/jobs", label: "Mes offres", icon: BriefcaseIcon, match: ["/job-offers"] },
  // What arrives here is PEOPLE, not mail. The tray metaphor was borrowed from
  // email and said nothing about candidates.
  {
    to: "/candidatures",
    label: "Candidatures",
    icon: UsersIcon,
    match: ["/missions"],
  },
  // Missions gave up this slot. Candidatures stays, and the two views are
  // close, so the loss of reach is small — but /missions was NOT in the
  // Profile menu before this change, so a row was added there first.
  { to: "/discussions", label: "Discussion", icon: ChatCircleIcon },
  {
    to: "/profile",
    label: "Profil",
    icon: UserIcon,
    match: ["/claims", "/portefeuille", "/profils-contactes"],
  },
];

export function getTabsForProfileType(
  profileType: ProfileMeResponse["profileType"] | undefined,
): readonly NavTab[] {
  return profileType === "EMPLOYER" ? EMPLOYER_TABS : WORKER_TABS;
}
