import mapboxgl from "mapbox-gl/dist/mapbox-gl-csp";
import {
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  hasNewYearFrontPassedLongitude,
  isNewYearLayerActive,
  NEW_YEAR_FRONT_NORTH_LATITUDE,
  NEW_YEAR_FRONT_SOUTH_LATITUDE,
  NEW_YEAR_FRONT_WEST_LONGITUDE,
  NEW_YEAR_PREVIEW_DURATION_MS
} from "./newYearTime";
import { makePlacesFeatureCollection } from "./newYearPlaces";
import { getNightMapClipPath } from "./newYearMapSplit";

const PLACES_SOURCE_ID = "new-year-places";
const FRONT_SOURCE_ID = "new-year-front";
const FRONT_LAYER_ID = "new-year-front-line";
const TREE_LAYER_ID = "new-year-trees";
const SMALL_TREE_LAYER_ID = "new-year-trees-small";
const SMALL_TREE_MIN_ZOOM = 5;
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

function createLegendControl(previewMode) {
  let container = null;

  const appendLegendRow = (element, className, label) => {
    const row = document.createElement("div");
    row.className = "new-year-legend__row";
    const swatch = document.createElement("span");
    swatch.setAttribute("aria-hidden", "true");
    swatch.className = `new-year-legend__swatch ${className}`;
    const text = document.createElement("span");
    text.textContent = label;
    row.append(swatch, text);
    element.appendChild(row);
  };

  return {
    onAdd() {
      container = document.createElement("div");
      container.className = "mapboxgl-ctrl new-year-legend";
      container.setAttribute("role", "status");
      container.setAttribute("aria-label", "Новый год шагает по России");

      const title = document.createElement("strong");
      title.className = "new-year-legend__title";
      title.textContent = "Новый год шагает по России";
      container.appendChild(title);
      appendLegendRow(container, "new-year-legend__swatch--before", "До Нового года");
      appendLegendRow(container, "new-year-legend__swatch--after", "Новый год уже наступил");

      const schedule = document.createElement("small");
      schedule.className = "new-year-legend__schedule";
      schedule.textContent = previewMode
        ? `Тестовый проход по часовым поясам за ${
            NEW_YEAR_PREVIEW_DURATION_MS / 60_000
          } минут`
        : "31 декабря, 00:01 — 1 января, 08:00 МСК";
      container.appendChild(schedule);
      return container;
    },
    onRemove() {
      container?.remove();
      container = null;
    },
    setVisible(visible) {
      if (container) {
        container.style.display = visible ? "" : "none";
      }
    }
  };
}

function getTreeImageUrl(afterNewYear, small = false) {
  const publicUrl = process.env.PUBLIC_URL || "";
  const colorVariant = afterNewYear ? "color" : "gray";
  const fileName = small
    ? `small-ny-tree-${colorVariant}.svg`
    : `new-year-tree-${colorVariant}.svg`;
  return `${publicUrl}/images/${fileName}`;
}

