import {
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  hasCelebratedNewYear,
  hasNewYearFrontPassedLongitude,
  isNewYearLayerActive,
  NEW_YEAR_PREVIEW_DURATION_MS
} from "./newYearTime";
import { makePlacesFeatureCollection } from "./newYearPlaces";
import { getNightMapClipPath } from "./newYearMapSplit";

describe("New Year map layer schedule", () => {
  test("turns on at 00:01 and turns off at 08:00 Moscow time", () => {
    expect(isNewYearLayerActive(new Date("2026-12-30T21:00:00Z"))).toBe(false);
    expect(isNewYearLayerActive(new Date("2026-12-30T21:01:00Z"))).toBe(true);
    expect(isNewYearLayerActive(new Date("2027-01-01T04:59:00Z"))).toBe(true);
    expect(isNewYearLayerActive(new Date("2027-01-01T05:00:00Z"))).toBe(false);
  });

  test("hasCelebratedNewYear follows each settlement's IANA zone", () => {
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

  test("tree colors follow the divider longitude, not IANA zones", () => {
    const justBeforePetropavlovsk = new Date("2026-12-31T12:25:00Z");
    const justAfterPetropavlovsk = new Date("2026-12-31T12:26:00Z");

    expect(
      hasNewYearFrontPassedLongitude(new Date("2026-12-31T11:59:00Z"), 20)
    ).toBe(false);
    expect(hasNewYearFrontPassedLongitude(justBeforePetropavlovsk, 158.62751)).toBe(false);
    expect(hasNewYearFrontPassedLongitude(justAfterPetropavlovsk, 158.62751)).toBe(true);
    expect(hasNewYearFrontPassedLongitude(justBeforePetropavlovsk, 177.5103)).toBe(true);
    expect(
      hasNewYearFrontPassedLongitude(new Date("2026-12-31T22:00:00Z"), 20)
    ).toBe(true);

    const places = makePlacesFeatureCollection(justAfterPetropavlovsk);
    const petropavlovsk = places.features.find(
      (feature) => feature.geometry.coordinates[0] === 158.62751
    );
    expect(petropavlovsk.properties.afterNewYear).toBe(true);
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

  test("places icons only at regional centers", () => {
    const places = makePlacesFeatureCollection(new Date("2026-12-31T12:00:00Z"));

    expect(places.features).toHaveLength(89);
    expect(places.features.every((feature) => feature.properties.regionalCenter)).toBe(true);
  });

  test("clips Night to the side east of the moving front", () => {
    const map = {
      getContainer: () => ({ getBoundingClientRect: () => ({ width: 100, height: 100 }) }),
      getCenter: () => ({ lng: 50, lat: 50 }),
      project: (coordinate) => {
        const [longitude, latitude] = Array.isArray(coordinate)
          ? coordinate
          : [coordinate.lng, coordinate.lat];
        return { x: longitude, y: 100 - latitude };
      }
    };

    const clipPath = getNightMapClipPath(map, 50);

    expect(clipPath).toMatch(/^polygon\(/);
    expect(clipPath).toContain("100.000% 0.000%");
    expect(clipPath).toContain("100.000% 100.000%");
  });
});
