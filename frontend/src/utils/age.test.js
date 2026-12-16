import { describe, expect, it } from "vitest";
import { ageFrom } from "./age";

describe("ageFrom", () => {
  const today = new Date(2026, 11, 16); // 16 December 2026

  it("counts whole years, turning over on the birthday", () => {
    expect(ageFrom("2013-12-16", today)).toBe(13);
    expect(ageFrom("2013-12-17", today)).toBe(12);
    expect(ageFrom("1990-01-01", today)).toBe(36);
  });

  it("rejects dates that are malformed, impossible or in the future", () => {
    for (const bad of ["", "2013-02-30", "12/16/2013", "2030-01-01", undefined]) {
      expect(ageFrom(bad, today)).toBeNull();
    }
  });
});
