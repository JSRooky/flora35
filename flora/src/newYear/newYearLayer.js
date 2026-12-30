import mapboxgl from "mapbox-gl/dist/mapbox-gl-csp";
import {
  getMeanCivilTwilightLongitudeSpan,
  getNewYearFrontLongitude,
  hasNewYearFrontPassedLongitude,
  isNewYearLayerActive,
  isNewYearPlaceOnNightSide,
  shouldRefreshNewYearLayer,
  NEW_YEAR_FRONT_NORTH_LATITUDE,
  NEW_YEAR_FRONT_SOUTH_LATITUDE,
  NEW_YEAR_FRONT_WEST_LONGITUDE
} from "./newYearTime";
import { filterPlacesForMapView, makePlacesFeatureCollection } from "./newYearPlaces";
import { getNightMapClipPath, getNightMapMaskImage, getTwilightBlurPx } from "./newYearMapSplit";
import {
  makeRegionsFeatureCollection,
  regionCelebrationOpacity,
  regionsCelebrationSignature
} from "./newYearRegions";
import placesData from "./newYearPlaces.json";
import { createSpeciesPanel, createTreeBalloonContent } from "./newYearTreeCard";
import { russianPlaceName } from "./newYearPlaceNames";
import {
  FIREWORKS_SHOW_MS,
  cityFireworksScreenRect,
  screenRectsOverlap,
  cardFireworksOptions,
  createFireworksShow,
  fireworksIntensityAt,
  pauseFireworksShow,
  resumeFireworksShow,
  unlockNewYearAudio
} from "./newYearFireworks";
import { createNewYearPlayer } from "./newYearPlayer";
import { fetchNewYearAsset, resolveNewYearMediaUrl } from "./newYearPreload";
import { resolveNewYearCursor } from "./newYearCursors";
import {
  applyNewYearMobileDataset,
  isNewYearMobileDevice,
  mobileTreeFocusPoint,
  mobileTreeFocusZoom,
  mobileTreePanDelta
} from "./newYearMobile";

const PLACES_SOURCE_ID = "new-year-places";
const REGIONS_SOURCE_ID = "new-year-regions";
const REGIONS_WASH_LAYER_ID = "new-year-regions-wash";
const REGIONS_FILL_LAYER_ID = "new-year-regions-fill";
const SNOWFLAKE_IMAGE_ID = "new-year-snowflakes";
const SNOWFLAKE_IMAGE_PIXEL_RATIO = 8;
const FRONT_SOURCE_ID = "new-year-front";
const FRONT_LAYER_ID = "new-year-front-line";
const TREE_LAYER_ID = "new-year-trees";
const SMALL_TREE_LAYER_ID = "new-year-trees-small";
const SMALL_TREE_MIN_ZOOM = 5;
// Кадр младшей ёлки обрезан с 512 до 370, поэтому масштаб ещё уменьшен:
// иначе рисунок заполняет иконку плотнее, чем у главной, и ёлки кажутся одного размера.
const TREE_COLOR_IMAGE_ID = "new-year-tree-color";
const TREE_GRAY_IMAGE_ID = "new-year-tree-gray";
const SMALL_TREE_COLOR_IMAGE_ID = "small-ny-tree-color";
const SMALL_TREE_GRAY_IMAGE_ID = "small-ny-tree-gray";
const TREE_BEND_SLICES = 14;
const TREE_SLICE_OVERLAP_PX = 2;
const CHECK_INTERVAL_MS = 1_000;
const NIGHT_STYLE_URL = "mapbox://styles/epoxyde/cmxn93b3u007401pdcb9v7n4y";
const TREE_ICON_SIZE = 0.225;
const TREE_IMAGE_SIZE = 512;
const SMALL_TREE_VIEWBOX = 370;
const SMALL_TREE_SCALE = 0.7 * (SMALL_TREE_VIEWBOX / TREE_IMAGE_SIZE);
const TREE_IMAGE_PIXEL_RATIO = 2;
const TREE_ICON_SIZE_PX = (TREE_IMAGE_SIZE / TREE_IMAGE_PIXEL_RATIO) * TREE_ICON_SIZE;
const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };
const EMPTY_CLIP_PATH = "polygon(0 0, 0 0, 0 0)";
const MERCATOR_PROJECTION = "mercator";
// Ночная карта больше экрана: пока жест — это только сдвиг, её кадр едет CSS-ом,
// а WebGL перерисовывается, когда запас по краям кончился или меняется зум.
const NIGHT_MAP_OVERSCAN_PX = 180;
const NIGHT_MAP_OVERSCAN_LOW_PX = 64;

function isLowPerformanceMode() {
  return document.documentElement?.dataset?.floraPerf === "low";
}

function isNewYearCoverOpen() {
  return document.documentElement?.dataset?.floraNewYearCover === "open";
}

function nightMapOverscanPx() {
  return isLowPerformanceMode() ? NIGHT_MAP_OVERSCAN_LOW_PX : NIGHT_MAP_OVERSCAN_PX;
}

// Жёлтая линия фронта скрыта: границу дня и ночи задаёт clip ночной карты.
function makeFrontFeatureCollection(date) {
  const longitude = getNewYearFrontLongitude(date);
  if (longitude == null) {
    return EMPTY_FEATURE_COLLECTION;
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: [
            [longitude, NEW_YEAR_FRONT_SOUTH_LATITUDE],
            [longitude, NEW_YEAR_FRONT_NORTH_LATITUDE]
          ]
        }
      }
    ]
  };
}

function getTreeImageUrl(afterNewYear, small = false) {
  const publicUrl = process.env.PUBLIC_URL || "";
  const colorVariant = afterNewYear ? "color" : "gray";
  const fileName = small
    ? `small-ny-tree-${colorVariant}.svg`
    : `new-year-tree-${colorVariant}.svg`;
  return resolveNewYearMediaUrl(`${publicUrl}/images/${fileName}`);
}

function regionWashLayerDefinition() {
  return {
    id: REGIONS_WASH_LAYER_ID,
    type: "fill",
    source: REGIONS_SOURCE_ID,
    filter: ["==", ["get", "afterNewYear"], true],
    layout: { visibility: "none" },
    paint: {
      "fill-color": "#dbeafe",
      "fill-opacity": [
        "*",
        0.12,
        ["coalesce", ["feature-state", "celebration"], ["get", "celebration"], 0]
      ]
    }
  };
}

function regionFillLayerDefinition() {
  return {
    id: REGIONS_FILL_LAYER_ID,
    type: "fill",
    source: REGIONS_SOURCE_ID,
    filter: ["==", ["get", "afterNewYear"], true],
    layout: { visibility: "none" },
    paint: {
      "fill-pattern": SNOWFLAKE_IMAGE_ID,
      "fill-opacity": [
        "*",
        0.28,
        ["coalesce", ["feature-state", "celebration"], ["get", "celebration"], 0]
      ]
    }
  };
}

function getSnowflakePatternUrl() {
  return resolveNewYearMediaUrl(`${process.env.PUBLIC_URL || ""}/images/new-year-snowflakes.png`);
}

function loadSnowflakePattern(map) {
  try {
    if (map.hasImage?.(SNOWFLAKE_IMAGE_ID)) {
      return Promise.resolve();
    }
  } catch {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        if (!map.getStyle() || map.hasImage(SNOWFLAKE_IMAGE_ID)) {
          resolve();
          return;
        }
        // 1024 px при большем pixelRatio дают более мелкую плитку: 128 CSS px.
        map.addImage(SNOWFLAKE_IMAGE_ID, image, { pixelRatio: SNOWFLAKE_IMAGE_PIXEL_RATIO });
      } catch {
        // Карта могла уничтожиться, пока узор грузился.
      }
      resolve();
    };
    image.onerror = () => resolve();
    image.src = getSnowflakePatternUrl();
  });
}

function ensureRegionFillLayer(map, data = EMPTY_FEATURE_COLLECTION) {
  if (!map?.getStyle?.()) {
    return Promise.resolve();
  }
  if (!map.getSource(REGIONS_SOURCE_ID)) {
    map.addSource(REGIONS_SOURCE_ID, {
      type: "geojson",
      data
    });
  }
  const beforeId = map.getLayer(TREE_LAYER_ID) ? TREE_LAYER_ID : undefined;
  if (!map.getLayer(REGIONS_WASH_LAYER_ID)) {
    map.addLayer(regionWashLayerDefinition(), beforeId);
  }
  return loadSnowflakePattern(map).then(() => {
    try {
      if (!map.getStyle() || map.getLayer(REGIONS_FILL_LAYER_ID) || !map.hasImage(SNOWFLAKE_IMAGE_ID)) {
        return;
      }
      const layerBeforeId = map.getLayer(TREE_LAYER_ID) ? TREE_LAYER_ID : undefined;
      map.addLayer(regionFillLayerDefinition(), layerBeforeId);
    } catch {
      // Стиль уже снят вместе с картой.
    }
  });
}

function loadTreeImage(map, imageId, url, { rasterizeSvg = false } = {}) {
  try {
    if (map.hasImage?.(imageId)) {
      return Promise.resolve();
    }
  } catch {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        if (!map.getStyle() || map.hasImage(imageId)) {
          resolve();
          return;
        }
        if (rasterizeSvg) {
          const canvas = document.createElement("canvas");
          canvas.width = TREE_IMAGE_SIZE;
          canvas.height = TREE_IMAGE_SIZE;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context.drawImage(image, 0, 0, TREE_IMAGE_SIZE, TREE_IMAGE_SIZE);
          map.addImage(imageId, context.getImageData(0, 0, TREE_IMAGE_SIZE, TREE_IMAGE_SIZE), {
            pixelRatio: TREE_IMAGE_PIXEL_RATIO
          });
        } else {
          map.addImage(imageId, image, {
            pixelRatio: TREE_IMAGE_PIXEL_RATIO
          });
        }
      } catch {
        // Карта могла успеть уничтожиться, пока картинка грузилась.
      }
      resolve();
    };
    image.onerror = () => resolve();
    image.src = url;
  });
}

