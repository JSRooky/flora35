import {
  isNewYearPresentationMode,
  isNewYearPreviewEnabled,
  isNewYearTestEveEnabled,
  shouldUseNewYearPreviewClock
} from "./newYearMode";

const holidayNoonMsk = new Date("2026-12-31T09:00:00Z");
const ordinaryDay = new Date("2026-12-20T09:00:00Z");

describe("New Year presentation mode", () => {
  test("preview flag follows the query string and local env default", () => {
    expect(isNewYearPreviewEnabled("?newYearPreview=1", undefined)).toBe(true);
    expect(isNewYearPreviewEnabled("?newYearPreview=0", "1")).toBe(false);
    expect(isNewYearPreviewEnabled("", "1")).toBe(true);
    expect(isNewYearPreviewEnabled("", undefined)).toBe(false);
  });

  test("explicit newYearMode=1 opens presentation mode on an ordinary day", () => {
    expect(
      isNewYearPresentationMode({
        search: "?newYearMode=1",
        date: ordinaryDay,
        envPreview: undefined
      })
    ).toBe(true);
    expect(
      shouldUseNewYearPreviewClock({
        search: "?newYearMode=1",
        date: ordinaryDay,
        envPreview: undefined
      })
    ).toBe(true);
  });

  test("holiday window hides the working chrome unless the mode is opted out", () => {
    expect(
      isNewYearPresentationMode({
        search: "",
        date: holidayNoonMsk,
        envPreview: undefined
      })
    ).toBe(true);
    expect(
      isNewYearPresentationMode({
        search: "?newYearMode=0",
        date: holidayNoonMsk,
        envPreview: undefined
      })
    ).toBe(false);
    expect(
      shouldUseNewYearPreviewClock({
        search: "?newYearMode=1",
        date: holidayNoonMsk,
        envPreview: undefined
      })
    ).toBe(false);
  });

  test("preview also hides the standard working interface", () => {
    expect(
      isNewYearPresentationMode({
        search: "?newYearPreview=1",
        date: ordinaryDay,
        envPreview: undefined
      })
    ).toBe(true);
    expect(
      isNewYearPresentationMode({
        search: "",
        date: ordinaryDay,
        envPreview: "1"
      })
    ).toBe(true);
    expect(
      isNewYearPresentationMode({
        search: "?newYearPreview=0",
        date: ordinaryDay,
        envPreview: "1"
      })
    ).toBe(false);
    expect(
      isNewYearPresentationMode({
        search: "?newYearPreview=1&newYearMode=0",
        date: ordinaryDay,
        envPreview: undefined
      })
    ).toBe(false);
  });

  test("test eve keeps presentation mode on an ordinary day and uses the real clock", () => {
    expect(isNewYearTestEveEnabled("?newYearEve=1", undefined)).toBe(true);
    expect(isNewYearTestEveEnabled("?newYearEve=0", "1")).toBe(false);
    expect(isNewYearTestEveEnabled("", "1")).toBe(true);
    expect(
      isNewYearPresentationMode({
        search: "",
        date: ordinaryDay,
        envPreview: undefined,
        envTestEve: "1"
      })
    ).toBe(true);
    expect(
      shouldUseNewYearPreviewClock({
        search: "",
        date: ordinaryDay,
        envPreview: undefined,
        envTestEve: "1"
      })
    ).toBe(false);
    expect(
      shouldUseNewYearPreviewClock({
        search: "?newYearMode=1",
        date: ordinaryDay,
        envPreview: undefined,
        envTestEve: "1"
      })
    ).toBe(false);
  });
});
