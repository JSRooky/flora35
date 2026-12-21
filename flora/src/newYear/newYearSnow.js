const FLAKES = [
  { x: 5, size: 3, rest: 16, delay: -1.4, duration: 14.5, drift: 10, sway: 7, spin: 28, opacity: 0.62, depth: "far" },
  { x: 12, size: 6, rest: 38, delay: -6.8, duration: 11.2, drift: -14, sway: 11, spin: -46, opacity: 0.9, depth: "mid", shape: "oval" },
  { x: 19, size: 2, rest: 62, delay: -3.2, duration: 16.8, drift: 6, sway: 4, spin: 18, opacity: 0.5, depth: "far" },
  { x: 26, size: 8, rest: 24, delay: -9.1, duration: 9.4, drift: 16, sway: 13, spin: 62, opacity: 0.78, depth: "near", shape: "soft" },
  { x: 33, size: 4, rest: 74, delay: -2.6, duration: 12.6, drift: -8, sway: 6, spin: -24, opacity: 0.74, depth: "mid" },
  { x: 40, size: 7, rest: 11, delay: -11.4, duration: 10.1, drift: 12, sway: 9, spin: 40, opacity: 0.88, depth: "mid", shape: "crystal" },
  { x: 47, size: 3, rest: 49, delay: -4.9, duration: 15.4, drift: -5, sway: 5, spin: -16, opacity: 0.56, depth: "far", shape: "oval" },
  { x: 54, size: 5, rest: 31, delay: -7.6, duration: 12.1, drift: 13, sway: 8, spin: 34, opacity: 0.84, depth: "mid", shape: "soft" },
  { x: 61, size: 9, rest: 68, delay: -0.9, duration: 8.8, drift: -15, sway: 14, spin: -70, opacity: 0.7, depth: "near", shape: "soft" },
  { x: 68, size: 4, rest: 21, delay: -10.2, duration: 13.3, drift: 8, sway: 7, spin: 22, opacity: 0.8, depth: "mid", shape: "oval" },
  { x: 75, size: 2, rest: 57, delay: -5.5, duration: 17.2, drift: -4, sway: 3, spin: 12, opacity: 0.48, depth: "far" },
  { x: 82, size: 6, rest: 42, delay: -12.0, duration: 10.6, drift: -12, sway: 10, spin: -38, opacity: 0.86, depth: "mid", shape: "crystal" },
  { x: 89, size: 5, rest: 83, delay: -3.0, duration: 11.8, drift: 9, sway: 8, spin: 30, opacity: 0.76, depth: "mid" },
  { x: 95, size: 3, rest: 8, delay: -13.1, duration: 14.2, drift: -7, sway: 5, spin: -20, opacity: 0.58, depth: "far", shape: "oval" },
  { x: 8, size: 7, rest: 88, delay: -7.1, duration: 9.7, drift: 14, sway: 12, spin: 54, opacity: 0.74, depth: "near", shape: "soft" },
  { x: 23, size: 4, rest: 14, delay: -1.8, duration: 12.9, drift: -9, sway: 6, spin: -26, opacity: 0.78, depth: "mid" },
  { x: 37, size: 2, rest: 46, delay: -8.4, duration: 16.1, drift: 5, sway: 4, spin: 14, opacity: 0.46, depth: "far" },
  { x: 51, size: 8, rest: 27, delay: -4.2, duration: 9.1, drift: -13, sway: 12, spin: -58, opacity: 0.72, depth: "near", shape: "crystal" },
  { x: 64, size: 3, rest: 71, delay: -14.6, duration: 15.0, drift: 7, sway: 5, spin: 20, opacity: 0.54, depth: "far", shape: "oval" },
  { x: 71, size: 5, rest: 19, delay: -2.3, duration: 11.5, drift: -10, sway: 8, spin: -32, opacity: 0.82, depth: "mid", shape: "soft" },
  { x: 86, size: 4, rest: 54, delay: -9.8, duration: 13.7, drift: 11, sway: 7, spin: 26, opacity: 0.76, depth: "mid", shape: "oval" },
  { x: 15, size: 6, rest: 36, delay: -6.1, duration: 10.4, drift: 12, sway: 9, spin: 44, opacity: 0.84, depth: "mid", shape: "crystal" },
  { x: 44, size: 3, rest: 79, delay: -11.8, duration: 14.8, drift: -6, sway: 4, spin: -18, opacity: 0.52, depth: "far" },
  { x: 58, size: 7, rest: 6, delay: -5.0, duration: 9.6, drift: 15, sway: 11, spin: 50, opacity: 0.76, depth: "near", shape: "soft" }
];

export function createNewYearSnowfall({ count = 14 } = {}) {
  const layer = document.createElement("div");
  layer.className = "new-year-snowfall";
  layer.setAttribute("aria-hidden", "true");

  FLAKES.slice(0, count).forEach((flake) => {
    const dot = document.createElement("span");
    const classes = [`new-year-snowfall__flake--${flake.depth}`];
    if (flake.shape) {
      classes.push(`new-year-snowfall__flake--${flake.shape}`);
    }
    dot.className = classes.join(" ");
    dot.style.setProperty("--ny-snow-x", `${flake.x}%`);
    dot.style.setProperty("--ny-snow-size", `${flake.size}px`);
    dot.style.setProperty("--ny-snow-rest", `${flake.rest}%`);
    dot.style.setProperty("--ny-snow-delay", `${flake.delay}s`);
    dot.style.setProperty("--ny-snow-duration", `${flake.duration}s`);
    dot.style.setProperty("--ny-snow-drift", `${flake.drift}px`);
    dot.style.setProperty("--ny-snow-sway", `${flake.sway}px`);
    dot.style.setProperty("--ny-snow-spin", `${flake.spin}deg`);
    dot.style.setProperty("--ny-snow-opacity", String(flake.opacity));
    layer.appendChild(dot);
  });

  return layer;
}
