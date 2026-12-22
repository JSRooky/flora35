import {
  configureNewYearClock,
  getNewYearClockDate,
  getNewYearClockSpeed,
  isNewYearClockAccelerated,
  NEW_YEAR_DAY_MS,
  setNewYearTimeScale
} from "./newYearClock";

describe("New Year test clock", () => {
  test("starts on 31 December and keeps real time until a faster scale is chosen", () => {
    const start = Date.parse("2026-12-22T14:38:00.000Z");
    configureNewYearClock({ testEve: true, now: start });

    expect(getNewYearClockDate(start).toISOString()).toBe("2026-12-31T14:38:00.000Z");
    expect(getNewYearClockDate(start + 2000).toISOString()).toBe("2026-12-31T14:38:02.000Z");
    expect(getNewYearClockSpeed()).toBe(1);
    expect(isNewYearClockAccelerated()).toBe(false);
  });

  test("makes a map day last the chosen number of minutes without jumping the current time", () => {
    const start = Date.parse("2026-12-22T14:38:00.000Z");
    configureNewYearClock({ testEve: true, now: start });
    const before = getNewYearClockDate(start + 1000);

    setNewYearTimeScale("20", start + 1000);
    expect(getNewYearClockDate(start + 1000).getTime()).toBe(before.getTime());
    expect(getNewYearClockSpeed()).toBe(NEW_YEAR_DAY_MS / (20 * 60 * 1000));
    expect(getNewYearClockDate(start + 1000 + 20 * 60 * 1000).getTime() - before.getTime()).toBe(
      NEW_YEAR_DAY_MS
    );

    setNewYearTimeScale("2", start + 2000);
    const acceleratedFrom = getNewYearClockDate(start + 2000);
    expect(getNewYearClockDate(start + 2000 + 2 * 60 * 1000).getTime() - acceleratedFrom.getTime()).toBe(
      NEW_YEAR_DAY_MS
    );
  });
});
