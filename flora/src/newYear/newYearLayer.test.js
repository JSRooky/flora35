import {
  describePlaceNewYear,
  formatPlaceLocalTime,
  getEveningTwilightLongitude,
  getMeanCivilTwilightLongitudeSpan,
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  getNewYearRealtimeTestDate,
  hasCelebratedNewYear,
  isNewYearLayerActive,
  isNewYearPlaceOnNightSide,
  NEW_YEAR_PREVIEW_DURATION_MS,
  shouldRefreshNewYearLayer
} from "./newYearTime";
import placesData from "./newYearPlaces.json";
import { russianPlaceName } from "./newYearPlaceNames";
import {
  filterPlacesForMapView,
  makePlacesFeatureCollection,
  treeIconScaleForPlace
} from "./newYearPlaces";
import { getNightMapClipPath, getNightMapMaskImage, getTwilightBlurPx } from "./newYearMapSplit";

describe("New Year map layer schedule", () => {
  test("moves the real-time boundary once a minute and keeps preview updates every second", () => {
    expect(
      shouldRefreshNewYearLayer({
        previewMode: false,
        frontIsMoving: true,
        minuteChanged: false,
        secondChanged: true,
        visibilityChanged: false
      })
    ).toBe(false);
    expect(
      shouldRefreshNewYearLayer({
        previewMode: false,
        frontIsMoving: true,
        minuteChanged: true,
        secondChanged: true,
        visibilityChanged: false
      })
    ).toBe(true);
    expect(
      shouldRefreshNewYearLayer({
        previewMode: true,
        frontIsMoving: true,
        minuteChanged: false,
        secondChanged: true,
        visibilityChanged: false
      })
    ).toBe(true);
  });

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

  test("marks a city night-side after the twilight line passes its longitude", () => {
    const overRussia = new Date("2026-12-31T10:00:00Z");
    const afterRussia = new Date("2026-12-31T22:30:00Z");
    const front = getNewYearFrontLongitude(overRussia);

    expect(front).not.toBeNull();
    expect(isNewYearPlaceOnNightSide(overRussia, front + 2)).toBe(true);
    expect(isNewYearPlaceOnNightSide(overRussia, front - 2)).toBe(false);
    expect(getNewYearFrontLongitude(afterRussia)).toBeNull();
    expect(isNewYearPlaceOnNightSide(afterRussia, 20.5)).toBe(true);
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

  test("maps an ordinary day onto 31 December and keeps the real clock speed", () => {
    const realNow = new Date("2026-12-22T14:38:00.250Z");
    const later = new Date("2026-12-22T14:40:00.250Z");
    const testNow = getNewYearRealtimeTestDate(realNow);
    const testLater = getNewYearRealtimeTestDate(later);

    expect(testNow.toISOString()).toBe("2026-12-31T14:38:00.250Z");
    expect(testLater.getTime() - testNow.getTime()).toBe(later.getTime() - realNow.getTime());
    expect(isNewYearLayerActive(testNow)).toBe(true);
    expect(formatPlaceLocalTime(testNow, "Europe/Moscow")).toBe("17:38");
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

  test("keeps regional trees and only nearby small trees in the current view", () => {
    const places = makePlacesFeatureCollection(new Date("2026-12-31T12:00:00Z"));
    const far = filterPlacesForMapView(places, {
      zoom: 3,
      bounds: { west: 20, south: 40, east: 180, north: 82 },
      minZoom: 5
    });
    const close = filterPlacesForMapView(places, {
      zoom: 6,
      bounds: { west: 37, south: 55, east: 38, north: 56 },
      minZoom: 5
    });

    expect(far.features.every((feature) => feature.properties.small === false)).toBe(true);
    expect(far.features).toHaveLength(89);
    expect(close.features.some((feature) => feature.properties.small)).toBe(true);
    expect(close.features.length).toBeLessThan(places.features.length);
    expect(
      close.features
        .filter((feature) => feature.properties.small)
        .every((feature) => {
          const [longitude, latitude] = feature.geometry.coordinates;
          return longitude >= 36.88 && longitude <= 38.12 && latitude >= 54.88 && latitude <= 56.12;
        })
    ).toBe(true);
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

  test("averages civil twilight width across latitudes and feathers the night mask", () => {
    const date = new Date("2026-12-31T10:00:00Z");
    const span = getMeanCivilTwilightLongitudeSpan(date);
    const map = {
      getContainer: () => ({ getBoundingClientRect: () => ({ width: 1000, height: 800 }) }),
      getCenter: () => ({ lng: 50, lat: 60 }),
      project: (coordinate) => {
        const [longitude, latitude] = Array.isArray(coordinate)
          ? coordinate
          : [coordinate.lng, coordinate.lat];
        return { x: longitude * 10, y: 800 - latitude * 4 };
      }
    };

    expect(span).toBeGreaterThan(5);
    expect(span).toBeLessThan(15);
    expect(getTwilightBlurPx(map, 50, span)).toBeCloseTo(span * 10, 5);

    const mask = decodeURIComponent(getNightMapMaskImage(map, 50, span * 10));
    expect(mask).toContain("feGaussianBlur");
    expect(mask).toContain(`stdDeviation="${((span * 10) / 2).toFixed(2)}"`);
  });

  test("shows local time and a countdown until midnight in that city", () => {
    const moscowEvening = new Date("2026-12-31T18:00:00Z");
    const moscowCountdown = describePlaceNewYear(moscowEvening, "Europe/Moscow");

    expect(formatPlaceLocalTime(moscowEvening, "Europe/Moscow")).toBe("21:00");
    expect(moscowCountdown.arrived).toBe(false);
    expect(moscowCountdown.remaining).toBe("3 часа");
    expect(describePlaceNewYear(new Date("2026-12-31T19:00:00Z"), "Europe/Moscow").remaining).toBe("2 часа");
    expect(describePlaceNewYear(new Date("2026-12-31T10:00:00Z"), "Europe/Moscow").remaining).toBe("11 часов");
    expect(describePlaceNewYear(new Date("2026-12-31T19:59:00Z"), "Europe/Moscow").remaining).toBe(
      "1 час 1 минута"
    );
    expect(describePlaceNewYear(new Date("2026-12-31T20:38:00Z"), "Europe/Moscow").remaining).toBe("22 минуты");
    expect(describePlaceNewYear(new Date("2026-12-31T20:39:00Z"), "Europe/Moscow").remaining).toBe("21 минута");
    expect(describePlaceNewYear(new Date("2026-12-31T20:55:00Z"), "Europe/Moscow").remaining).toBe("5 минут");
    expect(describePlaceNewYear(new Date("2026-12-31T20:59:30Z"), "Europe/Moscow").remaining).toBe(
      "меньше минуты"
    );

    const arrived = describePlaceNewYear(new Date("2026-12-31T21:00:00Z"), "Europe/Moscow");
    expect(arrived.arrived).toBe(true);
    expect(arrived.localTime).toBe("00:00");

    const kamchatka = describePlaceNewYear(new Date("2026-12-31T11:00:00Z"), "Asia/Kamchatka");
    expect(kamchatka.localTime).toBe("23:00");
    expect(kamchatka.remaining).toBe("1 час");
    expect(describePlaceNewYear(new Date("2026-12-31T12:00:00Z"), "Asia/Kamchatka").arrived).toBe(true);
  });

  test("shows every settlement name in Russian", () => {
    const translated = placesData.places.map((place) => russianPlaceName(place.name));
    const stillLatin = placesData.places
      .filter((place) => !/[А-Яа-яЁё]/.test(russianPlaceName(place.name)))
      .map((place) => place.name);

    expect(stillLatin).toEqual([]);
    expect(russianPlaceName("Moscow")).toBe("Москва");
    expect(russianPlaceName("Saint Petersburg")).toBe("Санкт-Петербург");
    expect(russianPlaceName("Геническ")).toBe("Геническ");
    expect(translated.every((name) => /[А-Яа-яЁё]/.test(name))).toBe(true);
  });
});
