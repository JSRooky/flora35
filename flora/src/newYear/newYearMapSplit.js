import {
  NEW_YEAR_FRONT_NORTH_LATITUDE,
  NEW_YEAR_FRONT_SOUTH_LATITUDE
} from "./newYearTime";

// Фронт — прямая линия по одной долготе, для clip достаточно южной и северной точки.
const FRONT_SAMPLE_COUNT = 1;
const EMPTY_CLIP_PATH = "polygon(0 0, 0 0, 0 0)";

function isInsideViewport(point, width, height) {
  return point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height;
}

function clipSegmentToViewport(start, end, width, height) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let minimum = 0;
  let maximum = 1;
  const edges = [
    [-deltaX, start.x],
    [deltaX, width - start.x],
    [-deltaY, start.y],
    [deltaY, height - start.y]
  ];

  for (const [direction, distance] of edges) {
    if (direction === 0) {
      if (distance < 0) {
        return null;
      }
      continue;
    }

    const ratio = distance / direction;
    if (direction < 0) {
      minimum = Math.max(minimum, ratio);
    } else {
      maximum = Math.min(maximum, ratio);
    }
    if (minimum > maximum) {
      return null;
    }
  }

  return [
    { x: start.x + minimum * deltaX, y: start.y + minimum * deltaY },
    { x: start.x + maximum * deltaX, y: start.y + maximum * deltaY }
  ];
}

function pointsAreEqual(left, right) {
  return Math.abs(left.x - right.x) < 0.01 && Math.abs(left.y - right.y) < 0.01;
}

function extendRayToViewport(point, direction, width, height) {
  const intersections = [];
  if (direction.x !== 0) {
    [0, width].forEach((x) => {
      const distance = (x - point.x) / direction.x;
      const y = point.y + distance * direction.y;
      if (distance >= 0 && y >= 0 && y <= height) {
        intersections.push({ distance, point: { x, y } });
      }
    });
  }
  if (direction.y !== 0) {
    [0, height].forEach((y) => {
      const distance = (y - point.y) / direction.y;
      const x = point.x + distance * direction.x;
      if (distance >= 0 && x >= 0 && x <= width) {
        intersections.push({ distance, point: { x, y } });
      }
    });
  }

  intersections.sort((left, right) => left.distance - right.distance);
  return intersections[0]?.point ?? point;
}

function getPerimeterPosition(point, width, height) {
  const distances = [
    { edge: "top", distance: Math.abs(point.y) },
    { edge: "right", distance: Math.abs(point.x - width) },
    { edge: "bottom", distance: Math.abs(point.y - height) },
    { edge: "left", distance: Math.abs(point.x) }
  ];
  const edge = distances.sort((left, right) => left.distance - right.distance)[0].edge;

  if (edge === "top") {
    return Math.max(0, Math.min(width, point.x));
  }
  if (edge === "right") {
    return width + Math.max(0, Math.min(height, point.y));
  }
  if (edge === "bottom") {
    return width + height + width - Math.max(0, Math.min(width, point.x));
  }
  return 2 * width + height + height - Math.max(0, Math.min(height, point.y));
}

function getPerimeterPoint(position, width, height) {
  const perimeter = 2 * (width + height);
  const normalized = ((position % perimeter) + perimeter) % perimeter;
  if (normalized <= width) {
    return { x: normalized, y: 0 };
  }
  if (normalized <= width + height) {
    return { x: width, y: normalized - width };
  }
  if (normalized <= 2 * width + height) {
    return { x: 2 * width + height - normalized, y: height };
  }
  return { x: 0, y: perimeter - normalized };
}

function getViewportArc(from, to, clockwise, width, height) {
  const perimeter = 2 * (width + height);
  let fromPosition = getPerimeterPosition(from, width, height);
  let toPosition = getPerimeterPosition(to, width, height);

  if (clockwise) {
    while (toPosition <= fromPosition) {
      toPosition += perimeter;
    }
  } else {
    while (toPosition >= fromPosition) {
      toPosition -= perimeter;
    }
  }

  const cornerPositions = [width, width + height, 2 * width + height, perimeter];
  const corners = [];
  for (let cycle = -1; cycle <= 2; cycle += 1) {
    cornerPositions.forEach((corner) => {
      const position = corner + cycle * perimeter;
      const isBetween = clockwise
        ? position > fromPosition && position < toPosition
        : position < fromPosition && position > toPosition;
      if (isBetween) {
        corners.push(position);
      }
    });
  }
  corners.sort((left, right) => (clockwise ? left - right : right - left));

  return [
    ...corners.map((position) => getPerimeterPoint(position, width, height)),
    getPerimeterPoint(toPosition, width, height)
  ];
}

function containsPoint(polygon, point) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const currentPoint = polygon[index];
    const previousPoint = polygon[previous];
    const crosses =
      (currentPoint.y > point.y) !== (previousPoint.y > point.y) &&
      point.x <
        ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) /
          (previousPoint.y - currentPoint.y) +
          currentPoint.x;
    if (crosses) {
      inside = !inside;
    }
  }
  return inside;
}

function toClipPath(polygon, width, height) {
  const points = polygon.map(
    (point) =>
      `${((Math.max(0, Math.min(width, point.x)) / width) * 100).toFixed(3)}% ${(
        (Math.max(0, Math.min(height, point.y)) / height) *
        100
      ).toFixed(3)}%`
  );
  return `polygon(${points.join(", ")})`;
}

