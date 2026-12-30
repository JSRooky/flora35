const INTERACTIONS = [
  "dragPan",
  "scrollZoom",
  "boxZoom",
  "doubleClickZoom",
  "touchZoomRotate",
  "touchPitch",
  "keyboard",
  "dragRotate"
];

export function setNewYearMapInteractionsLocked(map, locked) {
  if (!map) {
    return;
  }

  INTERACTIONS.forEach((name) => {
    const control = map[name];
    if (!control || typeof control.disable !== "function" || typeof control.enable !== "function") {
      return;
    }
    if (locked) {
      control.disable();
    } else {
      control.enable();
    }
  });
}