// Главные ёлки видны всегда, младшие — с зума SMALL_TREE_MIN_ZOOM и на 30% меньше.
function treeLayerDefinition(small = false) {
  return {
    id: small ? SMALL_TREE_LAYER_ID : TREE_LAYER_ID,
    type: "symbol",
    source: PLACES_SOURCE_ID,
    minzoom: small ? SMALL_TREE_MIN_ZOOM : 0,
    filter: small ? ["==", ["get", "small"], true] : ["!=", ["get", "small"], true],
    layout: {
      "icon-image": [
        "case",
        ["get", "small"],
        ["case", ["get", "afterNewYear"], SMALL_TREE_COLOR_IMAGE_ID, SMALL_TREE_GRAY_IMAGE_ID],
        ["case", ["get", "afterNewYear"], TREE_COLOR_IMAGE_ID, TREE_GRAY_IMAGE_ID]
      ],
      "icon-size": [
        "*",
        TREE_ICON_SIZE,
        ["get", "iconScale"],
        ["case", ["get", "small"], SMALL_TREE_SCALE, 1]
      ],
      "icon-anchor": "bottom",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-pitch-alignment": "viewport",
      "icon-rotation-alignment": "viewport",
      visibility: "none"
    },
    paint: {
      "icon-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0, 1],
      "icon-opacity-transition": { duration: 0, delay: 0 }
    }
  };
}

function ensureTreeIcons(map) {
  const loadOptions = { rasterizeSvg: true };
  return Promise.all([
    loadTreeImage(map, TREE_COLOR_IMAGE_ID, getTreeImageUrl(true), loadOptions),
    loadTreeImage(map, TREE_GRAY_IMAGE_ID, getTreeImageUrl(false), loadOptions),
    loadTreeImage(map, SMALL_TREE_COLOR_IMAGE_ID, getTreeImageUrl(true, true), loadOptions),
    loadTreeImage(map, SMALL_TREE_GRAY_IMAGE_ID, getTreeImageUrl(false, true), loadOptions)
  ]).then(() => {
    try {
      if (!map.getStyle() || !map.getSource(PLACES_SOURCE_ID)) {
        return;
      }
      if (!map.getLayer(TREE_LAYER_ID)) {
        map.addLayer(treeLayerDefinition(false));
      }
      if (!map.getLayer(SMALL_TREE_LAYER_ID)) {
        map.addLayer(treeLayerDefinition(true));
      }
    } catch {
      // Источник уже снят вместе со стилем.
    }
  });
}

// Большая ёлка качается полосками: каждая полоска поворачивается чуть сильнее нижней.
function createTreeBend(url, sizePx = TREE_ICON_SIZE_PX) {
  const bend = document.createElement("div");
  bend.className = "new-year-tree-marker__bend";
  bend.style.setProperty("--n", String(TREE_BEND_SLICES));
  bend.style.setProperty("--tree-h", `${sizePx}px`);
  bend.style.setProperty("--slice-overlap", `${TREE_SLICE_OVERLAP_PX}px`);
  bend.style.setProperty("--tree-image", `url("${url}")`);

  let parent = bend;
  for (let index = 0; index < TREE_BEND_SLICES; index += 1) {
    const slice = document.createElement("span");
    slice.className = "new-year-tree-marker__slice";
    slice.style.setProperty("--i", String(index));
    parent.appendChild(slice);
    parent = slice;
  }

  return bend;
}

const colorTreeTemplates = { large: null, small: null };
const colorTreeTemplateRequests = {};

function loadColorTreeTemplate(small = false) {
  const key = small ? "small" : "large";
  if (colorTreeTemplates[key]) {
    return Promise.resolve(colorTreeTemplates[key]);
  }
  if (!colorTreeTemplateRequests[key]) {
    colorTreeTemplateRequests[key] = fetchNewYearAsset(
      `${process.env.PUBLIC_URL || ""}/images/${small ? "small-ny-tree-color.svg" : "new-year-tree-color.svg"}`
    )
      .then((response) => response.text())
      .then((markup) => {
        const documentFragment = new DOMParser().parseFromString(markup, "image/svg+xml");
        const svg = documentFragment.documentElement;
        if (!small) {
          svg.querySelectorAll("circle").forEach((circle, index) => {
            circle.classList.add("new-year-tree-ornament");
            circle.style.setProperty("--ornament-index", String(index));
          });
        }
        colorTreeTemplates[key] = svg;
        return svg;
      })
      .catch(() => null);
  }
  return colorTreeTemplateRequests[key];
}

function readSvgViewBox(svg) {
  const parts = (svg.getAttribute("viewBox") || `0 0 ${TREE_IMAGE_SIZE} ${TREE_IMAGE_SIZE}`)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  return {
    x: parts[0] || 0,
    y: parts[1] || 0,
    width: parts[2] || TREE_IMAGE_SIZE,
    height: parts[3] || TREE_IMAGE_SIZE
  };
}

// Цветная большая ёлка режется из SVG, чтобы шарики могли менять цвет.
function createColorTreeBend(template, sizePx = TREE_ICON_SIZE_PX) {
  const bend = document.createElement("div");
  bend.className = "new-year-tree-marker__bend";
  bend.style.setProperty("--n", String(TREE_BEND_SLICES));
  bend.style.setProperty("--tree-h", `${sizePx}px`);
  bend.style.setProperty("--slice-overlap", `${TREE_SLICE_OVERLAP_PX}px`);

  const box = readSvgViewBox(template);
  const band = box.height / TREE_BEND_SLICES;
  const overlapUser = (TREE_SLICE_OVERLAP_PX * box.height) / sizePx;
  let parent = bend;
  for (let index = 0; index < TREE_BEND_SLICES; index += 1) {
    const slice = document.createElement("span");
    slice.className = "new-year-tree-marker__slice";
    slice.style.setProperty("--i", String(index));

    const svg = template.cloneNode(true);
    svg.removeAttribute("id");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute(
      "viewBox",
      `${box.x} ${box.y + band * (TREE_BEND_SLICES - 1 - index) - overlapUser} ${box.width} ${band + overlapUser}`
    );
    svg.setAttribute("preserveAspectRatio", "none");
    svg.classList.add("new-year-tree-marker__slice-svg");
    slice.appendChild(svg);
    parent.appendChild(slice);
    parent = slice;
  }

  return bend;
}

function createTreeHoverMarker(afterNewYear, iconScale = 1, small = false) {
  const element = document.createElement("div");
  element.className = "new-year-tree-marker";
  element.classList.toggle("new-year-tree-marker--color", afterNewYear);
  element.classList.toggle("new-year-tree-marker--small", small);
  if (Math.random() < 0.5) {
    element.classList.add("new-year-tree-marker--sway-left");
  }

  const sizePx = TREE_ICON_SIZE_PX * iconScale * (small ? SMALL_TREE_SCALE : 1);
  const colorTreeTemplate = small ? colorTreeTemplates.small : colorTreeTemplates.large;
  const anchor = document.createElement("div");
  anchor.className = "new-year-tree-marker__anchor";

  const scaler = document.createElement("div");
  scaler.className = "new-year-tree-marker__scaler";
  scaler.style.setProperty("--tree-size", `${sizePx}px`);

  const url = getTreeImageUrl(afterNewYear, small);
  const image = document.createElement("img");
  image.className = "new-year-tree-marker__image";
  image.alt = "";
  image.draggable = false;
  image.src = url;

  // На слабом ПК оставляем целую картинку: нарезка на полоски и SVG-клоны дороже качания.
  const bend = isLowPerformanceMode()
    ? null
    : !small && afterNewYear && colorTreeTemplate
      ? createColorTreeBend(colorTreeTemplate, sizePx)
      : createTreeBend(url, sizePx);
  if (bend) {
    scaler.append(image, bend);
  } else {
    scaler.append(image);
  }
  anchor.appendChild(scaler);
  element.append(anchor);

  return { element, image, bend, small };
}

function setTreeHoverVariant(hoverMarker, afterNewYear) {
  hoverMarker.element.classList.toggle("new-year-tree-marker--color", afterNewYear);
  const url = getTreeImageUrl(afterNewYear, hoverMarker.small);
  const colorTreeTemplate = hoverMarker.small
    ? colorTreeTemplates.small
    : colorTreeTemplates.large;
  hoverMarker.image.src = url;
  if (hoverMarker.small || !hoverMarker.bend) {
    // Младшую ёлку и режим слабого ПК не режем на SVG-полоски, картинку достаточно заменить.
    hoverMarker.color = afterNewYear;
    return;
  }
  const hasSvgBend = Boolean(hoverMarker.bend.querySelector(".new-year-tree-marker__slice-svg"));
  const sizePx = Number.parseFloat(hoverMarker.bend.style.getPropertyValue("--tree-h")) || TREE_ICON_SIZE_PX;
  if (afterNewYear && colorTreeTemplate && !hasSvgBend) {
    const bend = createColorTreeBend(colorTreeTemplate, sizePx);
    hoverMarker.bend.replaceWith(bend);
    hoverMarker.bend = bend;
  } else if (!afterNewYear && hasSvgBend) {
    const bend = createTreeBend(url, sizePx);
    hoverMarker.bend.replaceWith(bend);
    hoverMarker.bend = bend;
  } else if (!hasSvgBend) {
    hoverMarker.bend.style.setProperty("--tree-image", `url("${url}")`);
  }
  hoverMarker.color = afterNewYear;
}

