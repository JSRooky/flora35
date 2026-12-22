const SNOWFLAKE_FILES = [
  "snowflake_01.png",
  "snowflake_02.png",
  "snowflake_03.png",
  "snowflake_04.png",
  "snowflake_05.png",
  "snowflake_06.png",
  "snowflake_07.png",
  "snowflake_08.png",
  "snowflake_09.png"
];

const BACKDROP_FLAKES = [
  { file: 0, x: 4, size: 28, delay: -1.2, duration: 16, drift: 22, sway: 14, spin: 120, opacity: 0.55 },
  { file: 3, x: 11, size: 44, delay: -5.4, duration: 11, drift: -18, sway: 10, spin: -200, opacity: 0.72 },
  { file: 6, x: 18, size: 22, delay: -2.8, duration: 18, drift: 12, sway: 8, spin: 90, opacity: 0.48 },
  { file: 1, x: 25, size: 52, delay: -8.6, duration: 9.5, drift: 26, sway: 16, spin: 240, opacity: 0.8 },
  { file: 8, x: 33, size: 34, delay: -4.1, duration: 13, drift: -14, sway: 11, spin: -160, opacity: 0.66 },
  { file: 4, x: 41, size: 60, delay: -11.2, duration: 10.5, drift: 20, sway: 12, spin: 180, opacity: 0.74 },
  { file: 7, x: 48, size: 26, delay: -6.7, duration: 15, drift: -10, sway: 9, spin: -110, opacity: 0.52 },
  { file: 2, x: 55, size: 38, delay: -3.5, duration: 12.5, drift: 16, sway: 13, spin: 150, opacity: 0.7 },
  { file: 5, x: 62, size: 48, delay: -9.8, duration: 10, drift: -22, sway: 15, spin: -220, opacity: 0.76 },
  { file: 0, x: 69, size: 20, delay: -13.4, duration: 17, drift: 8, sway: 6, spin: 70, opacity: 0.44 },
  { file: 3, x: 76, size: 36, delay: -7.9, duration: 11.8, drift: -16, sway: 10, spin: -140, opacity: 0.64 },
  { file: 8, x: 83, size: 56, delay: -1.6, duration: 9.2, drift: 24, sway: 14, spin: 260, opacity: 0.78 },
  { file: 1, x: 90, size: 30, delay: -10.5, duration: 14, drift: -12, sway: 8, spin: -95, opacity: 0.58 },
  { file: 6, x: 7, size: 42, delay: -12.8, duration: 10.8, drift: 18, sway: 12, spin: 200, opacity: 0.68 },
  { file: 4, x: 15, size: 24, delay: -0.8, duration: 16.5, drift: -8, sway: 7, spin: -80, opacity: 0.5 },
  { file: 2, x: 22, size: 50, delay: -6.2, duration: 9.8, drift: 20, sway: 11, spin: 170, opacity: 0.72 },
  { file: 7, x: 29, size: 32, delay: -14.1, duration: 13.5, drift: -20, sway: 9, spin: -190, opacity: 0.6 },
  { file: 5, x: 36, size: 22, delay: -4.8, duration: 17.5, drift: 10, sway: 6, spin: 85, opacity: 0.46 },
  { file: 0, x: 44, size: 46, delay: -9.1, duration: 10.2, drift: -24, sway: 13, spin: -230, opacity: 0.7 },
  { file: 3, x: 51, size: 28, delay: -2.2, duration: 15.5, drift: 14, sway: 10, spin: 130, opacity: 0.54 },
  { file: 8, x: 58, size: 40, delay: -11.9, duration: 11.2, drift: -18, sway: 12, spin: -175, opacity: 0.66 },
  { file: 1, x: 65, size: 18, delay: -5.6, duration: 18.5, drift: 6, sway: 5, spin: 60, opacity: 0.42 },
  { file: 6, x: 72, size: 54, delay: -8.1, duration: 9.6, drift: 22, sway: 15, spin: 210, opacity: 0.75 },
  { file: 4, x: 79, size: 34, delay: -3.9, duration: 12.8, drift: -14, sway: 9, spin: -125, opacity: 0.62 },
  { file: 2, x: 86, size: 26, delay: -13.7, duration: 14.5, drift: 16, sway: 8, spin: 145, opacity: 0.56 },
  { file: 5, x: 93, size: 48, delay: -7.4, duration: 10.4, drift: -20, sway: 14, spin: -205, opacity: 0.74 },
  { file: 7, x: 96, size: 20, delay: -1.9, duration: 17.2, drift: 8, sway: 6, spin: 75, opacity: 0.45 }
];

function publicBase(publicUrl = process.env.PUBLIC_URL || "") {
  return publicUrl.endsWith("/") ? publicUrl.slice(0, -1) : publicUrl;
}

export function newYearSnowflakeAssetUrl(file, publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicBase(publicUrl)}/images/new_year_screens/snowflakes/${file}?v=10`;
}

export function createWelcomeSnowBackdrop(publicUrl = process.env.PUBLIC_URL || "", { count = 24 } = {}) {
  const backdrop = document.createElement("div");
  backdrop.className = "new-year-welcome-backdrop";
  backdrop.hidden = true;
  backdrop.setAttribute("aria-hidden", "true");

  const veil = document.createElement("div");
  veil.className = "new-year-welcome-backdrop__veil";

  const snow = document.createElement("div");
  snow.className = "new-year-welcome-backdrop__snow";

  BACKDROP_FLAKES.slice(0, count).forEach((flake) => {
    const image = document.createElement("img");
    const cycle = ((-flake.delay % flake.duration) + flake.duration) % flake.duration;
    const progress = cycle / flake.duration;
    const startTop = -18 + progress * 126;
    image.className = "new-year-welcome-backdrop__flake";
    image.src = newYearSnowflakeAssetUrl(SNOWFLAKE_FILES[flake.file % SNOWFLAKE_FILES.length], publicUrl);
    image.alt = "";
    image.draggable = false;
    image.style.setProperty("--ny-welcome-snow-x", `${flake.x}%`);
    image.style.setProperty("--ny-welcome-snow-top", `${startTop}%`);
    image.style.setProperty("--ny-welcome-snow-size", `${flake.size}px`);
    image.style.setProperty("--ny-welcome-snow-delay", `${flake.delay}s`);
    image.style.setProperty("--ny-welcome-snow-duration", `${flake.duration}s`);
    image.style.setProperty("--ny-welcome-snow-drift", `${flake.drift}px`);
    image.style.setProperty("--ny-welcome-snow-sway", `${flake.sway}px`);
    image.style.setProperty("--ny-welcome-snow-spin", `${flake.spin}deg`);
    image.style.setProperty("--ny-welcome-snow-opacity", String(flake.opacity));
    snow.appendChild(image);
  });

  backdrop.append(veil, snow);
  return backdrop;
}

export function showWelcomeBackdrop(backdrop) {
  if (!backdrop) {
    return;
  }
  backdrop.hidden = false;
  document.documentElement.dataset.floraNewYearWelcome = "open";
}

export function hideWelcomeBackdrop(backdrop) {
  if (!backdrop) {
    return;
  }
  backdrop.hidden = true;
  delete document.documentElement.dataset.floraNewYearWelcome;
}