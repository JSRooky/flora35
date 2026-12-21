const fs = require("fs");
const path = require("path");

const audioDir = path.join(__dirname, "../public/audio/new-year");
const playlistPath = path.join(audioDir, "playlist.json");

function listNewYearAudioFiles(directory = audioDir) {
  if (!fs.existsSync(directory)) {
    return [];
  }

  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".mp3"))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "ru", { sensitivity: "base" }));
}

function writeNewYearPlaylist(directory = audioDir, target = playlistPath) {
  fs.mkdirSync(directory, { recursive: true });
  const files = listNewYearAudioFiles(directory);
  const next = `${JSON.stringify(files, null, 2)}\n`;
  const previous = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
  if (previous !== next) {
    fs.writeFileSync(target, next);
  }
  return files;
}

function watchNewYearAudio() {
  fs.mkdirSync(audioDir, { recursive: true });
  let debounceTimer = null;

  fs.watch(audioDir, () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      writeNewYearPlaylist();
      require("./index-new-year-preload").writeNewYearPreloadManifest();
    }, 100);
  });

  console.log(`Watching ${audioDir} for New Year recordings...`);
}

module.exports = {
  listNewYearAudioFiles,
  writeNewYearPlaylist,
  watchNewYearAudio
};

if (require.main === module) {
  const files = writeNewYearPlaylist();
  console.log(`Indexed ${files.length} New Year recording(s)`);

  if (process.argv.includes("--watch")) {
    watchNewYearAudio();
  }
}
