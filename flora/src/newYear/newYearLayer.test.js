import {
  getEveningTwilightLongitude,
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  hasCelebratedNewYear,
  isNewYearLayerActive,
  NEW_YEAR_PREVIEW_DURATION_MS
} from "./newYearTime";
import placesData from "./newYearPlaces.json";
import { makePlacesFeatureCollection, treeIconScaleForPlace } from "./newYearPlaces";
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

  test("moves the twilight line west and bends it by latitude", () => {
    const atNoon = new Date("2026-12-31T08:00:00Z");
    const anHourLater = new Date("2026-12-31T09:00:00Z");
    const south = getEveningTwilightLongitude(atNoon, 50);
    const north = getEveningTwilightLongitude(atNoon, 70);

    expect(getEveningTwilightLongitude(atNoon, 60) - getEveningTwilightLongitude(anHourLater, 60)).toBeCloseTo(15, 0);
    expect(Math.abs(south - north)).toBeGreaterThan(1);
    expect(getNewYearFrontLongitude(new Date("2026-12-31T02:00:00Z"))).toBeNull();
  });

  test("lights a tree only at local midnight, not when twilight arrives", () => {
    const kamchatkaMidnight = new Date("2026-12-31T12:00:00Z");
    const justBefore = new Date("2026-12-31T11:59:00Z");
    const places = makePlacesFeatureCollection(kamchatkaMidnight);
    const before = makePlacesFeatureCollection(justBefore);
    const petropavlovsk = (collection) =>
      collection.features.find((feature) => feature.geometry.coordinates[0] === 158.62751);
    const moscow = places.features.find(
      (feature) => feature.geometry.coordinates[0] === 37.61781
    );

    expect(petropavlovsk(before).properties.afterNewYear).toBe(false);
    expect(petropavlovsk(places).properties.afterNewYear).toBe(true);
    expect(moscow.properties.afterNewYear).toBe(false);
  });

  test("simulates the full New Year sweep in preview mode", () => {
    const eventYear = getNewYearPreviewEventYear(new Date("2026-12-14T09:00:00Z"));
    const start = getNewYearPreviewDate(eventYear, 0);
    const middle = getNewYearPreviewDate(eventYear, NEW_YEAR_PREVIEW_DURATION_MS / 2);
    const end = getNewYearPreviewDate(eventYear, NEW_YEAR_PREVIEW_DURATION_MS);

    expect(eventYear).toBe(2027);
    expect(start.toISOString()).toBe("2026-12-31T04:00:00.000Z");
    expect(isNewYearLayerActive(start)).toBe(true);
    expect(getNewYearFrontLongitude(middle)).not.toBeNull();
    expect(getNewYearFrontLongitude(end)).toBeNull();
    expect(hasCelebratedNewYear(end, "Europe/Kaliningrad")).toBe(true);
  });

  test("places icons at regional centers and every other settlement", () => {
    const places = makePlacesFeatureCollection(new Date("2026-12-31T12:00:00Z"));
    const centers = places.features.filter((feature) => feature.properties.regionalCenter);
    const towns = places.features.filter((feature) => feature.properties.small);

    expect(centers).toHaveLength(89);
    expect(towns).toHaveLength(placesData.places.filter((place) => !place.regionalCenter).length);
    expect(places.features).toHaveLength(centers.length + towns.length);
    expect(centers.every((feature) => feature.properties.small === false)).toBe(true);
    expect(places.features.every((feature) => {
      const scale = feature.properties.iconScale;
      return scale >= 0.9 && scale <= 1.1;
    })).toBe(true);
    expect(treeIconScaleForPlace("Moscow")).toBe(treeIconScaleForPlace("Moscow"));
    expect(treeIconScaleForPlace("Moscow")).not.toBe(treeIconScaleForPlace("Kazan"));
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
