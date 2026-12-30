const fs = require("fs");
const path = require("path");

const publicDir = path.join(__dirname, "../public");
const manifestPath = path.join(publicDir, "new-year-preload.json");
const treesMarkdownPath = path.join(publicDir, "docs/new-year-trees.md");

const PLAYER_FILES = [
  "background.png",
  "shuffle.png",
  "previous.png",
  "play.png",
  "pause.png",
  "next.png",
  "repeat.png",
  "volume.png",
  "playlist.png"
];

const POPUP_FILES = [
  "light-background.png",
  "dark-background.png",
  "light-close.png",
  "light-button-alt.png",
  "light-divider.png",
  "light-calendar.png",
  "light-cone.png"
];

const STATIC_FILES = [
  "images/new-year-tree-color.svg",
  "images/new-year-tree-gray.svg",
  "images/small-ny-tree-color.svg",
  "images/small-ny-tree-gray.svg",
  "images/new-year-tree-color.png",
  "images/new-year-tree-gray.png",
  "images/small-ny-tree-color.png",
  "images/small-ny-tree-gray.png",
  "images/new-year-snowflakes.png",
  "docs/new-year-trees.md",
  "audio/fireworks/explosion0.mp3",
  "audio/fireworks/explosion1.mp3",
  "audio/fireworks/explosion2.mp3",
  "audio/new-year/playlist.json"
];

function treeImagePaths(markdown) {
  const paths = [];
  const pattern = /!\[[^\]]*\]\((images\/new_year_trees\/[^)]+)\)/g;
  let match = pattern.exec(markdown);
  while (match) {
    paths.push(match[1]);
    match = pattern.exec(markdown);
  }
  return paths;
}

function listNewYearPreloadAssets(root = publicDir) {
  const assets = [...STATIC_FILES];

  ["light", "dark"].forEach((theme) => {
    PLAYER_FILES.forEach((file) => {
      assets.push(`images/new_year_player/${theme}/${file}`);
    });
  });

  POPUP_FILES.forEach((file) => {
    assets.push(`images/new_year_popup/${file}`);
  });

  ["welcome", "load"].forEach((screen) => {
    const screenDir = path.join(root, "images/new_year_screens", screen);
    if (!fs.existsSync(screenDir)) {
      return;
    }
    fs.readdirSync(screenDir).forEach((file) => {
      if (/\.png$/i.test(file)) {
        assets.push(`images/new_year_screens/${screen}/${file}`);
      }
    });
  });

  const snowflakeDir = path.join(root, "images/new_year_screens/snowflakes");
  if (fs.existsSync(snowflakeDir)) {
    fs.readdirSync(snowflakeDir).forEach((file) => {
      if (/\.png$/i.test(file)) {
        assets.push(`images/new_year_screens/snowflakes/${file}`);
      }
    });
  }

  const cursorDir = path.join(root, "images/new_year_cursors");
  if (fs.existsSync(cursorDir)) {
    fs.readdirSync(cursorDir).forEach((file) => {
      if (/\.png$/i.test(file)) {
        assets.push(`images/new_year_cursors/${file}`);
      }
    });
  }

  const markdownFile = path.join(root, "docs/new-year-trees.md");
  if (fs.existsSync(markdownFile)) {
    treeImagePaths(fs.readFileSync(markdownFile, "utf8")).forEach((file) => {
      assets.push(file);
    });
  }

  return [...new Set(assets)].filter((file) => fs.existsSync(path.join(root, file)));
}

function writeNewYearPreloadManifest(root = publicDir, target = manifestPath) {
  const assets = listNewYearPreloadAssets(root);
  const next = `${JSON.stringify({ version: 1, assets }, null, 2)}\n`;
  const previous = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
  if (previous !== next) {
    fs.writeFileSync(target, next);
  }
  return assets;
}

module.exports = {
  listNewYearPreloadAssets,
  writeNewYearPreloadManifest,
  treeImagePaths
};

if (require.main === module) {
  const assets = writeNewYearPreloadManifest();
  console.log(`Indexed ${assets.length} New Year preload asset(s)`);
}