function createRussiaBounds() {
  // Восточная граница чуть западнее антимеридиана: так fitBounds на mercator
  // стабильнее, чем при lng === 180.
  return [
    [19, 41],
    [179, 82]
  ];
}

function removeLayerIfExists(map, layerId) {
  if (map.getLayer(layerId)) {
    map.removeLayer(layerId);
  }
}

function removeSourceIfExists(map, sourceId) {
  if (map.getSource(sourceId)) {
    map.removeSource(sourceId);
  }
}

export function addNewYearLayer(map, isMapActive = () => true) {
  if (!isMapActive()) {
    return () => {};
  }

  // Ёлки рисуются символьным слоем вместе с кадром карты, а не DOM-маркерами:
  // Marker при движении откладывает сдвиг на следующий кадр и иконки плывут.
  map.addSource(PLACES_SOURCE_ID, {
    type: "geojson",
    data: EMPTY_FEATURE_COLLECTION,
    attribution: "GeoNames.org, CC BY 4.0"
  });
  map.addSource(FRONT_SOURCE_ID, {
    type: "geojson",
    data: EMPTY_FEATURE_COLLECTION
  });
  map.addSource(REGIONS_SOURCE_ID, {
    type: "geojson",
    data: EMPTY_FEATURE_COLLECTION
  });

  map.addLayer({
    id: FRONT_LAYER_ID,
    type: "line",
    source: FRONT_SOURCE_ID,
    paint: {
      "line-color": "#fff4cf",
      "line-width": 2.5,
      "line-opacity": 0.95,
      "line-blur": 0.25
    },
    layout: { visibility: "none" }
  });
  const getCurrentDate = () => new Date();
  const mobileLayout = isNewYearMobileDevice();
  applyNewYearMobileDataset(mobileLayout);
  const newYearPlayer = createNewYearPlayer({
    onUserGesture: unlockNewYearAudio,
    mobile: mobileLayout
  });
  map.getContainer().appendChild(newYearPlayer.element);
  let cachedMapRect = null;
  let cachedPlayerRect = null;
  let lastPlayerNight = null;
  const refreshMapRect = () => {
    cachedMapRect = map.getContainer().getBoundingClientRect();
    cachedPlayerRect = newYearPlayer.element.getBoundingClientRect();
  };
  refreshMapRect();
  const syncNewYearPlayerTheme = () => {
    const playerRect =
      map.isMoving() && cachedPlayerRect
        ? cachedPlayerRect
        : newYearPlayer.element.getBoundingClientRect();
    const mapRect = cachedMapRect || map.getContainer().getBoundingClientRect();
    if (!playerRect.width || !mapRect.width) {
      return;
    }
    const point = map.unproject([
      playerRect.left - mapRect.left + playerRect.width / 2,
      playerRect.top - mapRect.top + playerRect.height / 2
    ]);
    const night = isNewYearPlaceOnNightSide(currentDate, point.lng);
    if (night === lastPlayerNight) {
      return;
    }
    lastPlayerNight = night;
    newYearPlayer.setNight(night);
  };
  document.addEventListener("pointerdown", unlockNewYearAudio, true);
  let currentDate = getCurrentDate();
  let lastUpdateMinute = null;
  let wasVisible = null;
  let originalCamera = null;
  let cameraChangedByUser = false;
  let activeEventCamera = false;
  let nightMap = null;
  let nightMapContainer = null;
  let nightMapShift = null;
  let nightMapReady = false;
  let nightAnchor = null;
  let nightSnapId = 0;
  let nightFramePending = false;
  let currentFrontFeatureCollection = EMPTY_FEATURE_COLLECTION;
  let allPlaces = EMPTY_FEATURE_COLLECTION;
  let currentPlaces = EMPTY_FEATURE_COLLECTION;
  let placesSignature = null;
  let currentRegions = EMPTY_FEATURE_COLLECTION;
  let regionsSignature = null;
  let regionFillVisible = false;
  let regionFadeFrame = 0;
  const regionFadeStartedAt = new Map();
  let lastFrontLongitude = undefined;
  let hoverMoveFrame = 0;
  let pendingHoverEvent = null;
  let treeLayerVisible = false;
  let disposed = false;
  const hoverMarkers = new Map();
  const fireworksTreeCovers = new Map();
  const mobileTreeMarkers = new Map();
  let activeHoverId = null;

  const updateNightMapClip = (date = currentDate) => {
    if (!nightMapContainer) {
      return;
    }

    const frontLongitude = getNewYearFrontLongitude(date);
    const nightCoversAll =
      frontLongitude == null &&
      hasNewYearFrontPassedLongitude(date, NEW_YEAR_FRONT_WEST_LONGITUDE);
    const useSoftEdge = !isLowPerformanceMode() && frontLongitude != null;

    if (useSoftEdge) {
      const blurPx = getTwilightBlurPx(
        map,
        frontLongitude,
        getMeanCivilTwilightLongitudeSpan(date)
      );
      const maskImage = getNightMapMaskImage(map, frontLongitude, blurPx);
      nightMapContainer.style.clipPath = "none";
      nightMapContainer.style.webkitClipPath = "none";
      nightMapContainer.style.maskImage = maskImage === "empty" ? "none" : maskImage;
      nightMapContainer.style.webkitMaskImage = maskImage === "empty" ? "none" : maskImage;
      nightMapContainer.style.maskSize = "100% 100%";
      nightMapContainer.style.webkitMaskSize = "100% 100%";
      nightMapContainer.style.maskRepeat = "no-repeat";
      nightMapContainer.style.webkitMaskRepeat = "no-repeat";
      nightMapContainer.style.visibility =
        maskImage === "empty" || maskImage === "none" ? "hidden" : "";
      if (maskImage === "full") {
        nightMapContainer.style.maskImage = "none";
        nightMapContainer.style.webkitMaskImage = "none";
      }
      return;
    }

    const clipPath = frontLongitude != null
      ? getNightMapClipPath(map, frontLongitude)
      : nightCoversAll
        ? "inset(0)"
        : EMPTY_CLIP_PATH;
    nightMapContainer.style.maskImage = "none";
    nightMapContainer.style.webkitMaskImage = "none";
    nightMapContainer.style.clipPath = clipPath;
    nightMapContainer.style.webkitClipPath = clipPath;
    nightMapContainer.style.visibility = clipPath === EMPTY_CLIP_PATH ? "hidden" : "";
  };

  const nightMapPadding = () => {
    const padding = map.getPadding();
    const overscan = nightMapOverscanPx();
    return {
      top: padding.top + overscan,
      bottom: padding.bottom + overscan,
      left: padding.left + overscan,
      right: padding.right + overscan
    };
  };

  const paddingKey = (padding) =>
    `${padding.top},${padding.bottom},${padding.left},${padding.right}`;

  const rememberNightAnchor = () => {
    const center = map.getCenter();
    const padding = map.getPadding();
    nightAnchor = {
      lng: center.lng,
      lat: center.lat,
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      paddingKey: paddingKey(padding)
    };
  };

  const nightShift = () => {
    const anchor = [nightAnchor.lng, nightAnchor.lat];
    const overscan = nightMapOverscanPx();
    const dayPoint = map.project(anchor);
    const nightPoint = nightMap.project(anchor);
    return {
      x: dayPoint.x - nightPoint.x + overscan,
      y: dayPoint.y - nightPoint.y + overscan
    };
  };

  const panFitsOverscan = (shift) => {
    const overscan = nightMapOverscanPx();
    return Math.abs(shift.x) <= overscan * 0.85 && Math.abs(shift.y) <= overscan * 0.85;
  };

  const cameraChangedBeyondPan = () => {
    if (!nightAnchor) {
      return true;
    }
    return (
      map.getZoom() !== nightAnchor.zoom ||
      map.getBearing() !== nightAnchor.bearing ||
      map.getPitch() !== nightAnchor.pitch ||
      paddingKey(map.getPadding()) !== nightAnchor.paddingKey
    );
  };

  const snapNightMap = () => {
    if (!nightMap || !nightMapShift) {
      return;
    }

    // Сдвиг держим, пока ночная карта не нарисует новую камеру.
    // Иначе кадр на мгновение возвращается на старое место и карта дёргается.
    const snapId = ++nightSnapId;
    nightFramePending = true;
    const finishSnap = () => {
      if (snapId !== nightSnapId || !nightMapShift) {
        return;
      }
      nightFramePending = false;
      nightMapShift.style.transform = "";
      if (!map.isMoving() || !nightAnchor) {
        return;
      }
      const shift = nightShift();
      if (
        panFitsOverscan(shift) &&
        (Math.abs(shift.x) >= 0.5 || Math.abs(shift.y) >= 0.5)
      ) {
        nightMapShift.style.transform = `translate3d(${shift.x}px, ${shift.y}px, 0)`;
      }
    };
    nightMap.once("render", finishSnap);
    const center = map.getCenter();
    nightMap.jumpTo({
      center: [center.lng, center.lat],
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      padding: nightMapPadding()
    });
    rememberNightAnchor();
    nightMap.triggerRepaint();
  };

  const synchronizeNightMap = (forceSnap = false) => {
    if (!nightMap || !nightMapShift) {
      return;
    }
    if (nightMapContainer?.style.visibility === "hidden") {
      updateNightMapClip();
      if (nightMapContainer?.style.visibility === "hidden") {
        return;
      }
    }

    if (nightFramePending) {
      updateNightMapClip();
      return;
    }

    if (!nightMapReady || !nightAnchor || cameraChangedBeyondPan()) {
      snapNightMap();
      updateNightMapClip();
      return;
    }

    const shift = nightShift();
    if (!forceSnap && map.isMoving() && panFitsOverscan(shift)) {
      nightMapShift.style.transform = `translate3d(${shift.x}px, ${shift.y}px, 0)`;
      updateNightMapClip();
      return;
    }

    if (Math.abs(shift.x) < 0.5 && Math.abs(shift.y) < 0.5) {
      nightMapShift.style.transform = "";
      updateNightMapClip();
      return;
    }

    snapNightMap();
    updateNightMapClip();
  };

  const destroyNightMap = () => {
    nightSnapId += 1;
    nightFramePending = false;
    if (nightMap) {
      nightMap.remove();
      nightMap = null;
    }
    nightMapReady = false;
    nightAnchor = null;
    nightMapShift = null;
    nightMapContainer?.remove();
    nightMapContainer = null;
  };

  const createNightMap = () => {
    if (nightMap || isNewYearCoverOpen()) {
      return;
    }

    nightMapContainer = document.createElement("div");
    nightMapContainer.className = "new-year-night-map";
    nightMapContainer.style.position = "absolute";
    nightMapContainer.style.inset = "0";
    nightMapContainer.style.overflow = "hidden";
    nightMapContainer.style.pointerEvents = "none";
    const overscan = nightMapOverscanPx();
    nightMapShift = document.createElement("div");
    nightMapShift.style.position = "absolute";
    nightMapShift.style.left = `${-overscan}px`;
    nightMapShift.style.top = `${-overscan}px`;
    nightMapShift.style.width = `calc(100% + ${overscan * 2}px)`;
    nightMapShift.style.height = `calc(100% + ${overscan * 2}px)`;
    nightMapContainer.appendChild(nightMapShift);
    const canvasContainer = map.getCanvasContainer();
    const firstMarker = canvasContainer.querySelector(".mapboxgl-marker, .new-year-tree-marker");
    canvasContainer.insertBefore(nightMapContainer, firstMarker);
    updateNightMapClip();

    const center = map.getCenter();
    const createdNightMap = new mapboxgl.Map({
      container: nightMapShift,
      style: NIGHT_STYLE_URL,
      center: [center.lng, center.lat],
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      padding: nightMapPadding(),
      projection: MERCATOR_PROJECTION,
      language: "ru",
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      refreshExpiredTiles: false,
      ...(isLowPerformanceMode()
        ? { pixelRatio: 1, maxTileCacheSize: 40 }
        : {
            pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
            maxTileCacheSize: 80
          })
    });
    nightMap = createdNightMap;

    createdNightMap.once("load", () => {
      if (nightMap !== createdNightMap) {
        return;
      }

      createdNightMap.addSource(PLACES_SOURCE_ID, {
        type: "geojson",
        data: currentPlaces
      });
      createdNightMap.addSource(FRONT_SOURCE_ID, {
        type: "geojson",
        data: currentFrontFeatureCollection
      });
      createdNightMap.addLayer({
        id: FRONT_LAYER_ID,
        type: "line",
        source: FRONT_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "line-color": "#fff4cf",
          "line-width": 2.5,
          "line-opacity": 0.95,
          "line-blur": 0.25
        }
      });
      ensureRegionFillLayer(createdNightMap, currentRegions).then(() => {
        if (disposed || nightMap !== createdNightMap) {
          return;
        }
        applyRegionFillVisibility(createdNightMap);
        applyRegionCelebrationStates(createdNightMap);
      });
      ensureTreeIcons(createdNightMap).then(() => {
        if (disposed || nightMap !== createdNightMap) {
          return;
        }
        applyTreeLayerVisibility(createdNightMap);
        hoverMarkers.forEach((_marker, featureId) => {
          setTreeHoverStateOnMap(createdNightMap, featureId, true);
        });
      });
      nightMapReady = true;
      snapNightMap();
      updateNightMapClip();
    });
    synchronizeNightMap(true);
  };

  const placesColorSignature = (collection) =>
    collection.features.map((feature) => (feature.properties.afterNewYear ? "1" : "0")).join("");

  const currentViewSignature = () => {
    const zoom = map.getZoom();
    if (zoom < SMALL_TREE_MIN_ZOOM) {
      return "far";
    }
    const bounds = map.getBounds();
    return [
      zoom.toFixed(2),
      bounds.getWest().toFixed(3),
      bounds.getSouth().toFixed(3),
      bounds.getEast().toFixed(3),
      bounds.getNorth().toFixed(3)
    ].join(":");
  };

  const publishPlaces = () => {
    // Источник перезаписываем, когда сменился цвет ёлок или набор точек в кадре.
    currentPlaces = filterPlacesForMapView(allPlaces, {
      zoom: map.getZoom(),
      bounds: map.getBounds(),
      minZoom: SMALL_TREE_MIN_ZOOM
    });
    const signature = `${placesColorSignature(allPlaces)}|${currentViewSignature()}`;
    if (signature === placesSignature) {
      return;
    }
    placesSignature = signature;
    const placesSource = map.getSource(PLACES_SOURCE_ID);
    if (placesSource) {
      placesSource.setData(currentPlaces);
    }
    applyTreeLayerVisibility(map);
    if (nightMapReady && nightMap?.getSource?.(PLACES_SOURCE_ID)) {
      nightMap.getSource(PLACES_SOURCE_ID).setData(currentPlaces);
      applyTreeLayerVisibility(nightMap);
    }
    syncMobileTreeMarkers();
  };

  const treeIconScreenBox = (feature) => {
    const scale = Number(feature.properties?.iconScale);
    const iconScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const height =
      TREE_ICON_SIZE_PX * iconScale * (feature.properties?.small ? SMALL_TREE_SCALE : 1);
    const point = map.project(feature.geometry.coordinates);
    return {
      left: point.x - height / 2,
      right: point.x + height / 2,
      top: point.y - height,
      bottom: point.y
    };
  };

  // Попадание считаем по экранному прямоугольнику иконки. Младшая ёлка перекрывает главную.
  const treeFeatureAtPoint = (point) => {
    const canvas = map.getCanvas();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const hit = (feature) => {
      const box = treeIconScreenBox(feature);
      if (box.right < 0 || box.left > width || box.bottom < 0 || box.top > height) {
        return false;
      }
      return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
    };

    let found = null;
    currentPlaces.features.forEach((feature) => {
      if (!feature.properties?.small && hit(feature)) {
        found = feature;
      }
    });
    currentPlaces.features.forEach((feature) => {
      if (feature.properties?.small && hit(feature)) {
        found = feature;
      }
    });
    return found;
  };

  const applyTreeLayerVisibility = (targetMap) => {
    // На телефоне иконки Mapbox рисуются чёрными квадратами, деревья ставим DOM-маркерами.
    const visibility = treeLayerVisible && !mobileLayout ? "visible" : "none";
    [TREE_LAYER_ID, SMALL_TREE_LAYER_ID].forEach((layerId) => {
      if (targetMap?.getLayer?.(layerId)) {
        targetMap.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
  };

  const createMobileTreeMarker = (feature) => {
    const small = Boolean(feature.properties?.small);
    const afterNewYear = Boolean(feature.properties?.afterNewYear);
    const iconScale = Number(feature.properties?.iconScale);
    const scale = Number.isFinite(iconScale) && iconScale > 0 ? iconScale : 1;
    const sizePx = TREE_ICON_SIZE_PX * scale * (small ? SMALL_TREE_SCALE : 1);
    const element = document.createElement("div");
    element.className = "new-year-tree-marker new-year-tree-marker--map";
    element.classList.toggle("new-year-tree-marker--color", afterNewYear);
    element.classList.toggle("new-year-tree-marker--small", small);
    element.dataset.featureId = String(feature.id);

    const anchor = document.createElement("div");
    anchor.className = "new-year-tree-marker__anchor";
    const scaler = document.createElement("div");
    scaler.className = "new-year-tree-marker__scaler";
    scaler.style.setProperty("--tree-size", `${sizePx}px`);
    const image = document.createElement("img");
    image.className = "new-year-tree-marker__image";
    image.alt = "";
    image.draggable = false;
    image.src = getTreeImageUrl(afterNewYear, small);
    scaler.append(image);
    anchor.appendChild(scaler);
    element.append(anchor);
    element.addEventListener("click", handleTreeMarkerClick);

    return {
      element,
      image,
      small,
      color: afterNewYear,
      featureId: feature.id,
      lngLat: feature.geometry.coordinates
    };
  };

  const positionMobileTreeMarkers = () => {
    mobileTreeMarkers.forEach((marker) => {
      const point = map.project(marker.lngLat);
      marker.element.style.transform = `translate(${point.x}px, ${point.y}px)`;
    });
  };

  const clearMobileTreeMarkers = () => {
    mobileTreeMarkers.forEach((marker) => marker.element.remove());
    mobileTreeMarkers.clear();
  };

  const syncMobileTreeMarkers = () => {
    if (!mobileLayout || !treeLayerVisible) {
      clearMobileTreeMarkers();
      return;
    }

    const needed = new Set();
    currentPlaces.features.forEach((feature) => {
      if (feature?.id == null) {
        return;
      }
      if (feature.properties?.small && map.getZoom() < SMALL_TREE_MIN_ZOOM) {
        return;
      }

      needed.add(feature.id);
      const afterNewYear = Boolean(feature.properties?.afterNewYear);
      let marker = mobileTreeMarkers.get(feature.id);
      if (!marker) {
        marker = createMobileTreeMarker(feature);
        map.getContainer().appendChild(marker.element);
        mobileTreeMarkers.set(feature.id, marker);
      } else if (marker.color !== afterNewYear) {
        marker.color = afterNewYear;
        marker.image.src = getTreeImageUrl(afterNewYear, marker.small);
        marker.element.classList.toggle("new-year-tree-marker--color", afterNewYear);
      }
      marker.lngLat = feature.geometry.coordinates;
      marker.element.hidden = hoverMarkers.has(feature.id) || fireworksTreeCovers.has(feature.id);
    });

    [...mobileTreeMarkers.keys()].forEach((featureId) => {
      if (!needed.has(featureId)) {
        mobileTreeMarkers.get(featureId)?.element.remove();
        mobileTreeMarkers.delete(featureId);
      }
    });
    positionMobileTreeMarkers();
  };

  const createFireworksTreeCover = (feature) => {
    const small = Boolean(feature.properties?.small);
    const afterNewYear = Boolean(feature.properties?.afterNewYear);
    const iconScale = Number(feature.properties?.iconScale);
    const scale = Number.isFinite(iconScale) && iconScale > 0 ? iconScale : 1;
    const sizePx = TREE_ICON_SIZE_PX * scale * (small ? SMALL_TREE_SCALE : 1);
    const element = document.createElement("div");
    element.className = "new-year-tree-marker new-year-tree-marker--cover";
    element.classList.toggle("new-year-tree-marker--color", afterNewYear);
    element.classList.toggle("new-year-tree-marker--small", small);
    element.dataset.featureId = String(feature.id);

    const anchor = document.createElement("div");
    anchor.className = "new-year-tree-marker__anchor";
    const scaler = document.createElement("div");
    scaler.className = "new-year-tree-marker__scaler";
    scaler.style.setProperty("--tree-size", `${sizePx}px`);
    const image = document.createElement("img");
    image.className = "new-year-tree-marker__image";
    image.alt = "";
    image.draggable = false;
    image.src = getTreeImageUrl(afterNewYear, small);
    scaler.append(image);
    anchor.appendChild(scaler);
    element.append(anchor);

    return {
      element,
      image,
      small,
      color: afterNewYear,
      featureId: feature.id,
      lngLat: feature.geometry.coordinates
    };
  };

  const removeFireworksTreeCover = (featureId) => {
    const cover = fireworksTreeCovers.get(featureId);
    if (!cover) {
      return;
    }
    fireworksTreeCovers.delete(featureId);
    cover.element.remove();
    if (!hoverMarkers.has(featureId)) {
      setTreeHoverState(featureId, false);
    }
    const mobileMarker = mobileTreeMarkers.get(featureId);
    if (mobileMarker) {
      mobileMarker.element.hidden = hoverMarkers.has(featureId);
    }
  };

  const clearFireworksTreeCovers = () => {
    [...fireworksTreeCovers.keys()].forEach((featureId) => removeFireworksTreeCover(featureId));
  };

  const positionFireworksTreeCovers = () => {
    fireworksTreeCovers.forEach((cover) => {
      const point = map.project(cover.lngLat);
      cover.element.style.transform = `translate(${point.x}px, ${point.y}px)`;
    });
  };

  const syncFireworksTreeCovers = () => {
    if (!cityFireworksHost || !cityFireworksFeature || !treeLayerVisible) {
      clearFireworksTreeCovers();
      return;
    }

    const fireworksBox = cityFireworksScreenRect(
      map.project(cityFireworksFeature.geometry.coordinates)
    );
    const needed = new Set();
    currentPlaces.features.forEach((feature) => {
      if (feature?.id == null || hoverMarkers.has(feature.id)) {
        return;
      }
      if (feature.properties?.small && map.getZoom() < SMALL_TREE_MIN_ZOOM) {
        return;
      }
      if (!screenRectsOverlap(fireworksBox, treeIconScreenBox(feature))) {
        return;
      }

      needed.add(feature.id);
      const afterNewYear = Boolean(feature.properties?.afterNewYear);
      let cover = fireworksTreeCovers.get(feature.id);
      if (!cover) {
        cover = createFireworksTreeCover(feature);
        map.getContainer().appendChild(cover.element);
        fireworksTreeCovers.set(feature.id, cover);
        setTreeHoverState(feature.id, true);
        const mobileMarker = mobileTreeMarkers.get(feature.id);
        if (mobileMarker) {
          mobileMarker.element.hidden = true;
        }
      } else if (cover.color !== afterNewYear) {
        cover.color = afterNewYear;
        cover.image.src = getTreeImageUrl(afterNewYear, cover.small);
        cover.element.classList.toggle("new-year-tree-marker--color", afterNewYear);
      }
      cover.lngLat = feature.geometry.coordinates;
    });

    [...fireworksTreeCovers.keys()].forEach((featureId) => {
      if (!needed.has(featureId)) {
        removeFireworksTreeCover(featureId);
      }
    });
    positionFireworksTreeCovers();
  };

  const applyRegionFillVisibility = (targetMap) => {
    const visibility = regionFillVisible ? "visible" : "none";
    [REGIONS_WASH_LAYER_ID, REGIONS_FILL_LAYER_ID].forEach((layerId) => {
      if (targetMap?.getLayer?.(layerId)) {
        targetMap.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
  };

  const applyRegionCelebration = (collection, now) => {
    collection.features.forEach((feature) => {
      const celebrated = Boolean(feature.properties?.afterNewYear);
      if (!celebrated) {
        regionFadeStartedAt.delete(feature.id);
        feature.properties.celebration = 0;
        return;
      }
      if (!regionFadeStartedAt.has(feature.id)) {
        regionFadeStartedAt.set(feature.id, now);
      }
      feature.properties.celebration = regionCelebrationOpacity(
        regionFadeStartedAt.get(feature.id),
        now
      );
    });
    return collection;
  };

  const setRegionCelebrationState = (targetMap, featureId, celebration) => {
    if (!targetMap?.getSource?.(REGIONS_SOURCE_ID) || featureId == null) {
      return;
    }
    try {
      targetMap.setFeatureState(
        { source: REGIONS_SOURCE_ID, id: featureId },
        { celebration }
      );
    } catch {
      // Источник регионов мог ещё не появиться на ночной карте.
    }
  };

  const applyRegionCelebrationStates = (targetMap) => {
    currentRegions.features.forEach((feature) => {
      setRegionCelebrationState(
        targetMap,
        feature.id,
        Number(feature.properties?.celebration) || 0
      );
    });
  };

  const publishRegionData = () => {
    const regionsSource = map.getSource(REGIONS_SOURCE_ID);
    if (regionsSource) {
      regionsSource.setData(currentRegions);
    }
    applyRegionCelebrationStates(map);
    if (nightMapReady && nightMap?.getSource?.(REGIONS_SOURCE_ID)) {
      nightMap.getSource(REGIONS_SOURCE_ID).setData(currentRegions);
      applyRegionCelebrationStates(nightMap);
    }
  };

  const publishRegionCelebration = () => {
    currentRegions.features.forEach((feature) => {
      const celebration = Number(feature.properties?.celebration) || 0;
      setRegionCelebrationState(map, feature.id, celebration);
      if (nightMapReady) {
        setRegionCelebrationState(nightMap, feature.id, celebration);
      }
    });
  };

  const regionCelebrationNeedsFade = () =>
    currentRegions.features.some(
      (feature) => feature.properties?.afterNewYear && feature.properties.celebration < 1
    );

  const tickRegionCelebrationFade = (now) => {
    regionFadeFrame = 0;
    if (disposed) {
      return;
    }
    applyRegionCelebration(currentRegions, now);
    publishRegionCelebration();
    if (regionCelebrationNeedsFade() && !document.documentElement?.dataset?.floraMapMoving) {
      regionFadeFrame = window.requestAnimationFrame(tickRegionCelebrationFade);
    }
  };

  const startRegionCelebrationFade = () => {
    if (regionFadeFrame || !regionCelebrationNeedsFade()) {
      return;
    }
    regionFadeFrame = window.requestAnimationFrame(tickRegionCelebrationFade);
  };

  const publishRegions = (date) => {
    const nextRegions = makeRegionsFeatureCollection(date);
    const signature = regionsCelebrationSignature(nextRegions);
    if (signature === regionsSignature) {
      return;
    }
    regionsSignature = signature;
    currentRegions = applyRegionCelebration(nextRegions, performance.now());
    publishRegionData();
    startRegionCelebrationFade();
  };

  const setTreeHoverStateOnMap = (targetMap, featureId, hover) => {
    if (!targetMap?.getSource?.(PLACES_SOURCE_ID) || featureId == null) {
      return;
    }
    try {
      targetMap.setFeatureState({ source: PLACES_SOURCE_ID, id: featureId }, { hover });
    } catch {
      // Набор точек мог обновиться раньше, чем состояние наведения.
    }
  };

  const setTreeHoverState = (featureId, hover) => {
    setTreeHoverStateOnMap(map, featureId, hover);
    if (nightMapReady) {
      setTreeHoverStateOnMap(nightMap, featureId, hover);
    }
    const mobileMarker = mobileTreeMarkers.get(featureId);
    if (mobileMarker) {
      mobileMarker.element.hidden = Boolean(hover) || fireworksTreeCovers.has(featureId);
    }
  };

  const positionHoverMarkers = () => {
    hoverMarkers.forEach((marker) => {
      const point = map.project(marker.lngLat);
      marker.element.style.transform = `translate(${point.x}px, ${point.y}px)`;
    });
  };

  const removeHoverMarker = (featureId) => {
    const marker = hoverMarkers.get(featureId);
    if (!marker) {
      return;
    }
    marker.cleanup?.();
    marker.token += 1;
    hoverMarkers.delete(featureId);
    setTreeHoverState(featureId, false);
    marker.element.remove();
    if (activeHoverId === featureId) {
      activeHoverId = null;
    }
    syncFireworksTreeCovers();
  };

  const removeTreeHover = () => {
    [...hoverMarkers.keys()].forEach((featureId) => removeHoverMarker(featureId));
  };

  const watchHoverTransition = (marker, onDone) => {
    marker.cleanup?.();
    const scaler = marker.element.querySelector(".new-year-tree-marker__scaler");
    const duration = Number.parseFloat(window.getComputedStyle(scaler).transitionDuration) || 0;
    if (duration === 0) {
      onDone();
      return;
    }

    const token = marker.token;
    let settled = false;
    const finish = () => {
      if (settled || marker.token !== token) {
        return;
      }
      settled = true;
      onDone();
    };
    const onTransitionEnd = (event) => {
      if (event.target === scaler && event.propertyName === "transform") {
        finish();
      }
    };
    scaler.addEventListener("transitionend", onTransitionEnd);
    const timer = window.setTimeout(finish, duration * 1000 + 80);
    marker.cleanup = () => {
      settled = true;
      scaler.removeEventListener("transitionend", onTransitionEnd);
      window.clearTimeout(timer);
    };
  };

  const beginGrow = (marker) => {
    marker.phase = "growing";
    marker.releaseAfterGrow = false;
    marker.token += 1;
    marker.cleanup?.();
    marker.cleanup = null;
    const token = marker.token;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (marker.token !== token || !hoverMarkers.has(marker.featureId)) {
          return;
        }
        marker.element.classList.add("new-year-tree-marker--grown");
        watchHoverTransition(marker, () => {
          if (marker.phase !== "growing") {
            return;
          }
          marker.phase = "grown";
          if (marker.releaseAfterGrow) {
            marker.releaseAfterGrow = false;
            beginShrink(marker, false);
          }
        });
      });
    });
  };

  const beginShrink = (marker, waitForGrow, force = false) => {
    if (!marker || marker.phase === "shrinking") {
      return;
    }
    // Ёлка с открытым баллоном остаётся увеличенной, пока баллон не закрыли.
    if (!force && marker.featureId === pinnedTreeId) {
      return;
    }
    if (waitForGrow && marker.phase === "growing") {
      marker.releaseAfterGrow = true;
      return;
    }

    const scaler = marker.element.querySelector(".new-year-tree-marker__scaler");
    const duration = Number.parseFloat(window.getComputedStyle(scaler).transitionDuration) || 0;
    if (duration === 0 || !marker.element.classList.contains("new-year-tree-marker--grown")) {
      removeHoverMarker(marker.featureId);
      return;
    }

    marker.phase = "shrinking";
    marker.releaseAfterGrow = false;
    marker.token += 1;
    marker.element.classList.remove("new-year-tree-marker--grown");
    watchHoverTransition(marker, () => {
      if (marker.phase === "shrinking") {
        removeHoverMarker(marker.featureId);
      }
    });
  };

  const markerFromEvent = (event) => {
    const target = event.originalEvent
      ? document.elementFromPoint(event.originalEvent.clientX, event.originalEvent.clientY)
      : null;
    const host = target?.closest?.(".new-year-tree-marker");
    if (!host) {
      return null;
    }
    return hoverMarkers.get(Number(host.dataset.featureId)) ?? null;
  };

  let treeBalloon = null;
  let pinnedTreeId = null;
  let balloonTimer = null;
  let speciesPanel = null;
  let treeFocusToken = 0;
  let treeFocusMoveEnd = null;
  let treeFocusTimer = null;
  let treePointerBound = false;
  let cityFireworks = null;
  let cityFireworksHost = null;
  let cityFireworksFeature = null;
  let cityFireworksTimer = null;
  let cityFireworksFadeTimer = null;
  let cardFireworks = null;
  let cardFireworksHost = null;
  let cardFireworksTimer = null;
  let cardFireworksFadeTimer = null;

  const treePopupOffset = (iconScale, small, grown) => {
    const scale = Number.isFinite(iconScale) && iconScale > 0 ? iconScale : 1;
    const base = TREE_ICON_SIZE_PX * scale * (small ? SMALL_TREE_SCALE : 1);
    const height = base * (grown ? (small ? 1.55 : 2) : 1);
    return Math.round(height) + 10;
  };

  const releasePinnedTree = () => {
    const featureId = pinnedTreeId;
    pinnedTreeId = null;
    if (featureId == null || activeHoverId === featureId) {
      return;
    }
    beginShrink(hoverMarkers.get(featureId), false, true);
  };

  const stopFireworksShow = (show, host, timer, fadeTimer) => {
    if (timer != null) {
      window.clearTimeout(timer);
    }
    if (fadeTimer != null) {
      window.clearInterval(fadeTimer);
    }
    try {
      show?.stop(true);
    } catch {
      // Canvas мог исчезнуть вместе с карточкой или картой.
    }
    host?.remove();
  };

  const stopCityFireworks = () => {
    stopFireworksShow(cityFireworks, cityFireworksHost, cityFireworksTimer, cityFireworksFadeTimer);
    cityFireworks = null;
    cityFireworksHost = null;
    cityFireworksFeature = null;
    cityFireworksTimer = null;
    cityFireworksFadeTimer = null;
    clearFireworksTreeCovers();
  };

  const stopCardFireworks = () => {
    stopFireworksShow(cardFireworks, cardFireworksHost, cardFireworksTimer, cardFireworksFadeTimer);
    cardFireworks = null;
    cardFireworksHost = null;
    cardFireworksTimer = null;
    cardFireworksFadeTimer = null;
  };

  const placeCityFireworks = () => {
    if (!cityFireworksHost || !cityFireworksFeature) {
      return;
    }
    const rect = cityFireworksScreenRect(map.project(cityFireworksFeature.geometry.coordinates));
    cityFireworksHost.style.left = `${Math.round(rect.left)}px`;
    cityFireworksHost.style.top = `${Math.round(rect.top)}px`;
    syncFireworksTreeCovers();
  };

  const playFireworksShow = (host, options, onDone) => {
    const show = createFireworksShow(host, options);
    if (!show) {
      host.remove();
      return { show: null, timer: null, fadeTimer: null };
    }
    show.start();
    show.updateSize();
    if (document.documentElement?.dataset?.floraMapMoving) {
      pauseFireworksShow(show);
    }
    const startedAt = Date.now();
    const fadeTimer = window.setInterval(() => {
      show.updateOptions({
        intensity: fireworksIntensityAt(Date.now() - startedAt, options.intensity)
      });
    }, 200);
    const timer = window.setTimeout(() => {
      window.clearInterval(fadeTimer);
      show.updateOptions({ intensity: 0 });
      show.waitStop(true).finally(() => {
        host.remove();
        onDone?.();
      });
    }, FIREWORKS_SHOW_MS);
    return { show, timer, fadeTimer };
  };

  const playCardFireworks = (popup) => {
    const popupElement = popup?.getElement();
    if (!popupElement) {
      return;
    }

    stopCardFireworks();
    const host = document.createElement("div");
    host.className = "new-year-card-fireworks";
    popupElement.appendChild(host);
    cardFireworksHost = host;
    const launched = playFireworksShow(host, cardFireworksOptions(), () => {
      if (cardFireworksHost === host) {
        cardFireworks = null;
        cardFireworksHost = null;
        cardFireworksTimer = null;
        cardFireworksFadeTimer = null;
      }
    });
    cardFireworks = launched.show;
    cardFireworksTimer = launched.timer;
    cardFireworksFadeTimer = launched.fadeTimer;
  };

  const clearTreeFocusWait = () => {
    if (treeFocusMoveEnd) {
      map.off("moveend", treeFocusMoveEnd);
      treeFocusMoveEnd = null;
    }
    if (treeFocusTimer != null) {
      window.clearTimeout(treeFocusTimer);
      treeFocusTimer = null;
    }
  };

  const closeTreeBalloon = () => {
    treeFocusToken += 1;
    clearTreeFocusWait();
    stopCardFireworks();
    stopCityFireworks();
    treeBalloon?.popup.remove();
  };

  const placeSpeciesPanel = () => {
    if (!speciesPanel) {
      return;
    }
    if (mobileLayout) {
      speciesPanel.element.style.top = "0";
      speciesPanel.element.style.maxHeight = "100%";
      return;
    }
    const menu = document.querySelector(".module-menu");
    const menuBottom = menu?.getBoundingClientRect().bottom ?? 0;
    const top = Math.max(12, Math.round(menuBottom) + 12);
    speciesPanel.element.style.top = `${top}px`;
    speciesPanel.element.style.maxHeight = `calc(100vh - ${top + 16}px)`;
  };

  const openSpeciesPanel = () => {
    if (!speciesPanel) {
      speciesPanel = createSpeciesPanel();
      document.body.appendChild(speciesPanel.element);
    }
    placeSpeciesPanel();
    speciesPanel.open();
  };

  const revealTreeBalloon = (feature) => {
    const place = placesData.places[feature?.id];
    if (!place || !treeLayerVisible) {
      return;
    }
    if (treeBalloon?.featureId === feature.id && treeBalloon.popup.isOpen()) {
      treeBalloon.update(getCurrentDate());
      return;
    }

    closeTreeBalloon();
    const content = createTreeBalloonContent({
      placeName: russianPlaceName(place.name),
      onOpenSpecies: openSpeciesPanel
    });
    const iconScale = Number(feature.properties?.iconScale);
    const popup = new mapboxgl.Popup({
      className: "new-year-tree-popup",
      closeButton: true,
      closeOnClick: false,
      closeOnMove: false,
      focusAfterOpen: false,
      anchor: "bottom",
      offset: treePopupOffset(iconScale, Boolean(feature.properties?.small), true),
      maxWidth: "240px"
    })
      .setLngLat(feature.geometry.coordinates)
      .setDOMContent(content.element)
      .addTo(map);

    const closeButton = popup.getElement()?.querySelector(".mapboxgl-popup-close-button");
    closeButton?.setAttribute("aria-label", "Закрыть");

    let arrived = null;
    const updateBalloon = (date = getCurrentDate()) => {
      const night = isNewYearPlaceOnNightSide(date, place.coordinates[0]);
      const nextArrived = Boolean(content.update(date, place.timeZone, night));
      const popupElement = popup.getElement();
      popupElement?.classList.toggle("new-year-tree-popup--night", night);
      if (content.element.classList.contains("new-year-tree-balloon--theme-ready")) {
        popupElement?.classList.add("new-year-tree-popup--theme-ready");
      }
      if (nextArrived && arrived !== true) {
        playCardFireworks(popup);
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => {
            cardFireworks?.updateSize();
          });
        }
      }
      arrived = nextArrived;
    };
    updateBalloon();

    popup.on("close", () => {
      if (treeBalloon?.popup !== popup) {
        return;
      }
      stopCardFireworks();
      stopCityFireworks();
      if (balloonTimer != null) {
        window.clearInterval(balloonTimer);
        balloonTimer = null;
      }
      treeBalloon = null;
      releasePinnedTree();
    });

    pinnedTreeId = feature.id;
    showTreeHover(feature);

    treeBalloon = {
      popup,
      featureId: feature.id,
      update: updateBalloon
    };
    balloonTimer = window.setInterval(() => {
      if (!treeBalloon || disposed) {
        return;
      }
      treeBalloon.update(getCurrentDate());
    }, 1000);
  };

  const mobileFocusInsets = () => {
    const playerRect = newYearPlayer.element.getBoundingClientRect();
    const mapRect = cachedMapRect || map.getContainer().getBoundingClientRect();
    return {
      topInset: 16,
      bottomInset: Math.max(24, Math.round(mapRect.bottom - playerRect.top + 10))
    };
  };

  const focusTreeForMobileCard = (feature, onReady) => {
    const canvas = map.getCanvas();
    const iconScale = Number(feature.properties?.iconScale);
    const treeHeight = treePopupOffset(
      Number.isFinite(iconScale) && iconScale > 0 ? iconScale : 1,
      Boolean(feature.properties?.small),
      true
    );
    const insets = mobileFocusInsets();
    const target = mobileTreeFocusPoint({
      width: canvas.clientWidth,
      height: canvas.clientHeight,
      cardHeight: 320,
      treeHeight,
      ...insets
    });
    const lngLat = feature.geometry.coordinates;
    const current = map.project(lngLat);
    const delta = mobileTreePanDelta(current, target);
    const nextZoom = mobileTreeFocusZoom({
      latitude: lngLat[1],
      targetY: target.y,
      height: canvas.clientHeight,
      currentZoom: map.getZoom(),
      maxZoom: map.getMaxZoom()
    });
    const token = ++treeFocusToken;
    clearTreeFocusWait();

    const finish = () => {
      if (token !== treeFocusToken || disposed) {
        return;
      }
      clearTreeFocusWait();
      onReady();
    };

    if (Math.hypot(delta[0], delta[1]) < 6 && Math.abs(nextZoom - map.getZoom()) < 0.01) {
      finish();
      return;
    }

    treeFocusMoveEnd = finish;
    map.once("moveend", treeFocusMoveEnd);
    treeFocusTimer = window.setTimeout(() => {
      if (!map.isMoving()) {
        finish();
      }
    }, 640);
    map.easeTo({
      center: lngLat,
      zoom: nextZoom,
      offset: [target.x - canvas.clientWidth / 2, target.y - canvas.clientHeight / 2],
      duration: 520
    });
  };

  const openTreeBalloon = (feature) => {
    const place = placesData.places[feature?.id];
    if (!place || !treeLayerVisible) {
      return;
    }
    if (!mobileLayout) {
      revealTreeBalloon(feature);
      return;
    }
    if (treeBalloon?.featureId === feature.id && treeBalloon.popup.isOpen()) {
      revealTreeBalloon(feature);
      return;
    }

    closeTreeBalloon();
    pinnedTreeId = feature.id;
    showTreeHover(feature);
    focusTreeForMobileCard(feature, () => {
      revealTreeBalloon(feature);
    });
  };

  const handleTreeMarkerClick = (event) => {
    const host = event.currentTarget;
    const featureId = Number(host?.dataset?.featureId);
    const feature = allPlaces.features.find((item) => item.id === featureId);
    if (!feature) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    openTreeBalloon(feature);
  };

  const handleCanvasClick = (event) => {
    if (disposed || !treeLayerVisible) {
      return;
    }
    if (event.target?.closest?.(".new-year-tree-popup, .new-year-trees-panel")) {
      return;
    }

    const canvas = map.getCanvas();
    const rect = canvas.getBoundingClientRect();
    const point = [
      event.clientX - rect.left - (canvas.clientLeft || 0),
      event.clientY - rect.top - (canvas.clientTop || 0)
    ];
    const feature = treeFeatureAtPoint({ x: point[0], y: point[1] });

    if (feature?.id != null && placesData.places[feature.id]) {
      event.preventDefault();
      event.stopPropagation();
      openTreeBalloon(feature);
      return;
    }

    closeTreeBalloon();
  };

  const handleTreeMouseEnter = () => {
    map.getCanvas().style.cursor = resolveNewYearCursor("pointer");
  };

  const handleTreeMouseLeave = () => {
    map.getCanvas().style.cursor = "";
  };

  const bindTreePointer = () => {
    if (treePointerBound || disposed) {
      return;
    }
    treePointerBound = true;
    [TREE_LAYER_ID, SMALL_TREE_LAYER_ID].forEach((layerId) => {
      if (!map.getLayer(layerId)) {
        return;
      }
      map.on("mouseenter", layerId, handleTreeMouseEnter);
      map.on("mouseleave", layerId, handleTreeMouseLeave);
    });
  };

  const handleEscape = (event) => {
    if (event.key !== "Escape") {
      return;
    }
    if (speciesPanel?.isOpen()) {
      speciesPanel.close();
      event.stopPropagation();
      return;
    }
    if (treeBalloon) {
      closeTreeBalloon();
    }
  };

  const showTreeHover = (feature) => {
    const featureId = feature.id;
    const afterNewYear = Boolean(feature.properties?.afterNewYear);
    removeFireworksTreeCover(featureId);
    let marker = hoverMarkers.get(featureId);

    if (!marker) {
      if (activeHoverId != null && activeHoverId !== featureId) {
        beginShrink(hoverMarkers.get(activeHoverId), true);
      }
      const iconScale = Number(feature.properties?.iconScale);
      const created = createTreeHoverMarker(
        afterNewYear,
        Number.isFinite(iconScale) && iconScale > 0 ? iconScale : 1,
        Boolean(feature.properties?.small)
      );
      created.element.dataset.featureId = String(featureId);
      created.element.addEventListener("click", handleTreeMarkerClick);
      map.getContainer().appendChild(created.element);
      created.element.getBoundingClientRect();
      marker = {
        ...created,
        featureId,
        lngLat: feature.geometry.coordinates,
        color: afterNewYear,
        phase: "growing",
        releaseAfterGrow: false,
        token: 0,
        cleanup: null
      };
      hoverMarkers.set(featureId, marker);
      setTreeHoverState(featureId, true);
      activeHoverId = featureId;
      beginGrow(marker);
      positionHoverMarkers();
      return;
    }

    marker.lngLat = feature.geometry.coordinates;
    if (marker.color !== afterNewYear) {
      setTreeHoverVariant(marker, afterNewYear);
    }
    if (marker.phase === "shrinking") {
      beginGrow(marker);
    } else if (marker.phase === "growing") {
      marker.releaseAfterGrow = false;
    }
    if (activeHoverId != null && activeHoverId !== featureId) {
      beginShrink(hoverMarkers.get(activeHoverId), true);
    }
    activeHoverId = featureId;
    positionHoverMarkers();
  };

  const handleTreeMouseMove = (event) => {
    if (!treeLayerVisible || map.isMoving() || !map.getLayer(TREE_LAYER_ID)) {
      return;
    }

    pendingHoverEvent = event;
    if (hoverMoveFrame) {
      return;
    }
    hoverMoveFrame = window.requestAnimationFrame(() => {
      hoverMoveFrame = 0;
      const nextEvent = pendingHoverEvent;
      pendingHoverEvent = null;
      if (nextEvent) {
        processTreeMouseMove(nextEvent);
      }
    });
  };

  const processTreeMouseMove = (event) => {
    if (!treeLayerVisible || map.isMoving() || !map.getLayer(TREE_LAYER_ID)) {
      return;
    }

    const hoveredMarker = markerFromEvent(event);
    if (hoveredMarker && hoveredMarker.featureId === activeHoverId) {
      if (hoveredMarker.phase === "shrinking") {
        beginGrow(hoveredMarker);
      } else if (hoveredMarker.phase === "growing") {
        hoveredMarker.releaseAfterGrow = false;
      }
      return;
    }

    const feature = treeFeatureAtPoint(event.point);
    if (feature && feature.id != null) {
      showTreeHover(feature);
      return;
    }

    if (hoveredMarker) {
      if (hoveredMarker.phase === "shrinking") {
        beginGrow(hoveredMarker);
      } else if (hoveredMarker.phase === "growing") {
        hoveredMarker.releaseAfterGrow = false;
      }
      if (activeHoverId != null && activeHoverId !== hoveredMarker.featureId) {
        beginShrink(hoverMarkers.get(activeHoverId), true);
      }
      activeHoverId = hoveredMarker.featureId;
      return;
    }

    if (activeHoverId != null) {
      beginShrink(hoverMarkers.get(activeHoverId), false);
      activeHoverId = null;
    }
  };

  const setMapMoving = (moving) => {
    const root = document.documentElement;
    if (!root) {
      return;
    }
    if (moving) {
      root.dataset.floraMapMoving = "1";
      pauseFireworksShow(cityFireworks);
      pauseFireworksShow(cardFireworks);
      return;
    }
    delete root.dataset.floraMapMoving;
    resumeFireworksShow(cityFireworks);
    resumeFireworksShow(cardFireworks);
  };
  const handleUserMoveStart = (event) => {
    if (activeEventCamera && event.originalEvent) {
      cameraChangedByUser = true;
    }
    cachedPlayerRect = newYearPlayer.element.getBoundingClientRect();
    setMapMoving(true);
  };
  const handleMapCameraChange = (forceSnap = false) => {
    // Младшие ёлки снимаем, если зум мал или пункт ушёл из кадра.
    if (map.getZoom() < SMALL_TREE_MIN_ZOOM) {
      hoverMarkers.forEach((marker) => {
        if (marker.small && marker.featureId !== undefined) {
          if (marker.featureId === pinnedTreeId) {
            closeTreeBalloon();
          }
          beginShrink(marker, false, true);
        }
      });
      const activeMarker = activeHoverId == null ? null : hoverMarkers.get(activeHoverId);
      if (activeMarker?.small) {
        activeHoverId = null;
      }
    } else {
      const bounds = map.getBounds();
      hoverMarkers.forEach((marker) => {
        if (marker.small && !bounds.contains(marker.lngLat)) {
          if (marker.featureId === pinnedTreeId) {
            closeTreeBalloon();
          }
          beginShrink(marker, false, true);
          if (activeHoverId === marker.featureId) {
            activeHoverId = null;
          }
        }
      });
    }
    positionHoverMarkers();
    positionMobileTreeMarkers();
    placeCityFireworks();
    positionFireworksTreeCovers();
    if (forceSnap) {
      cityFireworks?.updateSize();
      cardFireworks?.updateSize();
    }
    synchronizeNightMap(forceSnap);
    syncNewYearPlayerTheme();
    if (forceSnap && treeLayerVisible) {
      publishPlaces();
    }
  };
  const handleMapResize = () => {
    refreshMapRect();
    handleMapCameraChange(true);
    placeSpeciesPanel();
  };
  const handleMapMove = () => {
    positionHoverMarkers();
    positionMobileTreeMarkers();
    placeCityFireworks();
    positionFireworksTreeCovers();
    synchronizeNightMap(false);
    syncNewYearPlayerTheme();
  };
  const handleMapMoveEnd = () => {
    setMapMoving(false);
    handleMapCameraChange(true);
    startRegionCelebrationFade();
  };
  map.on("movestart", handleUserMoveStart);
  map.on("move", handleMapMove);
  map.on("moveend", handleMapMoveEnd);
  map.on("resize", handleMapResize);
  map.on("mousemove", handleTreeMouseMove);
  map.getCanvas().addEventListener("click", handleCanvasClick, true);
  document.addEventListener("keydown", handleEscape);

  const update = (date = getCurrentDate()) => {
    currentDate = date;
    lastUpdateMinute = Math.floor(date.getTime() / 60_000);
    const visible = isNewYearLayerActive(currentDate);
    newYearPlayer.setVisible(visible);
    if (visible) {
      syncNewYearPlayerTheme();
    }

    if (!visible) {
      treeLayerVisible = false;
      regionFillVisible = false;
      regionFadeStartedAt.clear();
      if (wasVisible) {
        wasVisible = false;
        applyTreeLayerVisibility(map);
        applyRegionFillVisibility(map);
        removeTreeHover();
        clearMobileTreeMarkers();
        closeTreeBalloon();
        stopCityFireworks();
        if (activeEventCamera) {
          activeEventCamera = false;
          if (originalCamera && !cameraChangedByUser) {
            map.easeTo({ ...originalCamera, duration: 1800 });
          }
          originalCamera = null;
        }
        destroyNightMap();
      }
      return;
    }

    if (visible !== wasVisible) {
      const center = map.getCenter();
      originalCamera = {
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch()
      };
      cameraChangedByUser = false;
      activeEventCamera = true;
      map.fitBounds(createRussiaBounds(), {
        padding: 48,
        maxZoom: 3,
        duration: 2500
      });
      wasVisible = visible;
    }

    allPlaces = makePlacesFeatureCollection(currentDate);
    treeLayerVisible = true;
    regionFillVisible = true;
    publishPlaces();
    publishRegions(currentDate);
    applyRegionFillVisibility(map);
    if (nightMapReady) {
      applyRegionFillVisibility(nightMap);
    }
    hoverMarkers.forEach((marker, featureId) => {
      setTreeHoverState(featureId, true);
      const hoveredFeature = allPlaces.features.find((feature) => feature.id === featureId);
      if (!hoveredFeature) {
        return;
      }
      const afterNewYear = Boolean(hoveredFeature.properties.afterNewYear);
      if (afterNewYear !== marker.color) {
        setTreeHoverVariant(marker, afterNewYear);
      }
    });
    syncFireworksTreeCovers();

    const frontLongitude = getNewYearFrontLongitude(currentDate);
    if (frontLongitude !== lastFrontLongitude) {
      lastFrontLongitude = frontLongitude;
      currentFrontFeatureCollection = makeFrontFeatureCollection(currentDate);
      const frontSource = map.getSource(FRONT_SOURCE_ID);
      if (frontSource) {
        frontSource.setData(currentFrontFeatureCollection);
      }
      if (nightMapReady) {
        nightMap.getSource(FRONT_SOURCE_ID).setData(currentFrontFeatureCollection);
      }
    }
    const frontHasPassedRussia = hasNewYearFrontPassedLongitude(
      currentDate,
      NEW_YEAR_FRONT_WEST_LONGITUDE
    );
    if (frontLongitude !== null || frontHasPassedRussia) {
      createNightMap();
    }
    updateNightMapClip(currentDate);
  };

  ensureRegionFillLayer(map).then(() => {
    if (!disposed) {
      applyRegionFillVisibility(map);
    }
  });
  ensureTreeIcons(map).then(() => {
    if (!disposed) {
      applyTreeLayerVisibility(map);
      bindTreePointer();
      syncMobileTreeMarkers();
    }
  });
  Promise.all([loadColorTreeTemplate(false), loadColorTreeTemplate(true)]).then(() => {
    if (disposed) {
      return;
    }
    hoverMarkers.forEach((marker) => {
      if (marker.color) {
        setTreeHoverVariant(marker, true);
      }
    });
  });

  update();
  const coverObserver =
    typeof MutationObserver === "function"
      ? new MutationObserver(() => {
          if (!disposed && !isNewYearCoverOpen()) {
            update();
          }
        })
      : null;
  coverObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-flora-new-year-cover"]
  });
  const perfObserver =
    typeof MutationObserver === "function"
      ? new MutationObserver(() => {
          if (disposed) {
            return;
          }
          const pinnedFeature =
            pinnedTreeId == null
              ? null
              : allPlaces.features.find((feature) => feature.id === pinnedTreeId);
          removeTreeHover();
          if (pinnedFeature) {
            showTreeHover(pinnedFeature);
          }
          if (nightMap) {
            destroyNightMap();
            createNightMap();
          }
        })
      : null;
  perfObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-flora-perf"]
  });
  const timer = window.setInterval(() => {
    const date = getCurrentDate();
    const minute = Math.floor(date.getTime() / 60_000);
    if (
      shouldRefreshNewYearLayer({
        minuteChanged: minute !== lastUpdateMinute,
        visibilityChanged: isNewYearLayerActive(date) !== wasVisible
      })
    ) {
      update(date);
    }
  }, CHECK_INTERVAL_MS);

  return () => {
    disposed = true;
    coverObserver?.disconnect();
    perfObserver?.disconnect();
    window.clearInterval(timer);
    if (hoverMoveFrame) {
      window.cancelAnimationFrame(hoverMoveFrame);
      hoverMoveFrame = 0;
    }
    if (regionFadeFrame) {
      window.cancelAnimationFrame(regionFadeFrame);
      regionFadeFrame = 0;
    }
    regionFadeStartedAt.clear();
    removeTreeHover();
    clearMobileTreeMarkers();
    destroyNightMap();
    setMapMoving(false);
    map.off("movestart", handleUserMoveStart);
    map.off("move", handleMapMove);
    map.off("moveend", handleMapMoveEnd);
    map.off("resize", handleMapResize);
    map.off("mousemove", handleTreeMouseMove);
    map.getCanvas().removeEventListener("click", handleCanvasClick, true);
    document.removeEventListener("keydown", handleEscape);
    if (treePointerBound) {
      [TREE_LAYER_ID, SMALL_TREE_LAYER_ID].forEach((layerId) => {
        map.off("mouseenter", layerId, handleTreeMouseEnter);
        map.off("mouseleave", layerId, handleTreeMouseLeave);
      });
    }
    closeTreeBalloon();
    stopCityFireworks();
    speciesPanel?.destroy();
    speciesPanel = null;
    map.getCanvas().style.cursor = "";
    document.removeEventListener("pointerdown", unlockNewYearAudio, true);
    newYearPlayer.destroy();
    applyNewYearMobileDataset(false);
    removeLayerIfExists(map, SMALL_TREE_LAYER_ID);
    removeLayerIfExists(map, TREE_LAYER_ID);
    removeLayerIfExists(map, REGIONS_FILL_LAYER_ID);
    removeLayerIfExists(map, REGIONS_WASH_LAYER_ID);
    removeLayerIfExists(map, FRONT_LAYER_ID);
    removeSourceIfExists(map, REGIONS_SOURCE_ID);
    removeSourceIfExists(map, FRONT_SOURCE_ID);
    removeSourceIfExists(map, PLACES_SOURCE_ID);
    try {
      if (map.hasImage?.(SNOWFLAKE_IMAGE_ID)) {
        map.removeImage(SNOWFLAKE_IMAGE_ID);
      }
    } catch {
      // Стиль уже снят вместе с картой.
    }
  };
}
