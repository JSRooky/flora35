import {
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  hasCelebratedNewYear,
  isNewYearLayerActive,
  NEW_YEAR_PREVIEW_DURATION_MS
} from "./newYearTime";

describe("New Year map layer schedule", () => {
  test("turns on at 00:01 and turns off at 08:00 Moscow time", () => {
    expect(isNewYearLayerActive(new Date("2026-12-30T21:00:00Z"))).toBe(false);
    expect(isNewYearLayerActive(new Date("2026-12-30T21:01:00Z"))).toBe(true);
    expect(isNewYearLayerActive(new Date("2027-01-01T04:59:00Z"))).toBe(true);
    expect(isNewYearLayerActive(new Date("2027-01-01T05:00:00Z"))).toBe(false);
  });

  test("uses each settlement's local time to switch its tree", () => {
    const atKamchatkaMidnight = new Date("2026-12-31T12:00:00Z");

    expect(hasCelebratedNewYear(atKamchatkaMidnight, "Asia/Kamchatka")).toBe(true);
    expect(hasCelebratedNewYear(atKamchatkaMidnight, "Europe/Moscow")).toBe(false);
    expect(hasCelebratedNewYear(new Date("2026-12-31T22:00:00Z"), "Europe/Kaliningrad")).toBe(true);
  });

  test("moves the divider west as the Russian time zones reach midnight", () => {
    expect(getNewYearFrontLongitude(new Date("2026-12-31T11:59:00Z"))).toBeNull();
    expect(getNewYearFrontLongitude(new Date("2026-12-31T12:00:00Z"))).toBe(169);
    expect(getNewYearFrontLongitude(new Date("2026-12-31T12:30:00Z"))).toBe(157);
    expect(getNewYearFrontLongitude(new Date("2026-12-31T22:00:00Z"))).toBeNull();
  });

  test("simulates the full New Year sweep in preview mode", () => {
    const eventYear = getNewYearPreviewEventYear(new Date("2026-12-14T09:00:00Z"));
    const start = getNewYearPreviewDate(eventYear, 0);
    const middle = getNewYearPreviewDate(eventYear, NEW_YEAR_PREVIEW_DURATION_MS / 2);
    const end = getNewYearPreviewDate(eventYear, NEW_YEAR_PREVIEW_DURATION_MS);

    expect(eventYear).toBe(2027);
    expect(start.toISOString()).toBe("2026-12-31T11:59:00.000Z");
    expect(isNewYearLayerActive(start)).toBe(true);
    expect(getNewYearFrontLongitude(middle)).not.toBeNull();
    expect(getNewYearFrontLongitude(end)).toBeNull();
    expect(hasCelebratedNewYear(end, "Europe/Kaliningrad")).toBe(true);
  });
});