function loadTreeImage(map, imageId, url) {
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

        const canvas = document.createElement("canvas");
        canvas.width = TREE_IMAGE_SIZE;
        canvas.height = TREE_IMAGE_SIZE;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, TREE_IMAGE_SIZE, TREE_IMAGE_SIZE);
        map.addImage(imageId, context.getImageData(0, 0, TREE_IMAGE_SIZE, TREE_IMAGE_SIZE), {
          pixelRatio: TREE_IMAGE_PIXEL_RATIO
        });
      } catch {
        // Карта могла успеть уничтожиться, пока SVG грузился.
      }
      resolve();
    };
    image.onerror = () => resolve();
    image.src = url;
  });
}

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
  return Promise.all([
    loadTreeImage(map, TREE_COLOR_IMAGE_ID, getTreeImageUrl(true)),
    loadTreeImage(map, TREE_GRAY_IMAGE_ID, getTreeImageUrl(false)),
    loadTreeImage(map, SMALL_TREE_COLOR_IMAGE_ID, getTreeImageUrl(true, true)),
    loadTreeImage(map, SMALL_TREE_GRAY_IMAGE_ID, getTreeImageUrl(false, true))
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
    colorTreeTemplateRequests[key] = fetch(getTreeImageUrl(true, small))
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

  const bend =
    !small && afterNewYear && colorTreeTemplate
      ? createColorTreeBend(colorTreeTemplate, sizePx)
      : createTreeBend(url, sizePx);
  scaler.append(image, bend);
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
  if (hoverMarker.small) {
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
  const previewParameter = new URLSearchParams(window.location.search).get("newYearPreview");
  const previewMode =
    previewParameter === "1" ||
    (previewParameter === null && process.env.REACT_APP_NEW_YEAR_PREVIEW === "1");
  const previewStartedAt = Date.now();
  const previewEventYear = previewMode
    ? getNewYearPreviewEventYear(new Date(previewStartedAt))
    : null;
  const getCurrentDate = () =>
    previewMode
      ? getNewYearPreviewDate(previewEventYear, Date.now() - previewStartedAt)
      : new Date();
  const legendControl = createLegendControl(previewMode);
  map.addControl(legendControl, "top-right");
  let currentDate = getCurrentDate();
  let lastUpdateMinute = null;
  let lastUpdateSecond = null;
  let wasVisible = null;
  let originalCamera = null;
  let cameraChangedByUser = false;
  let activeEventCamera = false;
  let nightMap = null;
  let nightMapContainer = null;
  let nightMapReady = false;
  let currentFrontFeatureCollection = EMPTY_FEATURE_COLLECTION;
  let allPlaces = EMPTY_FEATURE_COLLECTION;
  let currentPlaces = EMPTY_FEATURE_COLLECTION;
  let treeLayerVisible = false;
  let disposed = false;
  const hoverMarkers = new Map();
  let activeHoverId = null;

  const updateNightMapClip = (date = currentDate) => {
    if (!nightMapContainer) {
      return;
    }

    const frontLongitude = getNewYearFrontLongitude(date);
    const clipPath = frontLongitude != null
      ? getNightMapClipPath(map, frontLongitude)
      : hasNewYearFrontPassedLongitude(date, NEW_YEAR_FRONT_WEST_LONGITUDE)
        ? "inset(0)"
        : EMPTY_CLIP_PATH;
    nightMapContainer.style.maskImage = "none";
    nightMapContainer.style.webkitMaskImage = "none";
    nightMapContainer.style.clipPath = clipPath;
    nightMapContainer.style.webkitClipPath = clipPath;
  };

  const synchronizeNightMap = () => {
    if (!nightMap) {
      return;
    }

    const center = map.getCenter();
    nightMap.jumpTo({
      center: [center.lng, center.lat],
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      padding: map.getPadding()
    });
    updateNightMapClip();
  };

  const destroyNightMap = () => {
    if (nightMap) {
      nightMap.remove();
      nightMap = null;
    }
    nightMapReady = false;
    nightMapContainer?.remove();
    nightMapContainer = null;
  };

  const createNightMap = () => {
    if (nightMap) {
      return;
    }

    nightMapContainer = document.createElement("div");
    nightMapContainer.className = "new-year-night-map";
    nightMapContainer.style.position = "absolute";
    nightMapContainer.style.inset = "0";
    nightMapContainer.style.width = "100%";
    nightMapContainer.style.height = "100%";
    nightMapContainer.style.pointerEvents = "none";
    const canvasContainer = map.getCanvasContainer();
    const firstMarker = canvasContainer.querySelector(".mapboxgl-marker, .new-year-tree-marker");
    canvasContainer.insertBefore(nightMapContainer, firstMarker);
    updateNightMapClip();

    const center = map.getCenter();
    const createdNightMap = new mapboxgl.Map({
      container: nightMapContainer,
      style: NIGHT_STYLE_URL,
      center: [center.lng, center.lat],
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      padding: map.getPadding(),
      projection: MERCATOR_PROJECTION,
      language: "ru",
      interactive: false,
      attributionControl: false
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
      synchronizeNightMap();
    });
    synchronizeNightMap();
  };

  const placesForCurrentView = (collection) => {
    const showSmall = map.getZoom() >= SMALL_TREE_MIN_ZOOM;
    const bounds = showSmall ? map.getBounds() : null;
    return {
      type: "FeatureCollection",
      features: collection.features.filter((feature) => {
        if (!feature.properties?.small) {
          return true;
        }
        if (!bounds) {
          return false;
        }
        const [longitude, latitude] = feature.geometry.coordinates;
        return bounds.contains([longitude, latitude]);
      })
    };
  };

  const publishPlaces = () => {
    currentPlaces = placesForCurrentView(allPlaces);
    const placesSource = map.getSource(PLACES_SOURCE_ID);
    if (placesSource) {
      placesSource.setData(currentPlaces);
    }
    applyTreeLayerVisibility(map);
    if (nightMapReady && nightMap?.getSource?.(PLACES_SOURCE_ID)) {
      nightMap.getSource(PLACES_SOURCE_ID).setData(currentPlaces);
      applyTreeLayerVisibility(nightMap);
    }
  };

  const applyTreeLayerVisibility = (targetMap) => {
    const visibility = treeLayerVisible ? "visible" : "none";
    [TREE_LAYER_ID, SMALL_TREE_LAYER_ID].forEach((layerId) => {
      if (targetMap?.getLayer?.(layerId)) {
        targetMap.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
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

  const beginShrink = (marker, waitForGrow) => {
    if (!marker || marker.phase === "shrinking") {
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

  const showTreeHover = (feature) => {
    const featureId = feature.id;
    const afterNewYear = Boolean(feature.properties?.afterNewYear);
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
      map.getCanvasContainer().appendChild(created.element);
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

    const hoveredMarker = markerFromEvent(event);
    if (hoveredMarker && hoveredMarker.featureId === activeHoverId) {
      if (hoveredMarker.phase === "shrinking") {
        beginGrow(hoveredMarker);
      } else if (hoveredMarker.phase === "growing") {
        hoveredMarker.releaseAfterGrow = false;
      }
      return;
    }

    const treeLayers = [SMALL_TREE_LAYER_ID, TREE_LAYER_ID].filter((layerId) => map.getLayer(layerId));
    const feature = map.queryRenderedFeatures(event.point, { layers: treeLayers })[0];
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

  const handleUserMoveStart = (event) => {
    if (activeEventCamera && event.originalEvent) {
      cameraChangedByUser = true;
    }
  };
  const handleMapCameraChange = () => {
    if (map.getZoom() < SMALL_TREE_MIN_ZOOM) {
      hoverMarkers.forEach((marker) => {
        if (marker.small && marker.featureId !== undefined) {
          beginShrink(marker, false);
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
          beginShrink(marker, false);
          if (activeHoverId === marker.featureId) {
            activeHoverId = null;
          }
        }
      });
    }
    positionHoverMarkers();
    synchronizeNightMap();
  };
  map.on("movestart", handleUserMoveStart);
  map.on("move", handleMapCameraChange);
  map.on("moveend", publishPlaces);
  map.on("resize", handleMapCameraChange);
  map.on("mousemove", handleTreeMouseMove);

  const update = (date = getCurrentDate()) => {
    currentDate = date;
    lastUpdateMinute = Math.floor(date.getTime() / 60_000);
    lastUpdateSecond = Math.floor(date.getTime() / 1_000);
    const visible = isNewYearLayerActive(currentDate);
    legendControl.setVisible(visible);

    if (visible !== wasVisible) {
      if (visible) {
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
      } else if (activeEventCamera) {
        activeEventCamera = false;
        if (originalCamera && !cameraChangedByUser) {
          map.easeTo({ ...originalCamera, duration: 1800 });
        }
        destroyNightMap();
        originalCamera = null;
      }

      wasVisible = visible;
    }

    allPlaces = makePlacesFeatureCollection(currentDate, { colorByFront: previewMode });
    treeLayerVisible = visible;
    publishPlaces();
    if (!visible) {
      removeTreeHover();
    } else {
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
    }

    const frontSource = map.getSource(FRONT_SOURCE_ID);
    if (frontSource) {
      currentFrontFeatureCollection = makeFrontFeatureCollection(currentDate);
      frontSource.setData(currentFrontFeatureCollection);
    }
    const frontLongitude = getNewYearFrontLongitude(currentDate);
    const frontHasPassedRussia = hasNewYearFrontPassedLongitude(
      currentDate,
      NEW_YEAR_FRONT_WEST_LONGITUDE
    );
    if (visible && (frontLongitude !== null || frontHasPassedRussia)) {
      createNightMap();
    }
    if (nightMapReady) {
      nightMap.getSource(FRONT_SOURCE_ID).setData(currentFrontFeatureCollection);
    }
    updateNightMapClip(currentDate);
  };

  ensureTreeIcons(map).then(() => {
    if (!disposed) {
      applyTreeLayerVisibility(map);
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
  const timer = window.setInterval(() => {
    const date = getCurrentDate();
    const minute = Math.floor(date.getTime() / 60_000);
    const second = Math.floor(date.getTime() / 1_000);
    const frontIsMoving = getNewYearFrontLongitude(date) !== null;
    if (
      minute !== lastUpdateMinute ||
      (frontIsMoving && second !== lastUpdateSecond) ||
      isNewYearLayerActive(date) !== wasVisible
    ) {
      update(date);
    }
  }, CHECK_INTERVAL_MS);

  return () => {
    disposed = true;
    window.clearInterval(timer);
    removeTreeHover();
    destroyNightMap();
    map.off("movestart", handleUserMoveStart);
    map.off("move", handleMapCameraChange);
    map.off("moveend", publishPlaces);
    map.off("resize", handleMapCameraChange);
    map.off("mousemove", handleTreeMouseMove);
    map.removeControl(legendControl);
    removeLayerIfExists(map, SMALL_TREE_LAYER_ID);
    removeLayerIfExists(map, TREE_LAYER_ID);
    removeLayerIfExists(map, FRONT_LAYER_ID);
    removeSourceIfExists(map, FRONT_SOURCE_ID);
    removeSourceIfExists(map, PLACES_SOURCE_ID);
  };
}
