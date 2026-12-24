import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "../lib/mobile-money";

/** A mobile-money network to pick, as both pay pages show it. */
export function OperatorCard({
  label,
  selected,
  logo,
  onClick,
}: Readonly<{
  label: string;
  selected: boolean;
  /** Absent for a network we have no logo for: its initials stand in. */
  logo?: string;
  onClick: () => void;
}>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        // Matches the method tiles in PaymentMethodChooser: elevated card, a
        // single-pixel accent border when active, and a check badge. Was
        // `border-2` plus a `ring-2` halo with no shadow, which made the two
        // operator cards the only outlined boxes in the payment flow — and the
        // unselected `border-border` read as a washed-out disabled state.
        "flex flex-col gap-2 rounded-xl border p-3.5 text-left transition-colors",
        selected
          ? "border-whatsapp bg-whatsapp-light shadow-soft"
          : "border-transparent bg-card shadow-soft",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        {logo ? (
          <img
            src={logo}
            alt=""
            className="h-9 w-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground"
          >
            {initials(label)}
          </span>
        )}
        <span
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
            selected ? "bg-whatsapp text-primary-foreground" : "bg-muted",
          )}
        >
          {selected && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </div>
      <p className="text-sm font-semibold leading-tight text-foreground">
        {label}
      </p>
    </button>
  );
}
