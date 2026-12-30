import placesData from "./newYearPlaces.json";
import russiaRegions from "../geo/russiaRegions.json";
import {
  makeRegionsFeatureCollection,
  REGION_CELEBRATION_FADE_MS,
  regionCelebrationOpacity,
  regionsCelebrationSignature,
  timeZoneForRegionCode
} from "./newYearRegions";

describe("New Year region fills", () => {
  test("maps Highcharts region codes onto known time zones", () => {
    expect(timeZoneForRegionCode("RU.IK")).toBe("Asia/Irkutsk");
    expect(timeZoneForRegionCode("RU.KQ")).toBe("Asia/Kamchatka");
    expect(timeZoneForRegionCode("RU.ZB")).toBe("Asia/Chita");
    expect(timeZoneForRegionCode("NA")).toBe("Europe/Moscow");
    expect(timeZoneForRegionCode("RU.MS")).toBe("Europe/Moscow");
  });

  test("every contour on the New Year map has a time zone", () => {
    const missing = russiaRegions.features
      .map((feature) => feature.properties["postal-code"])
      .filter((code) => !timeZoneForRegionCode(code));

    expect(missing).toEqual([]);
    expect(Object.keys(placesData.regionTimeZones).length).toBeGreaterThan(80);
  });

  test("marks a region only after local midnight", () => {
    const beforeKamchatka = makeRegionsFeatureCollection(new Date("2026-12-31T11:59:00Z"));
    const afterKamchatka = makeRegionsFeatureCollection(new Date("2026-12-31T12:00:00Z"));
    const afterMoscow = makeRegionsFeatureCollection(new Date("2026-12-31T21:00:00Z"));
    const byCode = (collection, code) =>
      collection.features.find((feature) => feature.properties.regionCode === code);

    expect(byCode(beforeKamchatka, "RU.KQ").properties.afterNewYear).toBe(false);
    expect(byCode(afterKamchatka, "RU.KQ").properties.afterNewYear).toBe(true);
    expect(byCode(afterKamchatka, "RU.MS").properties.afterNewYear).toBe(false);
    expect(byCode(afterKamchatka, "NA").properties.afterNewYear).toBe(false);
    expect(byCode(afterMoscow, "NA").properties.afterNewYear).toBe(true);
    expect(byCode(afterMoscow, "RU.KN").properties.afterNewYear).toBe(false);
  });

  test("celebration signature changes when a region lights up", () => {
    const before = makeRegionsFeatureCollection(new Date("2026-12-31T11:59:00Z"));
    const after = makeRegionsFeatureCollection(new Date("2026-12-31T12:00:00Z"));

    expect(regionsCelebrationSignature(before)).not.toBe(regionsCelebrationSignature(after));
    expect(regionsCelebrationSignature(after)).toContain("1");
  });

  test("celebration opacity eases in from empty to full", () => {
    expect(regionCelebrationOpacity(1000, 1000)).toBe(0);
    expect(regionCelebrationOpacity(1000, 1000 + REGION_CELEBRATION_FADE_MS / 2)).toBeGreaterThan(0.5);
    expect(regionCelebrationOpacity(1000, 1000 + REGION_CELEBRATION_FADE_MS)).toBe(1);
    expect(regionCelebrationOpacity(1000, 1000 + REGION_CELEBRATION_FADE_MS + 200)).toBe(1);
  });
});
