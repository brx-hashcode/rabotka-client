import type { ProfileMeResponse } from "@/lib/api/profile-controller";

/** Whether the profile shows a switcher at all: a linked account, or one to add. */
export function hasAccountSwitch(profile: ProfileMeResponse): boolean {
  return (profile.linkedAccounts?.length ?? 0) > 0 || !!profile.canAddAccountType;
}
