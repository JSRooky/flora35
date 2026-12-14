import placesData from "./newYearPlaces.json";
import { hasNewYearFrontPassedLongitude } from "./newYearTime";

export function makePlacesFeatureCollection(date) {
  const regionalCenters = placesData.places.filter((place) => place.regionalCenter);

  return {
    type: "FeatureCollection",
    features: regionalCenters.map((place, index) => ({
      type: "Feature",
      // Mapbox отдаёт в queryRenderedFeatures только числовой id.
      id: index,
      properties: {
        afterNewYear: hasNewYearFrontPassedLongitude(date, place.coordinates[0]),
        regionalCenter: place.regionalCenter
      },
      geometry: {
        type: "Point",
        coordinates: place.coordinates
      }
    }))
  };
}
