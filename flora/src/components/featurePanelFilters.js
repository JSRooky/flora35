import {
  formatPropertyValue,
  getPropertyLabel,
  sortPropertyEntries
} from "./featurePropertyLabels";
import { resolveFeatureRegnum } from "../gbif/taxonFilters";
import { getOverlayRussianName } from "../names/nameRuCache";

const INTERNAL_PROPERTIES = new Set([
  "image",
  "images",
  "species_id",
  "finding_id",
  "description_md",
  "source",
  "origin_source",
  "gbif_url",
  "inat_url",
  "species_key",
  "coordinates_original",
  "dense_pile_size",
  "merged_id",
  "merged_from_json",
  "gbif_key",
  "inat_id",
  "redbook_match_id",
  "kingdom",
  "temp_layer_id",
  "temp_marker_color"
]);

const GBIF_META_PROPERTIES = new Set(["basisOfRecord", "gbif_key", "datasetKey", "region_id"]);
const INAT_META_PROPERTIES = new Set([
  "quality_grade",
  "inat_id",
  "place_guess",
  "license_code",
  "obscured",
  "region_id"
]);

function hasDisplayValue(value) {
  return value != null && value !== "";
}

function isExternalSource(source) {
  return source === "gbif" || source === "inaturalist" || source === "redbook";
}

/**
 * Строки панели «О точке», у которых есть переключатель фильтра.
 * Тот же набор используется в компактном popup, если включены фильтры.
 */
export function getFeaturePanelFilterRows(feature) {
  const properties = feature?.properties;
  if (!properties) {
    return [];
  }

  const fromExternal = isExternalSource(properties.source);
  const nameLatin = properties.name_latin;
  const nameRu =
    properties.name_ru ||
    (fromExternal && nameLatin ? getOverlayRussianName(nameLatin) : null);
  const resolvedRegnum = resolveFeatureRegnum(properties);
  const rows = [];

  if (fromExternal && nameRu) {
    rows.push({
      key: "name_ru",
      value: nameRu,
      kind: "property",
      label: getPropertyLabel("name_ru"),
      displayValue: formatPropertyValue("name_ru", nameRu)
    });
  }

  const displayProperties = sortPropertyEntries(
    Object.entries({
      ...properties,
      ...(resolvedRegnum ? { regnum: resolvedRegnum } : {})
    }).filter(
      ([key, value]) =>
        !INTERNAL_PROPERTIES.has(key) &&
        !GBIF_META_PROPERTIES.has(key) &&
        !INAT_META_PROPERTIES.has(key) &&
        key !== "status" &&
        !(fromExternal && key === "name_ru") &&
        hasDisplayValue(value)
    )
  );

  displayProperties.forEach(([key, value]) => {
    rows.push({
      key,
      value,
      kind: "property",
      label: getPropertyLabel(key),
      displayValue: formatPropertyValue(key, value)
    });
  });

  if (hasDisplayValue(properties.status)) {
    rows.push({
      key: "status",
      value: properties.status,
      kind: "status",
      label: getPropertyLabel("status"),
      displayValue: formatPropertyValue("status", properties.status)
    });
  }

  return rows;
}

export function isFeaturePanelFilterChecked(row, activeFilters = {}, activeStatusFilters = []) {
  if (!row) {
    return false;
  }

  if (row.kind === "status") {
    return activeStatusFilters.includes(row.value);
  }

  return activeFilters[row.key] === row.value;
}
