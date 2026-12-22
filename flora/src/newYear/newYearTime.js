const MOSCOW_TIME_ZONE = "Europe/Moscow";
const HOUR_MS = 60 * 60 * 1000;
export const NEW_YEAR_PREVIEW_DURATION_MS = 5 * 60 * 1000;
/** Стандартный закат с рефракцией: солнце на −0,83°. */
const SUNSET_ALTITUDE_DEG = -0.833;
/** Конец гражданских сумерек: солнце на −6°. */
const CIVIL_TWILIGHT_ALTITUDE_DEG = -6;
const TWILIGHT_REFERENCE_LATITUDE = 60;

/** Широтный отрезок линии фронта (и выборка для clip-path). */
export const NEW_YEAR_FRONT_SOUTH_LATITUDE = 40;
export const NEW_YEAR_FRONT_NORTH_LATITUDE = 83;

/**
 * Западный край прохода по России (меридиан UTC+2 / Калининград).
 * После него night-подложка закрывает всю видимую область.
 */
export const NEW_YEAR_FRONT_WEST_LONGITUDE = 20;

const dateFormatters = new Map();

function wrapLongitude(longitude) {
  let value = longitude;
  while (value > 180) {
    value -= 360;
  }
  while (value < -180) {
    value += 360;
  }
  return value;
}

function december31DayOfYear(eventYear) {
  const date = new Date(Date.UTC(eventYear - 1, 11, 31));
  const start = Date.UTC(eventYear - 1, 0, 1);
  return Math.floor((date.getTime() - start) / (24 * HOUR_MS)) + 1;
}

/** Склонение Солнца 31 декабря, радианы. */
function december31DeclinationRadians(eventYear) {
  const day = december31DayOfYear(eventYear);
  const gamma = (2 * Math.PI * (day - 1)) / 365;
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  return declination;
}

function equationOfTimeDegrees(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const day = Math.floor((date.getTime() - start) / (24 * HOUR_MS)) + 1;
  const beta = (2 * Math.PI * (day - 1)) / 365;
  const minutes =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(beta) -
      0.032077 * Math.sin(beta) -
      0.014615 * Math.cos(2 * beta) -
      0.040849 * Math.sin(2 * beta));
  return (minutes / 60) * 15;
}

function subsolarLongitude(date) {
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600 +
    date.getUTCMilliseconds() / 3600000;
  return wrapLongitude(15 * (12 - utcHours) - equationOfTimeDegrees(date));
}

function solarEventHourAngleDegrees(latitude, altitudeDeg, declination) {
  const phi = (latitude * Math.PI) / 180;
  const altitude = (altitudeDeg * Math.PI) / 180;
  const cosHourAngle =
    (Math.sin(altitude) - Math.sin(phi) * Math.sin(declination)) /
    (Math.cos(phi) * Math.cos(declination));

  if (cosHourAngle < -1 || cosHourAngle > 1) {
    return null;
  }

  return (Math.acos(cosHourAngle) * 180) / Math.PI;
}

/**
 * Долгота вечернего терминатора (наступление сумерек) на широте latitude.
 * Восточнее этой долготы 31 декабря уже темно.
 */
export function getEveningTwilightLongitude(date, latitude) {
  const eventYear = getNewYearEventYear(date);
  const declination = december31DeclinationRadians(eventYear);
  const hourAngle = solarEventHourAngleDegrees(latitude, SUNSET_ALTITUDE_DEG, declination);

  if (hourAngle == null) {
    const phi = (latitude * Math.PI) / 180;
    const altitude = (SUNSET_ALTITUDE_DEG * Math.PI) / 180;
    const cosHourAngle =
      (Math.sin(altitude) - Math.sin(phi) * Math.sin(declination)) /
      (Math.cos(phi) * Math.cos(declination));
    return cosHourAngle < -1 ? NEW_YEAR_FRONT_WEST_LONGITUDE - 30 : 180;
  }

  return wrapLongitude(subsolarLongitude(date) + hourAngle);
}

/**
 * Средняя ширина гражданских сумерек 31 декабря в градусах долготы.
 * Учитываются широты, где в этот день есть и закат, и конец сумерек.
 */
export function getMeanCivilTwilightLongitudeSpan(date) {
  const declination = december31DeclinationRadians(getNewYearEventYear(date));
  let sum = 0;
  let count = 0;

  for (let latitude = -90; latitude <= 90; latitude += 1) {
    const sunsetHour = solarEventHourAngleDegrees(latitude, SUNSET_ALTITUDE_DEG, declination);
    const civilHour = solarEventHourAngleDegrees(
      latitude,
      CIVIL_TWILIGHT_ALTITUDE_DEG,
      declination
    );
    if (sunsetHour == null || civilHour == null || civilHour <= sunsetHour) {
      continue;
    }
    sum += civilHour - sunsetHour;
    count += 1;
  }

  return count > 0 ? sum / count : 0;
}

