import type { RefereeInput } from "@/lib/api/references-controller";

export type RefereeDraft = { name: string; email: string; relationship: string; company: string };

export const emptyReferee = (): RefereeDraft => ({ name: "", email: "", relationship: "", company: "" });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The referees as sent: trimmed, the empty organisation left out. Null when
 * one of them lacks a name, a valid address or a relationship.
 */
export function refereesToSend(drafts: RefereeDraft[]): RefereeInput[] | null {
  const out = drafts.map((d) => ({
    name: d.name.trim(),
    email: d.email.trim(),
    relationship: d.relationship.trim(),
    ...(d.company.trim() ? { company: d.company.trim() } : {}),
  }));
  return out.length > 0 && out.every((r) => r.name && r.relationship && EMAIL.test(r.email)) ? out : null;
}
