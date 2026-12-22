import React, { useEffect, useRef, useState } from "react";
import "./newYearPerfToggle.css";

function perfAssetUrl(fileName) {
  return `${process.env.PUBLIC_URL || ""}/images/new_year_perf/${fileName}`;
}

export default function NewYearPerfToggle({ onChange }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hiddenUntilReload, setHiddenUntilReload] = useState(false);
  const confirmButtonRef = useRef(null);

  useEffect(() => {
    if (!confirmOpen) {
      return undefined;
    }

    confirmButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmOpen]);

  if (hiddenUntilReload) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className="new-year-perf-toggle"
        aria-haspopup="dialog"
        aria-expanded={confirmOpen}
        title="Упростить графику, если карта работает медленно"
        onClick={() => setConfirmOpen(true)}
      >
        <img src={perfAssetUrl("simply.png")} alt="" draggable="false" />
        <span className="new-year-perf-toggle__label">Попроще</span>
      </button>
      {confirmOpen ? (
        <div className="new-year-perf-overlay" onClick={() => setConfirmOpen(false)}>
          <div
            className="new-year-perf-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-year-perf-dialog-text"
            onClick={(event) => event.stopPropagation()}
            style={{ backgroundImage: `url("${perfAssetUrl("plate.jpg")}")` }}
          >
            <div className="new-year-perf-dialog__body">
              <p id="new-year-perf-dialog-text" className="new-year-perf-dialog__text">
                В этом варианте всё станет намного проще.
                <br />
                Отключится большинство анимаций,
                <br />
                за счет чего всё станет работать быстрее.
              </p>
              <div className="new-year-perf-dialog__actions">
                <button
                  ref={confirmButtonRef}
                  type="button"
                  className="new-year-perf-dialog__yes"
                  onClick={() => {
                    onChange(true);
                    setConfirmOpen(false);
                    setHiddenUntilReload(true);
                  }}
                >
                  Да, отключить
                </button>
                <button
                  type="button"
                  className="new-year-perf-dialog__no"
                  onClick={() => setConfirmOpen(false)}
                >
                  Нет, оставить
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