function frontSamples(front) {
  if (typeof front === "number") {
    return Array.from({ length: FRONT_SAMPLE_COUNT + 1 }, (_, index) => ({
      longitude: front,
      latitude:
        NEW_YEAR_FRONT_SOUTH_LATITUDE +
        ((NEW_YEAR_FRONT_NORTH_LATITUDE - NEW_YEAR_FRONT_SOUTH_LATITUDE) * index) /
          FRONT_SAMPLE_COUNT
    }));
  }
  return front;
}

function mapViewportSize(map) {
  const canvas = map.getCanvas?.();
  if (canvas?.clientWidth && canvas?.clientHeight) {
    return { width: canvas.clientWidth, height: canvas.clientHeight };
  }
  return map.getContainer().getBoundingClientRect();
}

function nightPolygon(map, front) {
  const samples = frontSamples(front);
  const { width, height } = mapViewportSize(map);
  if (width <= 0 || height <= 0 || samples.length < 2) {
    return { kind: "empty", width, height };
  }

  const frontLongitude = samples[Math.floor(samples.length / 2)].longitude;
  const projectedFront = samples.map((sample) => {
    const point = map.project([sample.longitude, sample.latitude]);
    return { x: point.x, y: point.y };
  });
  const visibleFront = [];

  for (let index = 0; index < projectedFront.length - 1; index += 1) {
    const clipped = clipSegmentToViewport(
      projectedFront[index],
      projectedFront[index + 1],
      width,
      height
    );
    if (!clipped) {
      continue;
    }

    if (visibleFront.length === 0 || !pointsAreEqual(visibleFront[visibleFront.length - 1], clipped[0])) {
      visibleFront.push(clipped[0]);
    }
    visibleFront.push(clipped[1]);
  }

  if (visibleFront.length < 2) {
    return {
      kind: map.getCenter().lng >= frontLongitude ? "full" : "empty",
      width,
      height
    };
  }

  if (isInsideViewport(projectedFront[0], width, height)) {
    const first = projectedFront[0];
    const next = projectedFront[1];
    const extended = extendRayToViewport(
      first,
      { x: first.x - next.x, y: first.y - next.y },
      width,
      height
    );
    if (!pointsAreEqual(extended, first) && pointsAreEqual(visibleFront[0], first)) {
      visibleFront.unshift(extended);
    }
  }

  const lastIndex = projectedFront.length - 1;
  if (isInsideViewport(projectedFront[lastIndex], width, height)) {
    const last = projectedFront[lastIndex];
    const previous = projectedFront[lastIndex - 1];
    const extended = extendRayToViewport(
      last,
      { x: last.x - previous.x, y: last.y - previous.y },
      width,
      height
    );
    if (
      !pointsAreEqual(extended, last) &&
      pointsAreEqual(visibleFront[visibleFront.length - 1], last)
    ) {
      visibleFront.push(extended);
    }
  }

  const start = visibleFront[0];
  const end = visibleFront[visibleFront.length - 1];
  const easternReference = map.project([Math.min(frontLongitude + 2, 179), 61]);
  const reference = { x: easternReference.x, y: easternReference.y };
  const clockwisePolygon = [
    ...visibleFront,
    ...getViewportArc(end, start, true, width, height)
  ];
  const counterclockwisePolygon = [
    ...visibleFront,
    ...getViewportArc(end, start, false, width, height)
  ];

  if (containsPoint(clockwisePolygon, reference)) {
    return { kind: "polygon", polygon: clockwisePolygon, width, height };
  }
  if (containsPoint(counterclockwisePolygon, reference)) {
    return { kind: "polygon", polygon: counterclockwisePolygon, width, height };
  }

  const center = map.project(map.getCenter());
  const centerIsNight = map.getCenter().lng >= frontLongitude;
  const centerPolygon = containsPoint(clockwisePolygon, center)
    ? clockwisePolygon
    : counterclockwisePolygon;
  const nightPolygon = centerIsNight
    ? centerPolygon
    : centerPolygon === clockwisePolygon
      ? counterclockwisePolygon
      : clockwisePolygon;
  return { kind: "polygon", polygon: nightPolygon, width, height };
}

/** Clip-path ночной карты: ночь лежит восточнее фронта. */
export function getNightMapClipPath(map, front) {
  const region = nightPolygon(map, front);
  if (region.kind === "full") {
    return "inset(0)";
  }
  if (region.kind === "empty") {
    return EMPTY_CLIP_PATH;
  }
  return toClipPath(region.polygon, region.width, region.height);
}

/** Ширина сумеречной полосы на экране: градусы долготы, переведённые в пиксели. */
export function getTwilightBlurPx(map, frontLongitude, longitudeSpan) {
  if (!(longitudeSpan > 0) || frontLongitude == null) {
    return 0;
  }

  const start = map.project([frontLongitude, 60]);
  const end = map.project([frontLongitude + longitudeSpan, 60]);
  const width = Math.abs(end.x - start.x);
  const viewport = mapViewportSize(map);
  const cap = Math.max(viewport.width, viewport.height) * 0.28;
  return Math.min(width, cap);
}

/** Мягкая маска ночной карты: белое — ночь, край размыт на ширину сумерек. */
export function getNightMapMaskImage(map, front, blurPx) {
  const region = nightPolygon(map, front);
  if (region.kind === "full") {
    return "full";
  }
  if (region.kind === "empty") {
    return "empty";
  }

  const blur = Math.max(1, blurPx / 2);
  const points = region.polygon
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${region.width}" height="${region.height}"><defs><filter id="feather" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${blur.toFixed(2)}"/></filter></defs><polygon points="${points}" fill="white" filter="url(#feather)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
