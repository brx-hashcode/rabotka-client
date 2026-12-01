import { useNavigate } from "react-router";
import {
  ArrowLeftRight,
  BriefcaseBusiness,
  ChevronRight,
  HardHat,
  Loader2,
  Plus,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSwitchAccount } from "@/hooks/use-switch-account";
import { hasAccountSwitch } from "../account-switch-state";
import type {
  AccountType,
  LinkedAccount,
  ProfileMeResponse,
} from "@/lib/api/profile-controller";

const LABEL: Record<AccountType, string> = {
  WORKER: "Travailleur",
  EMPLOYER: "Employeur",
};
const ICON = { WORKER: HardHat, EMPLOYER: BriefcaseBusiness } as const;

const ADD_HINT: Record<AccountType, string> = {
  EMPLOYER: "Publiez des offres avec le même numéro",
  WORKER: "Postulez à des missions avec le même numéro",
};

/**
 * Which account this is, under the name: the two accounts share a name and a
 * photo can match, so the type is what tells them apart.
 */
export function AccountTypeTag({ profile }: Readonly<{ profile: ProfileMeResponse }>) {
  const type = profile.profileType as AccountType;
  const Icon = ICON[type];
  return (
    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-xs font-semibold text-lime-foreground">
      <Icon className="size-3.5" />
      {LABEL[type]}
    </span>
  );
}

/**
 * Worker ⇄ employer on the same WhatsApp number, the way Facebook's menu does
 * it: inside the identity card, under the account in use, the other one, one
 * tap away. With at most two accounts there is nothing to list in a sheet.
 * When the other does not exist yet, the row adds it instead.
 *
 * A sign-in always opens the first account created; this is where the other
 * one is. Renders nothing for a business, or a person who may not add one.
 */
export function AccountSwitch({ profile }: Readonly<{ profile: ProfileMeResponse }>) {
  const navigate = useNavigate();
  const switchAccount = useSwitchAccount();
  if (!hasAccountSwitch(profile)) return null;

  const other = profile.linkedAccounts?.[0];
  const toAdd = profile.canAddAccountType ?? null;

  return (
    <div className="mt-4 border-t border-border/60 pt-3">
      {other ? (
        <button
          type="button"
          disabled={switchAccount.isPending}
          onClick={() => switchAccount.mutate(other.id)}
          aria-label={`Passer au compte ${LABEL[other.profileType]}`}
          className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-muted disabled:opacity-100"
        >
          <AccountAvatar account={other} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground">
              {fullName(other)}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              Compte {LABEL[other.profileType]} · {stateLabel(other)}
            </span>
          </span>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
            {switchAccount.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowLeftRight className="size-4" />
            )}
          </span>
        </button>
      ) : toAdd ? (
        <button
          type="button"
          onClick={() => navigate(`/profile/ajouter-compte?type=${toAdd}`)}
          className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-muted"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
            <Plus className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">
              Ajouter un compte {LABEL[toAdd]}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {ADD_HINT[toAdd]}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : null}
    </div>
  );
}

function AccountAvatar({ account }: Readonly<{ account: LinkedAccount }>) {
  const Icon = ICON[account.profileType];
  return (
    <span className="relative shrink-0">
      <Avatar className="size-10">
        {account.avatarUrl && (
          <AvatarImage
            src={account.avatarUrl}
            alt={fullName(account)}
            className="object-cover"
          />
        )}
        <AvatarFallback className="bg-lime text-sm font-semibold text-lime-foreground">
          {initials(account)}
        </AvatarFallback>
      </Avatar>
      {/* Same person, same name: the type on the photo tells them apart. */}
      <span className="absolute -bottom-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full bg-card text-foreground ring-2 ring-card">
        <Icon className="size-3" />
      </span>
    </span>
  );
}

function fullName(a: LinkedAccount): string {
  return `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim() || LABEL[a.profileType];
}

function initials(a: LinkedAccount): string {
  return `${a.firstName?.[0] ?? ""}${a.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

function stateLabel(a: LinkedAccount): string {
  if (a.status === "BANNED") return "Banni";
  if (a.status === "SUSPENDED") return "Suspendu";
  return a.verificationStatus === "VERIFIED" ? "Vérifié" : "Vérification en attente";
}
