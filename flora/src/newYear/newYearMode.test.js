import { isNewYearPresentationMode } from "./newYearMode";

describe("New Year presentation mode", () => {
  test("turns on with the holiday window and stays off on an ordinary day", () => {
    expect(isNewYearPresentationMode(new Date("2026-12-20T09:00:00Z"))).toBe(false);
    expect(isNewYearPresentationMode(new Date("2026-12-30T21:00:00Z"))).toBe(false);
    expect(isNewYearPresentationMode(new Date("2026-12-30T21:01:00Z"))).toBe(true);
    expect(isNewYearPresentationMode(new Date("2026-12-31T09:00:00Z"))).toBe(true);
    expect(isNewYearPresentationMode(new Date("2027-01-01T04:59:00Z"))).toBe(true);
    expect(isNewYearPresentationMode(new Date("2027-01-01T05:00:00Z"))).toBe(false);
  });
});
