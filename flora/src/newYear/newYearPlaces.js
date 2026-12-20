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

function readBound(bounds, getter, key) {
  if (!bounds) {
    return null;
  }
  if (typeof bounds[getter] === "function") {
    return bounds[getter]();
  }
  return bounds[key];
}

function coordinateInPaddedBounds(coordinates, bounds, padRatio) {
  if (!bounds) {
    return false;
  }
  const west = readBound(bounds, "getWest", "west");
  const east = readBound(bounds, "getEast", "east");
  const south = readBound(bounds, "getSouth", "south");
  const north = readBound(bounds, "getNorth", "north");
  if (![west, east, south, north].every(Number.isFinite)) {
    return false;
  }

  const [longitude, latitude] = coordinates;
  const padLng = Math.abs(east - west) * padRatio;
  const padLat = Math.abs(north - south) * padRatio;
  if (latitude < south - padLat || latitude > north + padLat) {
    return false;
  }
  if (east >= west) {
    return longitude >= west - padLng && longitude <= east + padLng;
  }
  return longitude >= west - padLng || longitude <= east + padLng;
}

/** Областные центры всегда; младшие ёлки — с нужного зума и рядом с кадром. */
export function filterPlacesForMapView(
  collection,
  { zoom = 0, bounds = null, minZoom = 5, padRatio = 0.12 } = {}
) {
  const showSmall = zoom >= minZoom;
  return {
    type: "FeatureCollection",
    features: (collection?.features ?? []).filter((feature) => {
      if (!feature.properties?.small) {
        return true;
      }
      return showSmall && coordinateInPaddedBounds(feature.geometry?.coordinates, bounds, padRatio);
    })
  };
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
