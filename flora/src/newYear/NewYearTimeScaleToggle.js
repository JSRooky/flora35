import React, { useEffect, useState } from "react";
import {
  ensureNewYearClockConfigured,
  getNewYearClockDate,
  getNewYearTimeScaleId,
  NEW_YEAR_TIME_SCALE_OPTIONS,
  setNewYearTimeScale,
  subscribeNewYearClock
} from "./newYearClock";
import { formatPlaceLocalTime } from "./newYearTime";
import "./newYearTimeScaleToggle.css";

export default function NewYearTimeScaleToggle() {
  ensureNewYearClockConfigured();
  const [scaleId, setScaleId] = useState(() => getNewYearTimeScaleId());
  const [clockLabel, setClockLabel] = useState(() =>
    formatPlaceLocalTime(getNewYearClockDate(), "Europe/Moscow")
  );

  useEffect(() => {
    const sync = () => {
      setScaleId(getNewYearTimeScaleId());
      setClockLabel(formatPlaceLocalTime(getNewYearClockDate(), "Europe/Moscow"));
    };
    const unsubscribe = subscribeNewYearClock(sync);
    const timer = window.setInterval(sync, 250);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="new-year-time-scale" role="group" aria-label="Ускорение времени">
      <p className="new-year-time-scale__title">Сутки на карте</p>
      <p className="new-year-time-scale__clock">{clockLabel} МСК</p>
      <div className="new-year-time-scale__options">
        {NEW_YEAR_TIME_SCALE_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={
              option.id === scaleId
                ? "new-year-time-scale__option new-year-time-scale__option--on"
                : "new-year-time-scale__option"
            }
            aria-pressed={option.id === scaleId}
            onClick={() => setNewYearTimeScale(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
