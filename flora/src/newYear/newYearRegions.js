import russiaRegions from "../geo/russiaRegions.json";
import placesData from "./newYearPlaces.json";
import { hasCelebratedNewYear } from "./newYearTime";

/** Коды контуров Highcharts, которые расходятся с HASC в regionTimeZones. */
const REGION_TIME_ZONE_CODE_ALIASES = {
  NA: "RU.MV",
  "RU.IK": "RU.IR",
  "RU.KQ": "RU.KA",
  "RU.ZB": "RU.CT"
};

export function timeZoneForRegionCode(code) {
  const mapped = REGION_TIME_ZONE_CODE_ALIASES[code] || code;
  return placesData.regionTimeZones[mapped] || null;
}

export function makeRegionsFeatureCollection(date) {
  return {
    type: "FeatureCollection",
    features: russiaRegions.features.map((feature, index) => {
      const mapCode = feature.properties?.["postal-code"] || "";
      const timeZone = timeZoneForRegionCode(mapCode);
      return {
        type: "Feature",
        id: index,
        properties: {
          name: feature.properties?.name || "",
          regionCode: mapCode,
          afterNewYear: Boolean(timeZone && hasCelebratedNewYear(date, timeZone))
        },
        geometry: feature.geometry
      };
    })
  };
}

export function regionsCelebrationSignature(collection) {
  return (collection?.features ?? [])
    .map((feature) => (feature.properties?.afterNewYear ? "1" : "0"))
    .join("");
}

export const REGION_CELEBRATION_FADE_MS = 1400;

export function regionCelebrationOpacity(startedAt, now, durationMs = REGION_CELEBRATION_FADE_MS) {
  if (!Number.isFinite(startedAt) || !Number.isFinite(now) || durationMs <= 0) {
    return 0;
  }
  const progress = Math.min(1, Math.max(0, (now - startedAt) / durationMs));
  return 1 - (1 - progress) * (1 - progress);
}
