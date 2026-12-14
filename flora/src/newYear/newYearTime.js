const MOSCOW_TIME_ZONE = "Europe/Moscow";
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const FRONT_START_OFFSET_HOURS = 12;
const FRONT_END_OFFSET_HOURS = 2;
export const NEW_YEAR_PREVIEW_DURATION_MS = 5 * 60 * 1000;

/** Широтный отрезок линии фронта (и выборка для clip-path). */
export const NEW_YEAR_FRONT_SOUTH_LATITUDE = 40;
export const NEW_YEAR_FRONT_NORTH_LATITUDE = 83;

/**
 * Западный край прохода по России (меридиан UTC+2 / Калининград).
 * После него night-подложка закрывает всю видимую область.
 */
export const NEW_YEAR_FRONT_WEST_LONGITUDE = 20;

// Приближённые меридианы между часовыми поясами России.
// Цвет ёлок и night-split идут по долготе этой линии, а не по IANA-зоне города:
// так иконка меняется синхронно с визуальным фронтом на карте.
const FRONT_LONGITUDES_BY_UTC_OFFSET = [
  { offset: 12, longitude: 169 },
  { offset: 11, longitude: 145 },
  { offset: 10, longitude: 132 },
  { offset: 9, longitude: 121 },
  { offset: 8, longitude: 110 },
  { offset: 7, longitude: 95 },
  { offset: 6, longitude: 75 },
  { offset: 5, longitude: 60 },
  { offset: 4, longitude: 48 },
  { offset: 3, longitude: 28 },
  { offset: 2, longitude: NEW_YEAR_FRONT_WEST_LONGITUDE }
];

const dateFormatters = new Map();

function getZonedDateParts(date, timeZone) {
  let formatter = dateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23"
    });
    dateFormatters.set(timeZone, formatter);
  }

  return Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );
}

function getNewYearEventYear(date) {
  const moscowDate = getZonedDateParts(date, MOSCOW_TIME_ZONE);
  return moscowDate.month === 12 ? moscowDate.year + 1 : moscowDate.year;
}

export function getNewYearPreviewEventYear(date) {
  const { year, month, day, hour } = getZonedDateParts(date, MOSCOW_TIME_ZONE);
  return month === 1 && day === 1 && hour < 8 ? year : year + 1;
}

export function getNewYearPreviewDate(eventYear, elapsedMs) {
  const newYearUtc = Date.UTC(eventYear, 0, 1);
  const start = newYearUtc - 12 * HOUR_MS - MINUTE_MS;
  const end = newYearUtc - 2 * HOUR_MS;
  const progress = Math.min(Math.max(elapsedMs / NEW_YEAR_PREVIEW_DURATION_MS, 0), 1);

  return new Date(start + (end - start) * progress);
}

export function isNewYearLayerActive(date) {
  const { month, day, hour, minute } = getZonedDateParts(date, MOSCOW_TIME_ZONE);
  const minuteOfDay = hour * 60 + minute;

  if (month === 12 && day === 31) {
    return minuteOfDay >= 1;
  }

  return month === 1 && day === 1 && minuteOfDay < 8 * 60;
}

export function hasCelebratedNewYear(date, timeZone) {
  const eventYear = getNewYearEventYear(date);
  return getZonedDateParts(date, timeZone).year >= eventYear;
}

function getFrontLongitudeAtTimestamp(timestamp, newYearUtc) {
  for (let index = 0; index < FRONT_LONGITUDES_BY_UTC_OFFSET.length - 1; index += 1) {
    const east = FRONT_LONGITUDES_BY_UTC_OFFSET[index];
    const west = FRONT_LONGITUDES_BY_UTC_OFFSET[index + 1];
    const intervalStart = newYearUtc - east.offset * HOUR_MS;
    const intervalEnd = newYearUtc - west.offset * HOUR_MS;

    if (timestamp >= intervalStart && timestamp < intervalEnd) {
      const progress = (timestamp - intervalStart) / (intervalEnd - intervalStart);
      return east.longitude + (west.longitude - east.longitude) * progress;
    }
  }

  return null;
}

export function getNewYearFrontLongitude(date) {
  const eventYear = getNewYearEventYear(date);
  return getFrontLongitudeAtTimestamp(date.getTime(), Date.UTC(eventYear, 0, 1));
}

export function hasNewYearFrontPassedLongitude(date, longitude) {
  const eventYear = getNewYearEventYear(date);
  const newYearUtc = Date.UTC(eventYear, 0, 1);
  const timestamp = date.getTime();
  const sweepStart = newYearUtc - FRONT_START_OFFSET_HOURS * HOUR_MS;
  const sweepEnd = newYearUtc - FRONT_END_OFFSET_HOURS * HOUR_MS;

  if (timestamp < sweepStart) {
    return false;
  }
  if (timestamp >= sweepEnd) {
    return true;
  }

  const frontLongitude = getFrontLongitudeAtTimestamp(timestamp, newYearUtc);
  return frontLongitude !== null && longitude >= frontLongitude;
}
