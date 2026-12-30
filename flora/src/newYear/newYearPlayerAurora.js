const FFT_SIZE = 256;

export function auroraBandEnergies(frequencyData) {
  const data = frequencyData || [];
  const length = data.length;
  if (!length) {
    return { bass: 0, mid: 0, treble: 0, overall: 0 };
  }

  const average = (from, to) => {
    const start = Math.max(0, Math.floor(from * length));
    const end = Math.min(length, Math.max(start + 1, Math.floor(to * length)));
    let sum = 0;
    for (let index = start; index < end; index += 1) {
      sum += data[index];
    }
    return sum / ((end - start) * 255);
  };

  const bass = average(0, 0.18);
  const mid = average(0.18, 0.52);
  const treble = average(0.52, 1);
  return {
    bass,
    mid,
    treble,
    overall: bass * 0.5 + mid * 0.35 + treble * 0.15
  };
}

export function glowBrightness(overall, volume) {
  const energy = Math.min(1, Math.max(0, Number(overall) || 0));
  const level = Math.min(1, Math.max(0, Number(volume) || 0));
  if (level <= 0 || energy <= 0) {
    return 0;
  }
  const lifted = Math.min(1, energy * 1.8);
  return Math.min(1, 0.34 + Math.pow(lifted, 0.5) * (0.55 + level * 0.18));
}

export function glowColor(bands, night = false, time = 0) {
  const bass = Math.min(1, Math.max(0, bands?.bass || 0));
  const mid = Math.min(1, Math.max(0, bands?.mid || 0));
  const treble = Math.min(1, Math.max(0, bands?.treble || 0));
  const shift = (Number(time) / 18 + bass * 36 + mid * 78 + treble * 132) % 360;
  const saturation = night ? 92 : 82;
  const lightness = night ? 74 : 64;
  const stops = [0, 58, 122, 188, 254, 318].map((offset, index) => {
    const hue = Math.round((shift + offset) % 360);
    return `hsl(${hue} ${saturation}% ${lightness}%) ${index * 20}%`;
  });
  return `linear-gradient(105deg, ${stops.join(", ")})`;
}

function prefersReducedMotion() {
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      document.documentElement?.dataset?.floraPerf === "low"
  );
}

export function createNewYearPlayerAurora({ audio } = {}) {
  const glow = document.createElement("div");
  glow.className = "new-year-player__glow";
  glow.setAttribute("aria-hidden", "true");

  let audioContext = null;
  let analyser = null;
  let frequencyData = null;
  let frameId = 0;
  let playing = false;
  let night = false;
  let destroyed = false;
  let graphReady = false;
  let smoothEnergy = 0;
  let smoothBass = 0;
  let smoothMid = 0;
  let smoothTreble = 0;
  let lastPaintAt = 0;
  let lastGradient = "";
  let lastOpacity = "";
  let lastTransform = "";

  const ensureGraph = () => {
    if (graphReady || !audio) {
      return Boolean(analyser);
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass || typeof AudioContextClass !== "function") {
      graphReady = true;
      return false;
    }
    try {
      audioContext = new AudioContextClass();
      const source = audioContext.createMediaElementSource(audio);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyser.connect(audioContext.destination);
      frequencyData = new Uint8Array(analyser.frequencyBinCount);
      graphReady = true;
      return true;
    } catch {
      graphReady = true;
      analyser = null;
      return false;
    }
  };

  const readBands = () => {
    if (analyser && frequencyData) {
      analyser.getByteFrequencyData(frequencyData);
      return auroraBandEnergies(frequencyData);
    }
    const pulse = 0.22 + Math.sin(performance.now() / 260) * 0.08;
    return { bass: pulse, mid: pulse * 0.75, treble: pulse * 0.55, overall: pulse };
  };

  const paintFrame = (now = performance.now()) => {
    if (!playing) {
      if (lastOpacity !== "0") {
        glow.style.opacity = "0";
        lastOpacity = "0";
      }
      return;
    }

    const volume = audio?.volume;
    const bands = readBands();
    smoothEnergy += (bands.overall - smoothEnergy) * 0.22;
    smoothBass += (bands.bass - smoothBass) * 0.22;
    smoothMid += (bands.mid - smoothMid) * 0.22;
    smoothTreble += (bands.treble - smoothTreble) * 0.22;

    const level = Math.min(1, Math.max(0, Number(volume) || 0));
    let brightness = glowBrightness(smoothEnergy, volume);
    if (brightness <= 0 && level > 0) {
      brightness = 0.42;
    }
    const opacity = brightness.toFixed(3);
    if (opacity !== lastOpacity) {
      glow.style.opacity = opacity;
      lastOpacity = opacity;
    }

    // Градиент с filter: blur дороже пересчитывать каждый кадр, поэтому цвет
    // обновляем реже, а яркость оставляем отзывчивой.
    const gradient = glowColor(
      { bass: smoothBass, mid: smoothMid, treble: smoothTreble },
      night,
      Math.floor(now / 90) * 90
    );
    if (gradient !== lastGradient) {
      glow.style.background = gradient;
      lastGradient = gradient;
    }

    if (!prefersReducedMotion()) {
      const transform = `translateX(-50%) scale(${(1 + smoothBass * 0.16).toFixed(3)})`;
      if (transform !== lastTransform) {
        glow.style.transform = transform;
        lastTransform = transform;
      }
    }
  };

  const stopLoop = () => {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };

  const tick = (now) => {
    frameId = 0;
    if (destroyed || !playing) {
      paintFrame(now);
      return;
    }
    if (typeof document !== "undefined" && document.hidden) {
      frameId = window.requestAnimationFrame(tick);
      return;
    }
    if (now - lastPaintAt >= 32) {
      lastPaintAt = now;
      paintFrame(now);
    }
    frameId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (destroyed) {
      return;
    }
    stopLoop();
    paintFrame();
    frameId = window.requestAnimationFrame(tick);
  };

  return {
    element: glow,
    setNight(nextNight) {
      night = Boolean(nextNight);
      if (playing) {
        paintFrame();
      }
    },
    setPlaying(nextPlaying) {
      const resolved = Boolean(nextPlaying);
      if (resolved === playing) {
        return;
      }
      playing = resolved;
      if (!playing) {
        stopLoop();
        paintFrame();
        return;
      }
      ensureGraph();
      audioContext?.resume?.().catch(() => {});
      startLoop();
    },
    destroy() {
      destroyed = true;
      playing = false;
      stopLoop();
      audioContext?.close?.().catch(() => {});
      glow.remove();
    }
  };
}
