import { describe, expect, it } from "vitest";

import { emptyReferee, refereesToSend } from "@/lib/referees";

const paul = { name: " Paul Okemba ", email: " paul@example.com ", relationship: "Ancien responsable", company: " " };

describe("the referees sent", () => {
  it("are trimmed, without an empty organisation", () => {
    expect(refereesToSend([paul])).toEqual([{ name: "Paul Okemba", email: "paul@example.com", relationship: "Ancien responsable" }]);
    expect(refereesToSend([{ ...paul, company: "Acme" }])?.[0].company).toBe("Acme");
  });

  it("are held back while one is incomplete", () => {
    expect(refereesToSend([paul, emptyReferee()])).toBeNull();
    expect(refereesToSend([{ ...paul, email: "paul@" }])).toBeNull();
    expect(refereesToSend([])).toBeNull();
  });
});