export function getTwilightFrontSamples(date) {
  const samples = [];
  for (
    let latitude = NEW_YEAR_FRONT_SOUTH_LATITUDE;
    latitude <= NEW_YEAR_FRONT_NORTH_LATITUDE;
    latitude += 2
  ) {
    samples.push({
      latitude,
      longitude: getEveningTwilightLongitude(date, latitude)
    });
  }
  return samples;
}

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
      second: "numeric",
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
  // От заката на востоке России до полуночи в Калининграде.
  const start = newYearUtc - 20 * HOUR_MS;
  const end = newYearUtc - 2 * HOUR_MS;
  const progress = Math.min(Math.max(elapsedMs / NEW_YEAR_PREVIEW_DURATION_MS, 0), 1);

  return new Date(start + (end - start) * progress);
}

/**
 * Тестовые часы: календарь уже 31 декабря, а время суток и ход минут
 * совпадают с настоящими московскими часами.
 */
export function getNewYearRealtimeTestDate(realDate = new Date()) {
  const parts = getZonedDateParts(realDate, MOSCOW_TIME_ZONE);
  const eventYear = getNewYearPreviewEventYear(realDate);
  const hour = parts.hour === 24 ? 0 : parts.hour;
  const utcMs = zonedWallTimeToUtcMs(
    eventYear - 1,
    12,
    31,
    hour,
    parts.minute,
    parts.second || 0,
    MOSCOW_TIME_ZONE
  );
  return new Date(utcMs + realDate.getMilliseconds());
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

/** Долгота терминатора на 60° с.ш., пока он идёт по России. Иначе null. */
export function getNewYearFrontLongitude(date) {
  const longitude = getEveningTwilightLongitude(date, TWILIGHT_REFERENCE_LATITUDE);
  if (longitude > 178 || longitude < NEW_YEAR_FRONT_WEST_LONGITUDE) {
    return null;
  }
  return longitude;
}

export function hasNewYearFrontPassedLongitude(date, longitude) {
  const front = getEveningTwilightLongitude(date, TWILIGHT_REFERENCE_LATITUDE);
  return longitude >= front;
}

/**
 * В реальном времени граница дня и ночи сдвигается раз в минуту.
 * В ускоренном превью слой обновляется каждую секунду, пока граница едет.
 */
export function shouldRefreshNewYearLayer({
  previewMode,
  frontIsMoving,
  minuteChanged,
  secondChanged,
  visibilityChanged
}) {
  if (visibilityChanged || minuteChanged) {
    return true;
  }
  return Boolean(previewMode && frontIsMoving && secondChanged);
}

/** Точка на ночной стороне карты: восточнее линии сумерек или уже после прохода по России. */
export function isNewYearPlaceOnNightSide(date, longitude) {
  if (getNewYearFrontLongitude(date) != null) {
    return hasNewYearFrontPassedLongitude(date, longitude);
  }
  return hasNewYearFrontPassedLongitude(date, NEW_YEAR_FRONT_WEST_LONGITUDE);
}

function padTime(value) {
  return String(value).padStart(2, "0");
}

function pluralRu(count, one, few, many) {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) {
    return many;
  }
  if (last === 1) {
    return one;
  }
  if (last > 1 && last < 5) {
    return few;
  }
  return many;
}

/** Сдвиг «местная стена как UTC» минус настоящий UTC, в миллисекундах. */
function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getZonedDateParts(date, timeZone);
  const wallAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second || 0
  );
  return wallAsUtc - date.getTime();
}

function zonedWallTimeToUtcMs(year, month, day, hour, minute, second, timeZone) {
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let utcMs = wallAsUtc;
  for (let pass = 0; pass < 2; pass += 1) {
    utcMs = wallAsUtc - getTimeZoneOffsetMs(new Date(utcMs), timeZone);
  }
  return utcMs;
}

function formatRemainingTime(hours, minutes) {
  const parts = [];
  if (hours > 0) {
    parts.push(`${hours} ${pluralRu(hours, "час", "часа", "часов")}`);
  }
  if (minutes > 0 || hours === 0) {
    parts.push(`${minutes} ${pluralRu(minutes, "минута", "минуты", "минут")}`);
  }
  return parts.join(" ");
}

/** Местное время города, часы и минуты. */
export function formatPlaceLocalTime(date, timeZone) {
  const parts = getZonedDateParts(date, timeZone);
  const hour = parts.hour === 24 ? 0 : parts.hour;
  return `${padTime(hour)}:${padTime(parts.minute)}`;
}

/**
 * Местное время и состояние Нового года в часовом поясе города.
 * `remaining` — «N часов M минут» или «меньше минуты», пока полночь не наступила.
 */
export function describePlaceNewYear(date, timeZone) {
  const localTime = formatPlaceLocalTime(date, timeZone);
  if (hasCelebratedNewYear(date, timeZone)) {
    return { arrived: true, localTime, remaining: "" };
  }

  const eventYear = getNewYearEventYear(date);
  const targetMs = zonedWallTimeToUtcMs(eventYear, 1, 1, 0, 0, 0, timeZone);
  const remainingMs = targetMs - date.getTime();
  if (remainingMs <= 0) {
    return { arrived: true, localTime, remaining: "" };
  }

  const totalMinutes = Math.floor(remainingMs / 60000);
  if (totalMinutes <= 0) {
    return { arrived: false, localTime, remaining: "меньше минуты" };
  }

  return {
    arrived: false,
    localTime,
    remaining: formatRemainingTime(Math.floor(totalMinutes / 60), totalMinutes % 60)
  };
}
