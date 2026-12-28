import React, { useCallback, useMemo, useState } from "react";
import RegionsLoadTable from "./RegionsLoadTable";
import SelectiveLoadPopup from "./SelectiveLoadPopup";
import {
  cancelGbifExternalLoad,
  cancelInatExternalLoad
} from "../externalSources/externalSourcesLoadManager";
import { EXTERNAL_REGIONS } from "../externalSources/regions";
import PanelHint from "./PanelHint";
import {
  LOAD_LAYER_DEST,
  LoadDestinationBudget,
  isExternalLoadDestination
} from "./LoadDestinationSelect";
import "../styles/RegionsLoadPopup.css";
import "../styles/GbifPanel.css";

/**
 * Плавающее окно таблицы загрузки регионов России
 * (как NearSpeciesMatches / UndoMergedPoints).
 */
export default function RegionsLoadPopup({
  open = false,
  map = null,
  loading = false,
  loadSnapshot = null,
  loadError = null,
  onClose,
  onLoadError,
  focusRegions = null,
  spatialByRegionId = null,
  unmatchedLabels = [],
  onTempLayersChange
}) {
  const [destination, setDestination] = useState(LOAD_LAYER_DEST.EXTERNAL);
  const [selectedRegionId, setSelectedRegionId] = useState(null);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const handleCancelLoad = useCallback(() => {
    cancelGbifExternalLoad();
    cancelInatExternalLoad();
  }, []);

  const regionList = Array.isArray(focusRegions) ? focusRegions : EXTERNAL_REGIONS;
  const selectedRegion = useMemo(
    () => regionList.find((region) => region.id === selectedRegionId) || null,
    [regionList, selectedRegionId]
  );

  if (!open) {
    return null;
  }

  const seriesLabel =
    loadSnapshot?.gbif?.seriesLabel || loadSnapshot?.inat?.seriesLabel || null;
  const showBudget = !isExternalLoadDestination(destination);

  return (
    <div className="regions-load-overlay" onClick={handleClose}>
      <div
        className="regions-load-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Регионы России"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="regions-load-close"
          onClick={handleClose}
          aria-label="Закрыть"
          title="Закрыть"
        >
          ×
        </button>
        <div className="regions-load-header">
          <h3 className="regions-load-title">Регионы России</h3>
          {showBudget ? <LoadDestinationBudget /> : null}
        </div>
        <PanelHint>
          {Array.isArray(focusRegions) && focusRegions.length > 0
            ? `Показаны выбранные субъекты (${focusRegions.length}). Кликайте по числам царств, затем «Загрузить».`
            : "Клик по числу царства — фильтр (пусто = все). Затем загрузка или обновление."}
          {unmatchedLabels.length > 0
            ? ` Не сопоставлены с базами: ${unmatchedLabels.join(", ")}.`
            : ""}
        </PanelHint>

        {loading ? (
          <div className="regions-load-progress">
            <p className="regions-load-progress-text">
              Идёт загрузка
              {loadSnapshot?.gbif?.loading ? " GBIF" : ""}
              {loadSnapshot?.gbif?.loading && loadSnapshot?.inat?.loading
                ? " и"
                : ""}
              {loadSnapshot?.inat?.loading ? " iNaturalist" : ""}
              …
              {seriesLabel ? ` (${seriesLabel})` : ""}
            </p>
            <button
              type="button"
              className="gbif-panel-btn gbif-panel-btn--secondary"
              onClick={handleCancelLoad}
            >
              Отменить загрузку
            </button>
          </div>
        ) : null}

        {loadError ? <p className="regions-load-error">{loadError}</p> : null}

        <RegionsLoadTable
          map={map}
          onLoadError={onLoadError}
          regions={focusRegions}
          spatialByRegionId={spatialByRegionId}
          onTempLayersChange={onTempLayersChange}
          destination={destination}
          onDestinationChange={setDestination}
          selectedRegionId={selectedRegionId}
          onSelectedRegionChange={setSelectedRegionId}
        />

        {selectedRegion ? (
          <SelectiveLoadPopup
            key={selectedRegion.id}
            embedded
            hideDestination
            open
            map={map}
            loading={loading}
            loadSnapshot={loadSnapshot}
            loadError={null}
            onLoadError={onLoadError}
            onTempLayersChange={onTempLayersChange}
            focusRegions={[selectedRegion]}
            spatialByRegionId={spatialByRegionId}
            destination={destination}
            onDestinationChange={setDestination}
          />
        ) : (
          <div className="regions-load-selective">
            <h4 className="regions-load-section-title">Выборочная загрузка</h4>
            <PanelHint>
              Выберите регион в таблице — поиск и загрузка таксонов будут только по нему.
            </PanelHint>
          </div>
        )}
      </div>
    </div>
  );
}
