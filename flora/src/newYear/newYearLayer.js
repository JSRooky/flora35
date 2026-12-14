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
const CHECK_INTERVAL_MS = 1_000;
const NIGHT_STYLE_URL = "mapbox://styles/epoxyde/cmxn93b3u007401pdcb9v7n4y";
const TREE_ICON_SIZE = 0.225;
const TREE_IMAGE_SIZE = 512;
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

function getTreeImageUrl(afterNewYear) {
  const publicUrl = process.env.PUBLIC_URL || "";
  const colorVariant = afterNewYear ? "color" : "gray";
  return `${publicUrl}/images/new-year-tree-${colorVariant}.svg`;
}

function createTreeMarker(map, feature) {
  const element = document.createElement("div");
  element.className = "new-year-tree-marker";

  const image = document.createElement("img");
  image.className = "new-year-tree-marker__image";
  image.alt = "";
  image.dataset.variant = feature.properties.afterNewYear ? "color" : "gray";
  image.src = getTreeImageUrl(feature.properties.afterNewYear);
  image.style.width = `${TREE_ICON_SIZE_PX}px`;
  image.style.height = `${TREE_ICON_SIZE_PX}px`;
  element.appendChild(image);

  const marker = new mapboxgl.Marker({ element, anchor: "bottom" })
    .setLngLat(feature.geometry.coordinates)
    .addTo(map);

  return { marker, element, image };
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

  // Пустой source только ради attribution GeoNames (ёлки — HTML-маркеры).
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
  const treeMarkers = new Map();
  let nightMap = null;
  let nightMapContainer = null;
  let nightMapReady = false;
  let nightMapSyncFrame = null;
  let currentFrontFeatureCollection = EMPTY_FEATURE_COLLECTION;

  const updateNightMapClip = (date = currentDate) => {
    if (!nightMapContainer) {
      return;
    }

    const frontLongitude = getNewYearFrontLongitude(date);
    const clipPath =
      frontLongitude !== null
        ? getNightMapClipPath(map, frontLongitude)
        : hasNewYearFrontPassedLongitude(date, NEW_YEAR_FRONT_WEST_LONGITUDE)
          ? "inset(0)"
          : EMPTY_CLIP_PATH;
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

  const scheduleNightMapSync = () => {
    if (!nightMap || nightMapSyncFrame !== null) {
      return;
    }

    nightMapSyncFrame = window.requestAnimationFrame(() => {
      nightMapSyncFrame = null;
      synchronizeNightMap();
    });
  };

  const destroyNightMap = () => {
    if (nightMapSyncFrame !== null) {
      window.cancelAnimationFrame(nightMapSyncFrame);
      nightMapSyncFrame = null;
    }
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
    const firstMarker = canvasContainer.querySelector(".mapboxgl-marker");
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

      createdNightMap.addSource(FRONT_SOURCE_ID, {
        type: "geojson",
        data: currentFrontFeatureCollection
      });
      createdNightMap.addLayer({
        id: FRONT_LAYER_ID,
        type: "line",
        source: FRONT_SOURCE_ID,
        paint: {
          "line-color": "#fff4cf",
          "line-width": 2.5,
          "line-opacity": 0.95,
          "line-blur": 0.25
        }
      });
      nightMapReady = true;
      scheduleNightMapSync();
    });
    scheduleNightMapSync();
  };

  const handleUserMoveStart = (event) => {
    if (activeEventCamera && event.originalEvent) {
      cameraChangedByUser = true;
    }
  };
  const handleMapCameraChange = () => scheduleNightMapSync();
  map.on("movestart", handleUserMoveStart);
  map.on("move", handleMapCameraChange);
  map.on("resize", handleMapCameraChange);

  const update = (date = getCurrentDate()) => {
    currentDate = date;
    lastUpdateMinute = Math.floor(date.getTime() / 60_000);
    lastUpdateSecond = Math.floor(date.getTime() / 1_000);
    const visible = isNewYearLayerActive(currentDate);
    legendControl.setVisible(visible);

    if (visible !== wasVisible) {
      map.setLayoutProperty(FRONT_LAYER_ID, "visibility", visible ? "visible" : "none");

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

    const places = makePlacesFeatureCollection(currentDate);
    places.features.forEach((feature) => {
      let treeMarker = treeMarkers.get(feature.id);
      if (!treeMarker) {
        treeMarker = createTreeMarker(map, feature);
        treeMarkers.set(feature.id, treeMarker);
      } else {
        treeMarker.marker.setLngLat(feature.geometry.coordinates);
        const variant = feature.properties.afterNewYear ? "color" : "gray";
        if (treeMarker.image.dataset.variant !== variant) {
          treeMarker.image.dataset.variant = variant;
          treeMarker.image.src = getTreeImageUrl(feature.properties.afterNewYear);
        }
      }
      treeMarker.element.style.display = visible ? "" : "none";
    });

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
    window.clearInterval(timer);
    destroyNightMap();
    treeMarkers.forEach(({ marker }) => marker.remove());
    treeMarkers.clear();
    map.off("movestart", handleUserMoveStart);
    map.off("move", handleMapCameraChange);
    map.off("resize", handleMapCameraChange);
    map.removeControl(legendControl);
    removeLayerIfExists(map, FRONT_LAYER_ID);
    removeSourceIfExists(map, FRONT_SOURCE_ID);
    removeSourceIfExists(map, PLACES_SOURCE_ID);
  };
}
