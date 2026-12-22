const { spawn } = require("child_process");
const path = require("path");
const { copyHelpDocs, watchHelpDocs } = require("./copy-help-docs");
const { writeNewYearPlaylist, watchNewYearAudio } = require("./index-new-year-audio");
const { writeNewYearPreloadManifest } = require("./index-new-year-preload");

copyHelpDocs();
watchHelpDocs();
writeNewYearPlaylist();
writeNewYearPreloadManifest();
watchNewYearAudio();

const child = spawn(
  "npx",
  [
    "cross-env",
    "REACT_APP_NEW_YEAR_TEST_EVE=1",
    "GENERATE_SOURCEMAP=false",
    "react-scripts",
    "start"
  ],
  {
    stdio: "inherit",
    shell: true,
    cwd: path.join(__dirname, "..")
  }
);

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
