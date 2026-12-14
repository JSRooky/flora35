import placesData from "./newYearPlaces.json";
import { loadRegionBoundsGeoJSON } from "../components/addRegionBoundsLayer";
import {
  getNewYearFrontLongitude,
  getNewYearPreviewDate,
  getNewYearPreviewEventYear,
  hasCelebratedNewYear,
  isNewYearLayerActive,
  NEW_YEAR_PREVIEW_DURATION_MS
} from "./newYearTime";

const REGION_SOURCE_ID = "new-year-regions";
const PLACES_SOURCE_ID = "new-year-places";
const FRONT_SOURCE_ID = "new-year-front";
const NIGHT_LAYER_ID = "new-year-night";
const FRONT_LAYER_ID = "new-year-front-line";
const TREES_LAYER_ID = "new-year-trees";
const GRAY_TREE_IMAGE_ID = "new-year-tree-gray";
const COLOR_TREE_IMAGE_ID = "new-year-tree-color";
const CHECK_INTERVAL_MS = 1_000;
const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };

function makePlacesFeatureCollection(date) {
  return {
    type: "FeatureCollection",
    features: placesData.places.map((place, index) => ({
      type: "Feature",
      id: `place-${index}`,
      properties: {
        afterNewYear: hasCelebratedNewYear(date, place.timeZone),
        regionalCenter: place.regionalCenter
      },
      geometry: {
        type: "Point",
        coordinates: place.coordinates
      }
    }))
  };
}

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
            [longitude, 40],
            [longitude, 83]
          ]
        }
      }
    ]
  };
}

function loadSvgImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Не удалось загрузить новогоднюю иконку: ${url}`));
    image.src = url;
  });
}

function createLegendControl(previewMode) {
  let container = null;

  const appendLegendRow = (element, className, label) => {
    const row = document.createElement("div");
    row.className = "new-year-legend__row";
    const swatch = document.createElement("span");
    swatch.className = `new-year-legend__swatch ${className}`;
    swatch.setAttribute("aria-hidden", "true");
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

function getMapImages() {
  const publicUrl = process.env.PUBLIC_URL || "";
  return Promise.all([
    loadSvgImage(`${publicUrl}/images/new-year-tree-gray.svg`),
    loadSvgImage(`${publicUrl}/images/new-year-tree-color.svg`)
  ]);
}

function addTreeImage(map, id, image) {
  if (!map.hasImage(id)) {
    map.addImage(id, image, { pixelRatio: 2 });
  }
}

function makeRegionFeatureCollection(regionCollection) {
  const features = regionCollection.features.filter((feature) =>
    placesData.regionTimeZones[feature.properties?.iso]
  );

  return {
    type: "FeatureCollection",
    features: features.map((feature) => ({
      ...feature,
      id: feature.properties.iso
    }))
  };
}

function applyRegionCelebrationState(map, regions, date, previousState) {
  if (!map.isSourceLoaded(REGION_SOURCE_ID)) {
    return;
  }

  regions.forEach((region) => {
    const afterNewYear = hasCelebratedNewYear(date, region.timeZone);
    if (previousState.get(region.iso) === afterNewYear) {
      return;
    }

    map.setFeatureState(
      { source: REGION_SOURCE_ID, id: region.iso },
      { afterNewYear }
    );
    previousState.set(region.iso, afterNewYear);
  });
}

function createRegionStates(regionCollection) {
  return regionCollection.features
    .map((feature) => {
      const iso = feature.properties?.iso;
      const timeZone = placesData.regionTimeZones[iso];
      return iso && timeZone ? { iso, timeZone } : null;
    })
    .filter(Boolean);
}

function createRussiaBounds() {
  return [
    [19, 41],
    [180, 82]
  ];
}

export async function addNewYearLayer(map, isMapActive = () => true) {
  const [regionCollection, [grayTreeImage, colorTreeImage]] = await Promise.all([
    loadRegionBoundsGeoJSON(),
    getMapImages()
  ]);

  if (!isMapActive()) {
    return () => {};
  }

  const regionsGeoJson = makeRegionFeatureCollection(regionCollection);
  const regions = createRegionStates(regionsGeoJson);

  addTreeImage(map, GRAY_TREE_IMAGE_ID, grayTreeImage);
  addTreeImage(map, COLOR_TREE_IMAGE_ID, colorTreeImage);
  map.addSource(REGION_SOURCE_ID, {
    type: "geojson",
    data: regionsGeoJson
  });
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
    id: NIGHT_LAYER_ID,
    type: "fill",
    source: REGION_SOURCE_ID,
    paint: {
      "fill-color": "#101a2b",
      "fill-opacity": ["case", ["boolean", ["feature-state", "afterNewYear"], false], 0.42, 0]
    },
    layout: { visibility: "none" }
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
  map.addLayer({
    id: TREES_LAYER_ID,
    type: "symbol",
    source: PLACES_SOURCE_ID,
    layout: {
      "icon-image": [
        "case",
        ["boolean", ["get", "afterNewYear"], false],
        COLOR_TREE_IMAGE_ID,
        GRAY_TREE_IMAGE_ID
      ],
      "icon-size": [
        "case",
        ["boolean", ["get", "regionalCenter"], false],
        0.62,
        0.38
      ],
      "icon-anchor": "bottom",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      visibility: "none"
    },
    paint: {
      "icon-opacity": 1
    }
  });

  const previewMode =
    new URLSearchParams(window.location.search).get("newYearPreview") === "1";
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
  const previousRegionState = new Map();
  let currentDate = getCurrentDate();
  let lastUpdateMinute = null;
  let wasVisible = null;
  let originalCamera = null;
  let cameraChangedByUser = false;
  let activeEventCamera = false;

  const handleUserMoveStart = (event) => {
    if (activeEventCamera && event.originalEvent) {
      cameraChangedByUser = true;
    }
  };
  map.on("movestart", handleUserMoveStart);

  const update = (date = getCurrentDate()) => {
    currentDate = date;
    lastUpdateMinute = Math.floor(date.getTime() / 60_000);
    const visible = isNewYearLayerActive(currentDate);
    legendControl.setVisible(visible);

    if (visible !== wasVisible) {
      [NIGHT_LAYER_ID, FRONT_LAYER_ID, TREES_LAYER_ID].forEach((layerId) => {
        map.setLayoutProperty(layerId, "visibility", visible ? "visible" : "none");
      });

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
        originalCamera = null;
      }

      wasVisible = visible;
    }

    const placesSource = map.getSource(PLACES_SOURCE_ID);
    if (placesSource) {
      placesSource.setData(makePlacesFeatureCollection(currentDate));
    }
    const frontSource = map.getSource(FRONT_SOURCE_ID);
    if (frontSource) {
      frontSource.setData(makeFrontFeatureCollection(currentDate));
    }
    applyRegionCelebrationState(map, regions, currentDate, previousRegionState);
  };

  const handleSourceData = (event) => {
    if (event.sourceId === REGION_SOURCE_ID) {
      applyRegionCelebrationState(map, regions, currentDate, previousRegionState);
    }
  };
  map.on("sourcedata", handleSourceData);
  update();
  const timer = window.setInterval(() => {
    const date = getCurrentDate();
    const minute = Math.floor(date.getTime() / 60_000);
    if (minute !== lastUpdateMinute || isNewYearLayerActive(date) !== wasVisible) {
      update(date);
    }
  }, CHECK_INTERVAL_MS);

  return () => {
    window.clearInterval(timer);
    map.off("movestart", handleUserMoveStart);
    map.off("sourcedata", handleSourceData);
    map.removeControl(legendControl);
  };
}
