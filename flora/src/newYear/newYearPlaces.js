import placesData from "./newYearPlaces.json";
import { hasCelebratedNewYear, hasNewYearFrontPassedLongitude } from "./newYearTime";

/** Стабильный множитель размера иконки города в диапазоне 0.9…1.1. */
export function treeIconScaleForPlace(name) {
  let hash = 2166136261;
  const text = String(name ?? "");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return 0.9 + ((hash >>> 0) / 4294967295) * 0.2;
}

export function makePlacesFeatureCollection(date, { colorByFront = false } = {}) {
  const shownPlaces = placesData.places;

  return {
    type: "FeatureCollection",
    features: shownPlaces.map((place, index) => ({
      type: "Feature",
      // Mapbox отдаёт в queryRenderedFeatures только числовой id.
      id: index,
      properties: {
        // В тестовом режиме ёлка зажигается, как только граница проходит её долготу.
        // В обычном — только в местную полночь.
        afterNewYear: colorByFront
          ? hasNewYearFrontPassedLongitude(date, place.coordinates[0])
          : hasCelebratedNewYear(date, place.timeZone),
        regionalCenter: place.regionalCenter,
        small: !place.regionalCenter,
        iconScale: treeIconScaleForPlace(place.name)
      },
      geometry: {
        type: "Point",
        coordinates: place.coordinates
      }
    }))
  };
}
